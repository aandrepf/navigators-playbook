import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import type { Database } from '../db/types.js';
import {
  isRosterStatus,
  isUnit,
  unitForPosition,
  type PlayerPosition,
  type PositionApprovalState,
  type RosterPlayer,
  type RosterStatus,
  type Unit,
} from '../domain.js';
import { HttpError } from '../errors.js';
import { getTeam } from '../team.js';
import { findUserById, toPublicUser } from '../users/users.js';

export interface RosterRoutesOptions {
  db: Database;
  config: Config;
}

interface RosterPlayerRow {
  id: string;
  user_id: string;
  name: string | null;
  email: string;
  roster_status: RosterStatus;
  note: string | null;
  expected_return_at: Date | string | null;
}

interface RosterPositionRow {
  player_id: string;
  unit: Unit;
  position: string;
  approval_state: PositionApprovalState;
}

interface CurrentPositionRow {
  id: string;
  unit: Unit;
  position: string;
  approval_state: PositionApprovalState;
}

/**
 * Rotas do elenco e das posições do próprio jogador:
 * - `GET /roster`: visão do elenco para staff ativo ou admin.
 * - `PUT /me/positions`: atualização de posições ofensiva/defesa pelo jogador.
 */
export async function rosterRoutes(
  app: FastifyInstance,
  opts: RosterRoutesOptions,
): Promise<void> {
  const { db } = opts;

  app.get('/roster', { preHandler: [app.requireActiveStaff] }, async (req) => {
    const query = (req.query ?? {}) as Record<string, unknown>;

    if (query.search !== undefined && typeof query.search !== 'string') {
      throw new HttpError(400, 'parâmetro search inválido');
    }
    if (query.unit !== undefined && typeof query.unit !== 'string') {
      throw new HttpError(400, 'unidade inválida');
    }
    if (query.status !== undefined && typeof query.status !== 'string') {
      throw new HttpError(400, 'status inválido');
    }

    const search = (query.search ?? '').trim().toLowerCase();
    const rawUnit = (query.unit ?? '').trim();
    const rawStatus = (query.status ?? '').trim();

    let unitFilter: Unit | null = null;
    if (rawUnit) {
      if (!isUnit(rawUnit)) {
        throw new HttpError(400, `unidade inválida: ${rawUnit}`);
      }
      unitFilter = rawUnit;
    }

    let statusFilter: RosterStatus | null = null;
    if (rawStatus) {
      if (!isRosterStatus(rawStatus)) {
        throw new HttpError(400, `status inválido: ${rawStatus}`);
      }
      statusFilter = rawStatus;
    }

    const team = await getTeam(db);
    if (!team) throw new HttpError(503, 'time não configurado');

    const [playersResult, positionsResult] = await Promise.all([
      db.query<RosterPlayerRow>(
        `SELECT p.id, p.user_id, u.name, u.email,
                p.roster_status, p.note, p.expected_return_at
         FROM player p
         JOIN "user" u ON u.id = p.user_id
         WHERE p.team_id = $1 AND u.role = 'jogador'
         ORDER BY COALESCE(NULLIF(TRIM(u.name), ''), u.email) ASC, u.email ASC`,
        [team.id],
      ),
      db.query<RosterPositionRow>(
        `SELECT pp.player_id, pp.unit, pp.position, pp.approval_state
         FROM player_position pp
         JOIN player p ON p.id = pp.player_id
         JOIN "user" u ON u.id = p.user_id
         WHERE p.team_id = $1 AND u.role = 'jogador'
         ORDER BY
           CASE pp.unit WHEN 'ofensiva' THEN 1 WHEN 'defesa' THEN 2 ELSE 3 END,
           pp.position ASC`,
        [team.id],
      ),
    ]);

    const positionsByPlayer = new Map<string, PlayerPosition[]>();
    for (const row of positionsResult.rows) {
      const list = positionsByPlayer.get(row.player_id) ?? [];
      list.push({
        unit: row.unit,
        position: row.position,
        approvalState: row.approval_state,
      });
      positionsByPlayer.set(row.player_id, list);
    }

    let players: RosterPlayer[] = playersResult.rows.map((row) => {
      const positions = positionsByPlayer.get(row.id) ?? [];
      const units = [
        ...new Set(
          positions
            .filter((pos) => pos.approvalState === 'aprovada')
            .map((pos) => pos.unit),
        ),
      ];
      return {
        id: row.id,
        userId: row.user_id,
        name: row.name,
        email: row.email,
        rosterStatus: row.roster_status,
        note: row.note,
        expectedReturnAt: row.expected_return_at
          ? new Date(row.expected_return_at).toISOString()
          : null,
        positions,
        units,
      };
    });

    if (statusFilter) {
      players = players.filter((player) => player.rosterStatus === statusFilter);
    }
    if (unitFilter) {
      players = players.filter((player) =>
        player.positions.some((pos) => pos.unit === unitFilter),
      );
    }
    if (search) {
      players = players.filter((player) => {
        if (player.name?.toLowerCase().includes(search)) return true;
        if (player.email.toLowerCase().includes(search)) return true;
        return player.positions.some((pos) =>
          pos.position.toLowerCase().includes(search),
        );
      });
    }

    return { players };
  });

  app.put('/me/positions', { preHandler: [app.requireAuth] }, async (req) => {
    const sessionUser = req.sessionUser!;
    if (sessionUser.role !== 'jogador') {
      throw new HttpError(403, 'apenas jogadores podem atualizar posições');
    }

    const body = req.body as { positions?: unknown } | null | undefined;
    if (!body || !Array.isArray(body.positions) || body.positions.length === 0) {
      throw new HttpError(400, 'escolha ao menos uma posição');
    }

    const positions: string[] = [];
    const seen = new Set<string>();
    for (const item of body.positions) {
      if (typeof item !== 'string') {
        throw new HttpError(400, 'posição inválida');
      }
      if (seen.has(item)) {
        throw new HttpError(400, `posição duplicada: ${item}`);
      }
      seen.add(item);
      const unit = unitForPosition(item);
      if (!unit || unit === 'special_teams') {
        throw new HttpError(400, `posição inválida: ${item}`);
      }
      positions.push(item);
    }

    const userRow = await findUserById(db, sessionUser.id);
    if (!userRow) throw new HttpError(401, 'não autenticado');

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO player (team_id, user_id, roster_status)
         VALUES ($1, $2, 'disponivel')
         ON CONFLICT (user_id) DO NOTHING`,
        [userRow.team_id, userRow.id],
      );
      const playerResult = await tx.query<{ id: string }>(
        'SELECT id FROM player WHERE user_id = $1',
        [userRow.id],
      );
      const playerId = playerResult.rows[0].id;

      const currentRows = await tx.query<CurrentPositionRow>(
        `SELECT id, unit, position, approval_state
         FROM player_position
         WHERE player_id = $1`,
        [playerId],
      );

      const desired = new Set(positions);
      const existingOffenseDefense = new Set<string>();

      for (const row of currentRows.rows) {
        if (row.unit === 'special_teams') continue;
        if (desired.has(row.position)) {
          existingOffenseDefense.add(row.position);
        } else {
          await tx.query('DELETE FROM player_position WHERE id = $1', [row.id]);
        }
      }

      for (const position of positions) {
        if (existingOffenseDefense.has(position)) continue;
        await tx.query(
          `INSERT INTO player_position
            (team_id, player_id, unit, position, approval_state)
           VALUES ($1, $2, $3, $4, 'pendente')`,
          [userRow.team_id, playerId, unitForPosition(position), position],
        );
      }
    });

    const user = await toPublicUser(db, userRow);
    return { user };
  });
}
