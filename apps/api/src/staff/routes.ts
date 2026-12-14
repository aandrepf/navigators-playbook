import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import { isUniqueViolation } from '../db/errors.js';
import type { Database, Queryable } from '../db/types.js';
import {
  EXCLUSIVE_STAFF_SUBROLES,
  isStaffSubrole,
  STAFF_SUBROLES,
  type PendingStaff,
  type StaffMember,
  type StaffSubrole,
} from '../domain.js';
import { HttpError } from '../errors.js';
import { getTeam } from '../team.js';
import { toPublicUser, type UserRow } from '../users/users.js';

export interface StaffRoutesOptions {
  db: Database;
  config: Config;
}

interface PendingStaffRow {
  id: string;
  email: string;
  name: string | null;
  created_at: Date | string;
}

interface StaffMemberRow {
  id: string;
  email: string;
  name: string | null;
  is_admin: boolean;
  created_at: Date | string;
}

interface StaffSubroleRow {
  user_id: string;
  role: StaffSubrole;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SUBROLE_ORDER = new Map<StaffSubrole, number>(
  STAFF_SUBROLES.map((role, index) => [role, index]),
);

const EXCLUSIVE_CONFLICT_MESSAGES: Record<
  'coordenador_ofensivo' | 'coordenador_defensivo',
  string
> = {
  coordenador_ofensivo: 'já existe um coordenador ofensivo neste time',
  coordenador_defensivo: 'já existe um coordenador defensivo neste time',
};

function assertValidUserId(userId: string): void {
  if (!UUID_RE.test(userId)) {
    throw new HttpError(400, 'identificador de usuário inválido');
  }
}

function sortSubRoles(roles: readonly StaffSubrole[]): StaffSubrole[] {
  return [...roles].sort(
    (a, b) => (SUBROLE_ORDER.get(a) ?? 99) - (SUBROLE_ORDER.get(b) ?? 99),
  );
}

function parseSubRolesBody(rawBody: unknown): StaffSubrole[] {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new HttpError(400, 'corpo da requisição inválido');
  }
  const body = rawBody as Record<string, unknown>;
  const keys = Object.keys(body);
  if (!keys.includes('subRoles') || keys.some((key) => key !== 'subRoles')) {
    throw new HttpError(400, 'corpo da requisição inválido');
  }
  if (!Array.isArray(body.subRoles)) {
    throw new HttpError(400, 'subpapéis inválidos');
  }

  const seen = new Set<StaffSubrole>();
  let exclusiveCount = 0;

  for (const item of body.subRoles) {
    if (!isStaffSubrole(item)) {
      throw new HttpError(400, 'subpapel inválido');
    }
    if (seen.has(item)) {
      throw new HttpError(400, `subpapel duplicado: ${item}`);
    }
    seen.add(item);
    if ((EXCLUSIVE_STAFF_SUBROLES as readonly string[]).includes(item)) {
      exclusiveCount += 1;
    }
  }

  if (exclusiveCount > 1) {
    throw new HttpError(
      400,
      'um membro do staff não pode acumular múltiplos subpapéis exclusivos',
    );
  }

  return sortSubRoles([...seen]);
}

