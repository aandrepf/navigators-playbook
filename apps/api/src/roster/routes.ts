import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import type { Database } from '../db/types.js';
import {
  isRosterStatus,
  isUnavailabilityType,
  isUnit,
  unitForPosition,
  type PlayerPosition,
  type PositionApprovalState,
  type RosterPlayer,
  type RosterStatus,
  type UnavailabilityType,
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
  unavailability_type: UnavailabilityType | null;
  unavailability_reason: string | null;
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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/i;
const MAX_TEXT_LENGTH = 500;
const SAO_PAULO_TZ = 'America/Sao_Paulo';

type UnavailabilityTypeFilter = UnavailabilityType | 'pendente';

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function dateInSaoPaulo(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SAO_PAULO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')!.value;
  const month = parts.find((p) => p.type === 'month')!.value;
  const day = parts.find((p) => p.type === 'day')!.value;
  return `${year}-${month}-${day}`;
}

/**
 * Valida e normaliza `expectedReturnAt` (`YYYY-MM-DD` ou timestamp ISO 8601).
 * Rejeita formatos inválidos, datas inexistentes ou anteriores ao dia atual
 * no fuso `America/Sao_Paulo`.
 */
function parseExpectedReturnAt(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'data prevista de retorno inválida');
  }
  const value = raw.trim();
  if (!value) {
    throw new HttpError(400, 'data prevista de retorno inválida');
  }

  const today = dateInSaoPaulo();

  const dateOnlyMatch = DATE_ONLY_RE.exec(value);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      throw new HttpError(400, 'data prevista de retorno inválida');
    }
    if (value < today) {
      throw new HttpError(
        400,
        'data prevista de retorno não pode ser anterior à data atual',
      );
    }
    // Meio-dia UTC mantém o mesmo dia civil em America/Sao_Paulo e em UTC.
    return `${value}T12:00:00.000Z`;
  }

  const timestampMatch = ISO_TIMESTAMP_RE.exec(value);
  if (timestampMatch) {
    const year = Number(timestampMatch[1]);
    const month = Number(timestampMatch[2]);
    const day = Number(timestampMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      throw new HttpError(400, 'data prevista de retorno inválida');
    }
    const parsed = new Date(value);
    if (!Number.isFinite(parsed.getTime())) {
      throw new HttpError(400, 'data prevista de retorno inválida');
    }
    if (dateInSaoPaulo(parsed) < today) {
      throw new HttpError(
        400,
        'data prevista de retorno não pode ser anterior à data atual',
      );
    }
    return parsed.toISOString();
  }

  throw new HttpError(400, 'data prevista de retorno inválida');
}

function mapRosterPlayer(
  row: RosterPlayerRow,
  positions: PlayerPosition[],
): RosterPlayer {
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
    unavailabilityType: row.unavailability_type,
    unavailabilityReason: row.unavailability_reason,
    positions,
    units,
  };
}

/**
 * Rotas do elenco e do perfil do jogador:
 * - `GET /roster`: visão do elenco para staff ativo ou admin.
 * - `PATCH /roster/:playerId/status`: atualização de status do elenco pelo staff.
 * - `PUT /me/positions`: atualização de posições ofensiva/defesa pelo jogador.
 * - `PUT /me/unavailability`: aviso de indisponibilidade com motivo pelo jogador.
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
    if (query.position !== undefined && typeof query.position !== 'string') {
      throw new HttpError(400, 'posição inválida');
    }
    if (query.status !== undefined && typeof query.status !== 'string') {
      throw new HttpError(400, 'status inválido');
    }
    if (
      query.unavailabilityType !== undefined &&
      typeof query.unavailabilityType !== 'string'
    ) {
      throw new HttpError(400, 'tipo de indisponibilidade inválido');
    }

    const search = (query.search ?? '').trim().toLowerCase();
    const rawUnit = (query.unit ?? '').trim();
    const rawPosition = (query.position ?? '').trim();
    const rawStatus = (query.status ?? '').trim();
    const rawUnavailabilityType = (query.unavailabilityType ?? '').trim();

    let unitFilter: Unit | null = null;
    if (rawUnit) {
      if (!isUnit(rawUnit)) {
        throw new HttpError(400, `unidade inválida: ${rawUnit}`);
      }
      unitFilter = rawUnit;
    }

    let positionFilter: string | null = null;
    if (rawPosition) {
      if (!unitForPosition(rawPosition)) {
        throw new HttpError(400, `posição inválida: ${rawPosition}`);
      }
      positionFilter = rawPosition;
    }

    let statusFilter: RosterStatus | null = null;
    if (rawStatus) {
      if (!isRosterStatus(rawStatus)) {
        throw new HttpError(400, `status inválido: ${rawStatus}`);
      }
      statusFilter = rawStatus;
    }

    let unavailabilityTypeFilter: UnavailabilityTypeFilter | null = null;
    if (rawUnavailabilityType) {
      if (
        rawUnavailabilityType !== 'pendente' &&
        !isUnavailabilityType(rawUnavailabilityType)
      ) {
        throw new HttpError(
          400,
          `tipo de indisponibilidade inválido: ${rawUnavailabilityType}`,
        );
      }
      unavailabilityTypeFilter = rawUnavailabilityType;
    }

    const team = await getTeam(db);
    if (!team) throw new HttpError(503, 'time não configurado');

    const [playersResult, positionsResult] = await Promise.all([
      db.query<RosterPlayerRow>(
        `SELECT p.id, p.user_id, u.name, u.email,
                p.roster_status, p.note, p.expected_return_at,
                p.unavailability_type, p.unavailability_reason
         FROM player p
         JOIN "user" u ON u.id = p.user_id
         WHERE p.team_id = $1 AND u.role = 'jogador'
         ORDER BY LOWER(COALESCE(NULLIF(TRIM(u.name), ''), u.email)) ASC, u.email ASC`,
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

    let players: RosterPlayer[] = playersResult.rows.map((row) =>
      mapRosterPlayer(row, positionsByPlayer.get(row.id) ?? []),
    );

    if (statusFilter) {
      players = players.filter((player) => player.rosterStatus === statusFilter);
    }
    if (unavailabilityTypeFilter) {
      if (unavailabilityTypeFilter === 'pendente') {
        players = players.filter(
          (player) =>
            player.rosterStatus === 'indisponivel' &&
            player.unavailabilityType === null,
        );
      } else {
        players = players.filter(
          (player) =>
            player.rosterStatus === 'indisponivel' &&
            player.unavailabilityType === unavailabilityTypeFilter,
        );
      }
    }
    if (unitFilter) {
      players = players.filter((player) =>
        player.positions.some((pos) => pos.unit === unitFilter),
      );
    }
    if (positionFilter) {
      players = players.filter((player) =>
        player.positions.some((pos) => pos.position === positionFilter),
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

  app.patch<{ Params: { playerId: string } }>(
    '/roster/:playerId/status',
    { preHandler: [app.requireActiveStaff] },
    async (req) => {
      const { playerId } = req.params;
      if (!UUID_RE.test(playerId)) {
        throw new HttpError(400, 'identificador de jogador inválido');
      }

      const body = req.body as Record<string, unknown> | null | undefined;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'corpo da requisição inválido');
      }

      if (!isRosterStatus(body.rosterStatus)) {
        throw new HttpError(400, 'status do elenco inválido');
      }
      const rosterStatus = body.rosterStatus;

      let note: string | null = null;
      if (body.note !== undefined && body.note !== null) {
        if (typeof body.note !== 'string') {
          throw new HttpError(400, 'observação inválida');
        }
        const trimmedNote = body.note.trim();
        if (trimmedNote.length > MAX_TEXT_LENGTH) {
          throw new HttpError(
            400,
            `observação deve ter no máximo ${MAX_TEXT_LENGTH} caracteres`,
          );
        }
        note = trimmedNote || null;
      }

      if (
        body.expectedUnavailabilityReason !== undefined &&
        body.expectedUnavailabilityReason !== null &&
        typeof body.expectedUnavailabilityReason !== 'string'
      ) {
        throw new HttpError(400, 'motivo esperado inválido');
      }
      const hasExpectedUnavailabilityReason =
        body.expectedUnavailabilityReason !== undefined;
      const expectedUnavailabilityReason =
        (body.expectedUnavailabilityReason as string | null | undefined) ?? null;

      let expectedReturnAt: string | null = null;
      let unavailabilityType: UnavailabilityType | null = null;
      let unavailabilityReasonUpdate:
        | { mode: 'preserve' }
        | { mode: 'set'; value: string | null } = { mode: 'set', value: null };

      if (rosterStatus === 'indisponivel') {
        if (
          body.expectedReturnAt !== undefined &&
          body.expectedReturnAt !== null
        ) {
          throw new HttpError(
            400,
            'data prevista de retorno só é permitida quando lesionado',
          );
        }
        if (!isUnavailabilityType(body.unavailabilityType)) {
          throw new HttpError(
            400,
            'tipo de indisponibilidade obrigatório (justificada ou injustificada)',
          );
        }
        unavailabilityType = body.unavailabilityType;

        if (body.unavailabilityReason === undefined) {
          unavailabilityReasonUpdate = { mode: 'preserve' };
        } else if (body.unavailabilityReason === null) {
          unavailabilityReasonUpdate = { mode: 'set', value: null };
        } else if (typeof body.unavailabilityReason === 'string') {
          const trimmedReason = body.unavailabilityReason.trim();
          if (trimmedReason.length > MAX_TEXT_LENGTH) {
            throw new HttpError(
              400,
              `motivo da indisponibilidade deve ter no máximo ${MAX_TEXT_LENGTH} caracteres`,
            );
          }
          unavailabilityReasonUpdate = {
            mode: 'set',
            value: trimmedReason || null,
          };
        } else {
          throw new HttpError(400, 'motivo da indisponibilidade inválido');
        }
      } else if (rosterStatus === 'lesionado') {
        if (
          body.unavailabilityType !== undefined &&
          body.unavailabilityType !== null
        ) {
          throw new HttpError(
            400,
            'tipo de indisponibilidade só é permitido quando indisponível',
          );
        }
        if (
          body.expectedReturnAt !== undefined &&
          body.expectedReturnAt !== null
        ) {
          expectedReturnAt = parseExpectedReturnAt(body.expectedReturnAt);
        }
      } else {
        // 'disponivel' ou 'reformado'
        if (
          body.expectedReturnAt !== undefined &&
          body.expectedReturnAt !== null
        ) {
          throw new HttpError(
            400,
            'data prevista de retorno só é permitida quando lesionado',
          );
        }
        if (
          body.unavailabilityType !== undefined &&
          body.unavailabilityType !== null
        ) {
          throw new HttpError(
            400,
            'tipo de indisponibilidade só é permitido quando indisponível',
          );
        }
      }

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      await db.transaction(async (tx) => {
        const existingResult = await tx.query<RosterPlayerRow>(
          `SELECT p.id, p.user_id, u.name, u.email,
                  p.roster_status, p.note, p.expected_return_at,
                  p.unavailability_type, p.unavailability_reason
           FROM player p
           JOIN "user" u ON u.id = p.user_id
           WHERE p.id = $1 AND p.team_id = $2 AND u.role = 'jogador'
           FOR UPDATE OF p`,
          [playerId, team.id],
        );
        const existing = existingResult.rows[0];
        if (!existing) {
          throw new HttpError(404, 'jogador não encontrado');
        }

        if (
          rosterStatus === 'indisponivel' &&
          hasExpectedUnavailabilityReason
        ) {
          const actual = existing.unavailability_reason ?? null;
          if (expectedUnavailabilityReason !== actual) {
            throw new HttpError(
              409,
              'O jogador atualizou o motivo enquanto você revisava. Revise o novo texto antes de classificar.',
            );
          }
        }

        const nextUnavailabilityReason =
          unavailabilityReasonUpdate.mode === 'preserve'
            ? existing.unavailability_reason
            : unavailabilityReasonUpdate.value;

        await tx.query(
          `UPDATE player
           SET roster_status = $2,
               note = $3,
               expected_return_at = $4,
               unavailability_type = $5,
               unavailability_reason = $6
           WHERE id = $1`,
          [
            playerId,
            rosterStatus,
            note,
            expectedReturnAt,
            unavailabilityType,
            nextUnavailabilityReason,
          ],
        );
      });

      const [updatedPlayerResult, positionsResult] = await Promise.all([
        db.query<RosterPlayerRow>(
          `SELECT p.id, p.user_id, u.name, u.email,
                  p.roster_status, p.note, p.expected_return_at,
                  p.unavailability_type, p.unavailability_reason
           FROM player p
           JOIN "user" u ON u.id = p.user_id
           WHERE p.id = $1`,
          [playerId],
        ),
        db.query<RosterPositionRow>(
          `SELECT pp.player_id, pp.unit, pp.position, pp.approval_state
           FROM player_position pp
           WHERE pp.player_id = $1
           ORDER BY
             CASE pp.unit WHEN 'ofensiva' THEN 1 WHEN 'defesa' THEN 2 ELSE 3 END,
             pp.position ASC`,
          [playerId],
        ),
      ]);

      const positions: PlayerPosition[] = positionsResult.rows.map((row) => ({
        unit: row.unit,
        position: row.position,
        approvalState: row.approval_state,
      }));

      return { player: mapRosterPlayer(updatedPlayerResult.rows[0], positions) };
    },
  );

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

  app.put('/me/unavailability', { preHandler: [app.requireAuth] }, async (req) => {
    const sessionUser = req.sessionUser!;
    if (sessionUser.role !== 'jogador') {
      throw new HttpError(403, 'apenas jogadores podem informar indisponibilidade');
    }

    const body = req.body as { reason?: unknown } | null | undefined;
    if (!body || typeof body.reason !== 'string') {
      throw new HttpError(400, 'informe o motivo da indisponibilidade');
    }
    const trimmedReason = body.reason.trim();
    if (!trimmedReason) {
      throw new HttpError(400, 'informe o motivo da indisponibilidade');
    }
    if (trimmedReason.length > MAX_TEXT_LENGTH) {
      throw new HttpError(
        400,
        `motivo da indisponibilidade deve ter no máximo ${MAX_TEXT_LENGTH} caracteres`,
      );
    }

    const userRow = await findUserById(db, sessionUser.id);
    if (!userRow) throw new HttpError(401, 'não autenticado');

    await db.transaction(async (tx) => {
      const current = await tx.query<{
        id: string;
        roster_status: RosterStatus;
        unavailability_type: UnavailabilityType | null;
      }>(
        `SELECT id, roster_status, unavailability_type
         FROM player
         WHERE user_id = $1
         FOR UPDATE`,
        [userRow.id],
      );
      const row = current.rows[0];
      if (
        row &&
        (row.roster_status === 'lesionado' || row.roster_status === 'reformado')
      ) {
        throw new HttpError(
          409,
          'Seu status atual impede informar indisponibilidade pelo perfil; procure o staff.',
        );
      }
      if (
        row &&
        row.roster_status === 'indisponivel' &&
        row.unavailability_type !== null
      ) {
        throw new HttpError(
          409,
          'Sua indisponibilidade já foi classificada pelo staff e não pode mais ser alterada pelo perfil.',
        );
      }

      if (row) {
        await tx.query(
          `UPDATE player
           SET roster_status = 'indisponivel',
               unavailability_type = NULL,
               unavailability_reason = $2,
               expected_return_at = NULL
           WHERE id = $1`,
          [row.id, trimmedReason],
        );
      } else {
        await tx.query(
          `INSERT INTO player
            (team_id, user_id, roster_status, unavailability_type, unavailability_reason, expected_return_at)
           VALUES ($1, $2, 'indisponivel', NULL, $3, NULL)`,
          [userRow.team_id, userRow.id, trimmedReason],
        );
      }
    });

    const user = await toPublicUser(db, userRow);
    return { user };
  });
}