async function loadStaffMember(
  db: Queryable,
  userId: string,
): Promise<StaffMember> {
  const [userResult, rolesResult] = await Promise.all([
    db.query<StaffMemberRow>(
      `SELECT id, email, name, is_admin, created_at
       FROM "user"
       WHERE id = $1`,
      [userId],
    ),
    db.query<{ role: StaffSubrole }>(
      'SELECT role FROM staff_role WHERE user_id = $1',
      [userId],
    ),
  ]);
  const row = userResult.rows[0];
  if (!row) {
    throw new HttpError(404, 'membro do staff não encontrado');
  }
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    isAdmin: row.is_admin,
    subRoles: sortSubRoles(rolesResult.rows.map((r) => r.role)),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

async function lockTeamUser(
  tx: Queryable,
  teamId: string,
  userId: string,
): Promise<UserRow> {
  const result = await tx.query<UserRow>(
    `SELECT id, team_id, email, name, phone, role, approval_state, is_admin
     FROM "user"
     WHERE id = $1 AND team_id = $2
     FOR UPDATE`,
    [userId, teamId],
  );
  const user = result.rows[0];
  if (!user) {
    throw new HttpError(404, 'usuário não encontrado');
  }
  return user;
}

async function listActiveHeadCoachIdsForUpdate(
  tx: Queryable,
  teamId: string,
): Promise<string[]> {
  const result = await tx.query<{ user_id: string }>(
    `SELECT sr.user_id
     FROM staff_role sr
     JOIN "user" u ON u.id = sr.user_id
     WHERE sr.team_id = $1
       AND sr.role = 'head_coach'
       AND u.role = 'staff'
       AND u.approval_state = 'ativo'
     FOR UPDATE OF sr`,
    [teamId],
  );
  return result.rows.map((row) => row.user_id);
}

/**
 * Rotas de administração de staff:
 * - `GET /staff`: lista membros ativos do staff (`requireActiveStaff`).
 * - `GET /staff/pending`: lista cadastros pendentes (`requireHeadCoach`).
 * - `POST /staff/:userId/approve`: aprova cadastro pendente (`requireHeadCoach`).
 * - `POST /staff/:userId/reject`: recusa cadastro pendente (`requireHeadCoach`).
 * - `PUT /staff/:userId/subroles`: define subpapéis de staff ativo (`requireHeadCoach`).
 * - `POST /staff/:userId/transfer-head-coach`: transfere head coach (`requireHeadCoach`).
 * - `POST /staff/:userId/revoke`: revoga papel de staff para jogador (`requireHeadCoach`).
 */
export async function staffRoutes(
  app: FastifyInstance,
  opts: StaffRoutesOptions,
): Promise<void> {
  const { db } = opts;

  app.get('/staff', { preHandler: [app.requireActiveStaff] }, async () => {
    const team = await getTeam(db);
    if (!team) throw new HttpError(503, 'time não configurado');

    const [membersResult, rolesResult] = await Promise.all([
      db.query<StaffMemberRow>(
        `SELECT u.id, u.email, u.name, u.is_admin, u.created_at
         FROM "user" u
         WHERE u.team_id = $1 AND u.role = 'staff' AND u.approval_state = 'ativo'
         ORDER BY
           CASE WHEN EXISTS (
             SELECT 1 FROM staff_role sr
             WHERE sr.user_id = u.id AND sr.role = 'head_coach'
           ) THEN 0 ELSE 1 END ASC,
           LOWER(COALESCE(NULLIF(TRIM(u.name), ''), u.email)) ASC,
           u.email ASC`,
        [team.id],
      ),
      db.query<StaffSubroleRow>(
        `SELECT sr.user_id, sr.role
         FROM staff_role sr
         JOIN "user" u ON u.id = sr.user_id
         WHERE sr.team_id = $1 AND u.role = 'staff' AND u.approval_state = 'ativo'`,
        [team.id],
      ),
    ]);

    const rolesByUser = new Map<string, StaffSubrole[]>();
    for (const row of rolesResult.rows) {
      const list = rolesByUser.get(row.user_id) ?? [];
      list.push(row.role);
      rolesByUser.set(row.user_id, list);
    }

    const staff: StaffMember[] = membersResult.rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      isAdmin: row.is_admin,
      subRoles: sortSubRoles(rolesByUser.get(row.id) ?? []),
      createdAt: new Date(row.created_at).toISOString(),
    }));

    return { staff };
  });

  app.get('/staff/pending', { preHandler: [app.requireHeadCoach] }, async () => {
    const team = await getTeam(db);
    if (!team) throw new HttpError(503, 'time não configurado');

    const result = await db.query<PendingStaffRow>(
      `SELECT u.id, u.email, u.name, u.created_at
       FROM "user" u
       WHERE u.team_id = $1 AND u.role = 'staff' AND u.approval_state = 'pendente'
       ORDER BY u.created_at ASC`,
      [team.id],
    );

    const staff: PendingStaff[] = result.rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      createdAt: new Date(row.created_at).toISOString(),
    }));

    return { staff };
  });

  app.post<{ Params: { userId: string } }>(
    '/staff/:userId/approve',
    { preHandler: [app.requireHeadCoach] },
    async (req) => {
      const { userId } = req.params;
      assertValidUserId(userId);

      if (req.sessionUser!.id === userId) {
        throw new HttpError(403, 'você não pode aprovar o próprio cadastro');
      }

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      const member = await db.transaction(async (tx) => {
        const target = await lockTeamUser(tx, team.id, userId);
        if (target.role !== 'staff' || target.approval_state !== 'pendente') {
          throw new HttpError(409, 'usuário não é um cadastro de staff pendente');
        }

        await tx.query(
          `UPDATE "user"
           SET approval_state = 'ativo', updated_at = now()
           WHERE id = $1`,
          [userId],
        );

        return loadStaffMember(tx, userId);
      });

      return { member };
    },
  );

  app.post<{ Params: { userId: string } }>(
    '/staff/:userId/reject',
    { preHandler: [app.requireHeadCoach] },
    async (req) => {
      const { userId } = req.params;
      assertValidUserId(userId);

      if (req.sessionUser!.id === userId) {
        throw new HttpError(403, 'você não pode recusar o próprio cadastro');
      }

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      const user = await db.transaction(async (tx) => {
        const target = await lockTeamUser(tx, team.id, userId);
        if (target.is_admin) {
          throw new HttpError(403, 'não é possível recusar um administrador geral');
        }
        if (target.role !== 'staff' || target.approval_state !== 'pendente') {
          throw new HttpError(409, 'usuário não é um cadastro de staff pendente');
        }

        const updated = await tx.query<UserRow>(
          `UPDATE "user"
           SET approval_state = 'recusado', updated_at = now()
           WHERE id = $1
           RETURNING id, team_id, email, name, phone, role, approval_state, is_admin`,
          [userId],
        );
        await tx.query('DELETE FROM staff_role WHERE user_id = $1', [userId]);
        return toPublicUser(tx, updated.rows[0]);
      });

      return { user };
    },
  );

  app.put<{ Params: { userId: string } }>(
    '/staff/:userId/subroles',
    { preHandler: [app.requireHeadCoach] },
    async (req) => {
      const { userId } = req.params;
      assertValidUserId(userId);
      const nextSubRoles = parseSubRolesBody(req.body);

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      try {
        const member = await db.transaction(async (tx) => {
          const target = await lockTeamUser(tx, team.id, userId);
          if (target.role !== 'staff' || target.approval_state !== 'ativo') {
            throw new HttpError(
              409,
              'apenas membros ativos do staff podem receber subpapéis',
            );
          }

          const currentRolesResult = await tx.query<{ role: StaffSubrole }>(
            `SELECT role FROM staff_role WHERE user_id = $1 FOR UPDATE`,
            [userId],
          );
          const currentRoles = new Set(
            currentRolesResult.rows.map((row) => row.role),
          );

          const hadHeadCoach = currentRoles.has('head_coach');
          const wantsHeadCoach = nextSubRoles.includes('head_coach');

          if (hadHeadCoach && !wantsHeadCoach) {
            const activeHeadCoaches = await listActiveHeadCoachIdsForUpdate(
              tx,
              team.id,
            );
            const hasOtherActiveHeadCoach = activeHeadCoaches.some(
              (id) => id !== userId,
            );
            if (!hasOtherActiveHeadCoach) {
              throw new HttpError(
                409,
                'o time precisa manter um head coach ativo; use a transferência de head coach',
              );
            }
          }

          if (!hadHeadCoach && wantsHeadCoach) {
            const existingHeadCoach = await tx.query<{ user_id: string }>(
              `SELECT user_id
               FROM staff_role
               WHERE team_id = $1 AND role = 'head_coach' AND user_id <> $2
               FOR UPDATE`,
              [team.id, userId],
            );
            if (existingHeadCoach.rows.length > 0) {
              throw new HttpError(
                409,
                'já existe um head coach ativo neste time; use a transferência de head coach',
              );
            }
          }

          for (const role of [
            'coordenador_ofensivo',
            'coordenador_defensivo',
          ] as const) {
            if (!nextSubRoles.includes(role)) continue;
            const occupant = await tx.query<{ user_id: string }>(
              `SELECT user_id
               FROM staff_role
               WHERE team_id = $1 AND role = $2 AND user_id <> $3
               FOR UPDATE`,
              [team.id, role, userId],
            );
            if (occupant.rows.length > 0) {
              throw new HttpError(409, EXCLUSIVE_CONFLICT_MESSAGES[role]);
            }
          }

          await tx.query('DELETE FROM staff_role WHERE user_id = $1', [userId]);

          for (const role of nextSubRoles) {
            await tx.query(
              `INSERT INTO staff_role (team_id, user_id, role)
               VALUES ($1, $2, $3)`,
              [team.id, userId, role],
            );
          }

          return loadStaffMember(tx, userId);
        });

        return { member };
      } catch (err) {
        if (isUniqueViolation(err)) {
          throw new HttpError(
            409,
            'subpapel exclusivo já está ocupado por outro membro do staff',
          );
        }
        throw err;
      }
    },
  );

  app.post<{ Params: { userId: string } }>(
    '/staff/:userId/transfer-head-coach',
    { preHandler: [app.requireHeadCoach] },
    async (req) => {
      const { userId } = req.params;
      assertValidUserId(userId);

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      try {
        return await db.transaction(async (tx) => {
          const target = await lockTeamUser(tx, team.id, userId);
          if (target.role !== 'staff' || target.approval_state !== 'ativo') {
            throw new HttpError(
              409,
              'apenas um membro ativo do staff pode receber o subpapel de head coach',
            );
          }

          const currentHcResult = await tx.query<{ user_id: string }>(
            `SELECT user_id
             FROM staff_role
             WHERE team_id = $1 AND role = 'head_coach'
             FOR UPDATE`,
            [team.id],
          );
          const previousHcUserId = currentHcResult.rows[0]?.user_id ?? null;
          if (previousHcUserId === userId) {
            throw new HttpError(409, 'este membro já é o head coach do time');
          }

          if (previousHcUserId) {
            await tx.query(
              `DELETE FROM staff_role
               WHERE team_id = $1 AND user_id = $2 AND role = 'head_coach'`,
              [team.id, previousHcUserId],
            );
          }

          await tx.query(
            `DELETE FROM staff_role
             WHERE team_id = $1 AND user_id = $2 AND role <> 'coordenador_special_teams'`,
            [team.id, userId],
          );

          await tx.query(
            `INSERT INTO staff_role (team_id, user_id, role)
             VALUES ($1, $2, 'head_coach')`,
            [team.id, userId],
          );

          const headCoach = await loadStaffMember(tx, userId);
          const previousHeadCoach = previousHcUserId
            ? await loadStaffMember(tx, previousHcUserId)
            : null;

          return { headCoach, previousHeadCoach };
        });
      } catch (err) {
        if (isUniqueViolation(err)) {
          throw new HttpError(409, 'conflito ao transferir head coach');
        }
        throw err;
      }
    },
  );

  app.post<{ Params: { userId: string } }>(
    '/staff/:userId/revoke',
    { preHandler: [app.requireHeadCoach] },
    async (req) => {
      const { userId } = req.params;
      assertValidUserId(userId);

      if (req.sessionUser!.id === userId) {
        throw new HttpError(403, 'você não pode revogar o próprio papel de staff');
      }

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      const user = await db.transaction(async (tx) => {
        const target = await lockTeamUser(tx, team.id, userId);
        if (target.is_admin) {
          throw new HttpError(
            403,
            'não é possível revogar o papel de staff de um administrador geral',
          );
        }
        if (target.role !== 'staff' || target.approval_state !== 'ativo') {
          throw new HttpError(409, 'usuário não é um membro ativo do staff');
        }

        const activeHeadCoaches = await listActiveHeadCoachIdsForUpdate(
          tx,
          team.id,
        );
        if (
          activeHeadCoaches.includes(userId) &&
          activeHeadCoaches.filter((id) => id !== userId).length === 0
        ) {
          throw new HttpError(
            409,
            'não é possível revogar o único head coach do time; transfira o cargo antes',
          );
        }

        await tx.query('DELETE FROM staff_role WHERE user_id = $1', [userId]);
        const updated = await tx.query<UserRow>(
          `UPDATE "user"
           SET role = 'jogador', approval_state = 'ativo', updated_at = now()
           WHERE id = $1
           RETURNING id, team_id, email, name, phone, role, approval_state, is_admin`,
          [userId],
        );
        await tx.query(
          `INSERT INTO player (team_id, user_id, roster_status)
           VALUES ($1, $2, 'disponivel')
           ON CONFLICT (user_id) DO NOTHING`,
          [team.id, userId],
        );

        return toPublicUser(tx, updated.rows[0]);
      });

      return { user };
    },
  );
}
