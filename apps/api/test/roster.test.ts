import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TEAM_TIMEZONE } from '../src/domain.js';
import {
  createTestContext,
  injectWithSession,
  registerViaEmail,
  type TestContext,
} from './helpers.js';

function lisbonDateWithOffset(daysOffset: number): string {
  const date = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TEAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')!.value;
  const month = parts.find((p) => p.type === 'month')!.value;
  const day = parts.find((p) => p.type === 'day')!.value;
  return `${year}-${month}-${day}`;
}

describe('elenco e perfil (GET /roster, PATCH /roster/:id/status, PUT /me/* e sessão)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.db.close();
  });

  describe('GET /auth/session — status do elenco', () => {
    it('devolve rosterStatus, rosterNote, expectedReturnAt e indisponibilidade reais para jogador e null para staff', async () => {
      const playerRes = await registerViaEmail(ctx, {
        email: 'session-player@example.com',
        name: 'Carlos Silva',
        role: 'jogador',
        positions: ['WR'],
      });
      expect(playerRes.statusCode).toBe(200);
      expect(playerRes.json().user).toMatchObject({
        role: 'jogador',
        rosterStatus: 'disponivel',
        rosterNote: null,
        expectedReturnAt: null,
        unavailabilityType: null,
        unavailabilityReason: null,
      });

      const returnIso = '2026-06-15T12:00:00.000Z';
      await ctx.db.query(
        `UPDATE player
         SET roster_status = 'lesionado',
             note = 'Entorse no tornozelo',
             expected_return_at = $2
         WHERE user_id = $1`,
        [playerRes.json().user.id, returnIso],
      );

      const playerSession = await injectWithSession(ctx, playerRes, {
        method: 'GET',
        url: '/auth/session',
      });
      expect(playerSession.statusCode).toBe(200);
      expect(playerSession.json().user).toMatchObject({
        role: 'jogador',
        rosterStatus: 'lesionado',
        rosterNote: 'Entorse no tornozelo',
        expectedReturnAt: returnIso,
        unavailabilityType: null,
        unavailabilityReason: null,
      });

      const headRes = await registerViaEmail(ctx, {
        email: 'head@example.com',
        role: 'staff',
      });
      expect(headRes.statusCode).toBe(200);
      expect(headRes.json().user).toMatchObject({
        role: 'staff',
        rosterStatus: null,
        rosterNote: null,
        expectedReturnAt: null,
        unavailabilityType: null,
        unavailabilityReason: null,
      });

      const headSession = await injectWithSession(ctx, headRes, {
        method: 'GET',
        url: '/auth/session',
      });
      expect(headSession.statusCode).toBe(200);
      expect(headSession.json().user).toMatchObject({
        role: 'staff',
        rosterStatus: null,
        rosterNote: null,
        expectedReturnAt: null,
        unavailabilityType: null,
        unavailabilityReason: null,
      });
    });
  });

  describe('GET /roster', () => {
    it('rejeita sem sessão (401), jogador (403) e staff pendente (403)', async () => {
      const unauth = await ctx.app.inject({
        method: 'GET',
        url: '/roster',
      });
      expect(unauth.statusCode).toBe(401);

      const player = await registerViaEmail(ctx, {
        email: 'roster-auth-player@example.com',
        name: 'Jogador Auth',
        role: 'jogador',
      });
      const asPlayer = await injectWithSession(ctx, player, {
        method: 'GET',
        url: '/roster',
      });
      expect(asPlayer.statusCode).toBe(403);

      const pendingStaff = await registerViaEmail(ctx, {
        email: 'roster-pending-staff@example.com',
        name: 'Staff Pendente',
        role: 'staff',
      });
      const asPending = await injectWithSession(ctx, pendingStaff, {
        method: 'GET',
        url: '/roster',
      });
      expect(asPending.statusCode).toBe(403);
    });

    it('permite head coach e staff ativo, retornando jogadores com posições, unidades, status, indisponibilidade e filtros', async () => {
      const localCtx = await createTestContext();
      try {
        const ana = await registerViaEmail(localCtx, {
          email: 'ana@example.com',
          name: 'Ana Quarterback',
          role: 'jogador',
          positions: ['WR', 'QB'],
        });
        const bruno = await registerViaEmail(localCtx, {
          email: 'bruno@example.com',
          name: 'Bruno Linebacker',
          role: 'jogador',
          positions: ['LB'],
        });
        const semNome = await registerViaEmail(localCtx, {
          email: 'carlos@example.com',
          role: 'jogador',
          positions: ['CB'],
        });
        const daniel = await registerViaEmail(localCtx, {
          email: 'daniel@example.com',
          name: 'Daniel Safety',
          role: 'jogador',
          positions: ['S'],
        });
        const eduardo = await registerViaEmail(localCtx, {
          email: 'eduardo@example.com',
          name: 'Eduardo Runningback',
          role: 'jogador',
          positions: ['RB'],
        });
        const felipe = await registerViaEmail(localCtx, {
          email: 'felipe@example.com',
          name: 'Felipe TightEnd',
          role: 'jogador',
          positions: ['TE'],
        });

        const teamRes = await localCtx.db.query<{ id: string }>(
          `SELECT id FROM team WHERE code = 'NAVS-2026'`,
        );
        const teamId = teamRes.rows[0].id;

        const anaPlayer = await localCtx.db.query<{ id: string }>(
          'SELECT id FROM player WHERE user_id = $1',
          [ana.json().user.id],
        );
        await localCtx.db.query(
          `UPDATE player_position SET approval_state = 'aprovada'
           WHERE player_id = $1 AND position = 'QB'`,
          [anaPlayer.rows[0].id],
        );
        await localCtx.db.query(
          `INSERT INTO player_position (team_id, player_id, unit, position, approval_state)
           VALUES ($1, $2, 'special_teams', 'K', 'aprovada')`,
          [teamId, anaPlayer.rows[0].id],
        );

        const brunoReturn = '2026-07-01T15:30:00.000Z';
        const brunoPlayer = await localCtx.db.query<{ id: string }>(
          'SELECT id FROM player WHERE user_id = $1',
          [bruno.json().user.id],
        );
        await localCtx.db.query(
          `UPDATE player
           SET roster_status = 'lesionado',
               note = 'Fisioterapia joelho',
               expected_return_at = $2
           WHERE id = $1`,
          [brunoPlayer.rows[0].id, brunoReturn],
        );
        await localCtx.db.query(
          `UPDATE player_position SET approval_state = 'aprovada'
           WHERE player_id = $1 AND position = 'LB'`,
          [brunoPlayer.rows[0].id],
        );

        await localCtx.db.query(
          `UPDATE player SET roster_status = 'reformado', note = 'Aposentado em 2025'
           WHERE user_id = $1`,
          [semNome.json().user.id],
        );

        // Daniel: indisponivel pendente (sem classificação)
        await localCtx.db.query(
          `UPDATE player
           SET roster_status = 'indisponivel',
               unavailability_type = NULL,
               unavailability_reason = 'Viagem a trabalho'
           WHERE user_id = $1`,
          [daniel.json().user.id],
        );

        // Eduardo: indisponivel justificada
        await localCtx.db.query(
          `UPDATE player
           SET roster_status = 'indisponivel',
               unavailability_type = 'justificada',
               unavailability_reason = 'Prova da faculdade'
           WHERE user_id = $1`,
          [eduardo.json().user.id],
        );

        // Felipe: indisponivel injustificada
        await localCtx.db.query(
          `UPDATE player
           SET roster_status = 'indisponivel',
               unavailability_type = 'injustificada',
               unavailability_reason = NULL,
               note = 'Suspenso por 2 treinos'
           WHERE user_id = $1`,
          [felipe.json().user.id],
        );

        const staffAtivo = await registerViaEmail(localCtx, {
          email: 'staff-ativo@example.com',
          name: 'Auxiliar',
          role: 'staff',
        });
        await localCtx.db.query(
          `UPDATE "user" SET approval_state = 'ativo' WHERE id = $1`,
          [staffAtivo.json().user.id],
        );

        const head = await registerViaEmail(localCtx, {
          email: 'head@example.com',
          role: 'staff',
        });

        const allRes = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster',
        });
        expect(allRes.statusCode).toBe(200);
        const { players } = allRes.json();
        expect(players).toHaveLength(6);
        expect(players.map((p: { email: string }) => p.email)).toEqual([
          'ana@example.com',
          'bruno@example.com',
          'carlos@example.com',
          'daniel@example.com',
          'eduardo@example.com',
          'felipe@example.com',
        ]);

        expect(players[0]).toEqual({
          id: anaPlayer.rows[0].id,
          userId: ana.json().user.id,
          name: 'Ana Quarterback',
          email: 'ana@example.com',
          rosterStatus: 'disponivel',
          note: null,
          expectedReturnAt: null,
          unavailabilityType: null,
          unavailabilityReason: null,
          positions: [
            { unit: 'ofensiva', position: 'QB', approvalState: 'aprovada' },
            { unit: 'ofensiva', position: 'WR', approvalState: 'pendente' },
            { unit: 'special_teams', position: 'K', approvalState: 'aprovada' },
          ],
          units: ['ofensiva', 'special_teams'],
        });

        expect(players[1]).toEqual({
          id: brunoPlayer.rows[0].id,
          userId: bruno.json().user.id,
          name: 'Bruno Linebacker',
          email: 'bruno@example.com',
          rosterStatus: 'lesionado',
          note: 'Fisioterapia joelho',
          expectedReturnAt: brunoReturn,
          unavailabilityType: null,
          unavailabilityReason: null,
          positions: [
            { unit: 'defesa', position: 'LB', approvalState: 'aprovada' },
          ],
          units: ['defesa'],
        });

        // Staff ativo também acessa
        const asActiveStaff = await injectWithSession(localCtx, staffAtivo, {
          method: 'GET',
          url: '/roster',
        });
        expect(asActiveStaff.statusCode).toBe(200);
        expect(asActiveStaff.json().players).toHaveLength(6);

        // Filtro por ?search=
        const byName = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?search=QUARTERBACK',
        });
        expect(byName.statusCode).toBe(200);
        expect(byName.json().players.map((p: { email: string }) => p.email)).toEqual([
          'ana@example.com',
        ]);

        const byEmail = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?search=CARLOS@example',
        });
        expect(byEmail.statusCode).toBe(200);
        expect(byEmail.json().players.map((p: { email: string }) => p.email)).toEqual([
          'carlos@example.com',
        ]);

        const byPositionSearch = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?search=lb',
        });
        expect(byPositionSearch.statusCode).toBe(200);
        expect(
          byPositionSearch.json().players.map((p: { email: string }) => p.email),
        ).toEqual(['bruno@example.com']);

        // Filtro dedicado por ?position=
        const byPosQb = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?position=QB',
        });
        expect(byPosQb.statusCode).toBe(200);
        expect(byPosQb.json().players.map((p: { email: string }) => p.email)).toEqual([
          'ana@example.com',
        ]);

        const byPosK = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?position=K',
        });
        expect(byPosK.statusCode).toBe(200);
        expect(byPosK.json().players.map((p: { email: string }) => p.email)).toEqual([
          'ana@example.com',
        ]);

        const byPosInvalid = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?position=XYZ',
        });
        expect(byPosInvalid.statusCode).toBe(400);

        // Filtro por ?unit=
        const byUnitSt = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unit=special_teams',
        });
        expect(byUnitSt.statusCode).toBe(200);
        expect(byUnitSt.json().players.map((p: { email: string }) => p.email)).toEqual([
          'ana@example.com',
        ]);

        // Filtro por ?status=
        const byStatus = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?status=lesionado',
        });
        expect(byStatus.statusCode).toBe(200);
        expect(byStatus.json().players.map((p: { email: string }) => p.email)).toEqual([
          'bruno@example.com',
        ]);

        // Filtro por ?unavailabilityType=
        const byUnavPendente = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unavailabilityType=pendente',
        });
        expect(byUnavPendente.statusCode).toBe(200);
        expect(
          byUnavPendente.json().players.map((p: { email: string }) => p.email),
        ).toEqual(['daniel@example.com']);
        expect(byUnavPendente.json().players[0]).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: null,
          unavailabilityReason: 'Viagem a trabalho',
        });

        const byUnavJustificada = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unavailabilityType=justificada',
        });
        expect(byUnavJustificada.statusCode).toBe(200);
        expect(
          byUnavJustificada.json().players.map((p: { email: string }) => p.email),
        ).toEqual(['eduardo@example.com']);

        const byUnavInjustificada = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unavailabilityType=injustificada',
        });
        expect(byUnavInjustificada.statusCode).toBe(200);
        expect(
          byUnavInjustificada.json().players.map((p: { email: string }) => p.email),
        ).toEqual(['felipe@example.com']);

        const byUnavInvalid = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unavailabilityType=abono',
        });
        expect(byUnavInvalid.statusCode).toBe(400);

        // Filtros combinados
        const combined = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unit=defesa&position=LB&status=lesionado&search=bruno',
        });
        expect(combined.statusCode).toBe(200);
        expect(combined.json().players.map((p: { email: string }) => p.email)).toEqual([
          'bruno@example.com',
        ]);

        // Valores inválidos -> 400
        const invalidUnit = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unit=ataque',
        });
        expect(invalidUnit.statusCode).toBe(400);

        const invalidStatus = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?status=machucado',
        });
        expect(invalidStatus.statusCode).toBe(400);
      } finally {
        await localCtx.db.close();
      }
    });
  });

  describe('PATCH /roster/:playerId/status', () => {
    it('aplica autorização (401/403), validação de UUID (400) e isolamento por time (404)', async () => {
      const localCtx = await createTestContext();
      try {
        const playerRes = await registerViaEmail(localCtx, {
          email: 'patch-target@example.com',
          name: 'Target Player',
          role: 'jogador',
          positions: ['WR'],
        });
        const playerRow = await localCtx.db.query<{ id: string }>(
          'SELECT id FROM player WHERE user_id = $1',
          [playerRes.json().user.id],
        );
        const playerId = playerRow.rows[0].id;

        // 401 sem sessão
        const unauth = await localCtx.app.inject({
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'disponivel' },
        });
        expect(unauth.statusCode).toBe(401);

        // 403 para jogador
        const asPlayer = await injectWithSession(localCtx, playerRes, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'disponivel' },
        });
        expect(asPlayer.statusCode).toBe(403);

        // 403 para staff pendente
        const pendingStaff = await registerViaEmail(localCtx, {
          email: 'patch-pending@example.com',
          role: 'staff',
        });
        const asPending = await injectWithSession(localCtx, pendingStaff, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'disponivel' },
        });
        expect(asPending.statusCode).toBe(403);

        const head = await registerViaEmail(localCtx, {
          email: 'head@example.com',
          role: 'staff',
        });

        // 400 para playerId não UUID
        const badUuid = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: '/roster/not-a-uuid/status',
          payload: { rosterStatus: 'disponivel' },
        });
        expect(badUuid.statusCode).toBe(400);

        // 404 para UUID inexistente
        const notFound = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: '/roster/00000000-0000-0000-0000-000000000000/status',
          payload: { rosterStatus: 'disponivel' },
        });
        expect(notFound.statusCode).toBe(404);

        // 404 para jogador de outro time (isolamento multi-time)
        const otherTeam = await localCtx.db.query<{ id: string }>(
          `SELECT id FROM team WHERE code = 'DEVILS-2026'`,
        );
        const otherUser = await localCtx.db.query<{ id: string }>(
          `INSERT INTO "user" (team_id, email, name, role, approval_state)
           VALUES ($1, 'rival@example.com', 'Rival', 'jogador', 'ativo')
           RETURNING id`,
          [otherTeam.rows[0].id],
        );
        const otherPlayer = await localCtx.db.query<{ id: string }>(
          `INSERT INTO player (team_id, user_id, roster_status)
           VALUES ($1, $2, 'disponivel')
           RETURNING id`,
          [otherTeam.rows[0].id, otherUser.rows[0].id],
        );

        const crossTeam = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${otherPlayer.rows[0].id}/status`,
          payload: { rosterStatus: 'reformado' },
        });
        expect(crossTeam.statusCode).toBe(404);
      } finally {
        await localCtx.db.close();
      }
    });

    it('valida regras de expectedReturnAt, unavailabilityType e limpa campos ao trocar status', async () => {
      const localCtx = await createTestContext();
      try {
        const playerRes = await registerViaEmail(localCtx, {
          email: 'status-rules@example.com',
          name: 'Lucas OL',
          role: 'jogador',
          positions: ['OL'],
        });
        const playerRow = await localCtx.db.query<{ id: string }>(
          'SELECT id FROM player WHERE user_id = $1',
          [playerRes.json().user.id],
        );
        const playerId = playerRow.rows[0].id;

        const head = await registerViaEmail(localCtx, {
          email: 'head@example.com',
          role: 'staff',
        });

        const yesterday = lisbonDateWithOffset(-1);
        const today = lisbonDateWithOffset(0);
        const nextWeek = lisbonDateWithOffset(7);

        // Status inválido -> 400
        const badStatus = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'suspenso' },
        });
        expect(badStatus.statusCode).toBe(400);

        // Nota > 500 chars -> 400
        const longNote = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'disponivel', note: 'a'.repeat(501) },
        });
        expect(longNote.statusCode).toBe(400);

        // Lesionado com data passada -> 400
        const pastDate = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'lesionado', expectedReturnAt: yesterday },
        });
        expect(pastDate.statusCode).toBe(400);

        // Lesionado com formato inválido ou data inexistente -> 400
        const invalidFormat = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'lesionado', expectedReturnAt: 'amanha' },
        });
        expect(invalidFormat.statusCode).toBe(400);

        const invalidCalendar = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'lesionado', expectedReturnAt: '2028-02-30' },
        });
        expect(invalidCalendar.statusCode).toBe(400);

        // Lesionado com unavailabilityType -> 400
        const injuredWithUnav = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            unavailabilityType: 'justificada',
          },
        });
        expect(injuredWithUnav.statusCode).toBe(400);

        // Lesionado com data de hoje (Europe/Lisbon) -> 200
        const injuredToday = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            expectedReturnAt: today,
            note: '  Reavaliação hoje  ',
          },
        });
        expect(injuredToday.statusCode).toBe(200);
        expect(injuredToday.json().player).toMatchObject({
          rosterStatus: 'lesionado',
          note: 'Reavaliação hoje',
          expectedReturnAt: `${today}T12:00:00.000Z`,
          unavailabilityType: null,
          unavailabilityReason: null,
        });

        // Lesionado com data futura ISO timestamp -> 200
        const futureIso = `${nextWeek}T18:00:00.000Z`;
        const injuredFuture = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            expectedReturnAt: futureIso,
            note: '   ',
          },
        });
        expect(injuredFuture.statusCode).toBe(200);
        expect(injuredFuture.json().player).toMatchObject({
          rosterStatus: 'lesionado',
          note: null,
          expectedReturnAt: futureIso,
        });

        // Indisponivel sem unavailabilityType -> 400
        const unavMissingType = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'indisponivel' },
        });
        expect(unavMissingType.statusCode).toBe(400);

        // Indisponivel com expectedReturnAt -> 400
        const unavWithReturn = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'injustificada',
            expectedReturnAt: nextWeek,
          },
        });
        expect(unavWithReturn.statusCode).toBe(400);

        // Transição lesionado -> indisponivel (injustificada + observação de suspensão) limpa expectedReturnAt
        const toSuspended = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'injustificada',
            unavailabilityReason: 'Faltou sem aviso prévio',
            note: 'Suspensão disciplinar de 1 jogo',
          },
        });
        expect(toSuspended.statusCode).toBe(200);
        expect(toSuspended.json().player).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: 'injustificada',
          unavailabilityReason: 'Faltou sem aviso prévio',
          note: 'Suspensão disciplinar de 1 jogo',
          expectedReturnAt: null,
        });

        // Atualizar indisponivel omitindo unavailabilityReason preserva o existente
        const keepReason = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'justificada',
            note: 'Justificativa apresentada depois',
          },
        });
        expect(keepReason.statusCode).toBe(200);
        expect(keepReason.json().player).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: 'justificada',
          unavailabilityReason: 'Faltou sem aviso prévio',
          note: 'Justificativa apresentada depois',
        });

        // Enviar unavailabilityReason: null limpa explicitamente
        const clearReason = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'justificada',
            unavailabilityReason: null,
          },
        });
        expect(clearReason.statusCode).toBe(200);
        expect(clearReason.json().player).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: 'justificada',
          unavailabilityReason: null,
          note: null,
        });

        // Disponivel / reformado rejeitam expectedReturnAt e unavailabilityType
        const availWithReturn = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'disponivel', expectedReturnAt: nextWeek },
        });
        expect(availWithReturn.statusCode).toBe(400);

        const retiredWithUnav = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'reformado',
            unavailabilityType: 'justificada',
          },
        });
        expect(retiredWithUnav.statusCode).toBe(400);

        // Transição indisponivel -> disponivel limpa unavailabilityType e unavailabilityReason
        const toAvailable = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'disponivel' },
        });
        expect(toAvailable.statusCode).toBe(200);
        expect(toAvailable.json().player).toMatchObject({
          rosterStatus: 'disponivel',
          note: null,
          expectedReturnAt: null,
          unavailabilityType: null,
          unavailabilityReason: null,
        });
      } finally {
        await localCtx.db.close();
      }
    });

    it('valida fronteira de data civil em Europe/Lisbon (WEST UTC+1 vs WET UTC+0)', async () => {
      const localCtx = await createTestContext();
      try {
        const playerRes = await registerViaEmail(localCtx, {
          email: 'lisbon-tz-player@example.com',
          name: 'Jogador Lisboa',
          role: 'jogador',
        });
        const playerId = (
          await localCtx.db.query<{ id: string }>(
            'SELECT id FROM player WHERE user_id = $1',
            [playerRes.json().user.id],
          )
        ).rows[0].id;

        const head = await registerViaEmail(localCtx, {
          email: 'head@example.com',
          role: 'staff',
        });

        // Evita expiração ou touchSession durante o relógio controlado nos testes de fronteira.
        await localCtx.db.query(
          `UPDATE session
           SET expires_at = '2099-01-01T00:00:00.000Z',
               last_seen_at = '2099-01-01T00:00:00.000Z'`,
        );

        vi.useFakeTimers({ toFake: ['Date'] });

        // Verão (WEST, UTC+1): 2026-07-15T23:30:00Z já é 2026-07-16 00:30 em Lisboa.
        vi.setSystemTime(new Date('2026-07-15T23:30:00.000Z'));

        const westPastDate = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'lesionado', expectedReturnAt: '2026-07-15' },
        });
        expect(westPastDate.statusCode).toBe(400);

        const westPastIso = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            expectedReturnAt: '2026-07-15T22:59:59.000Z',
          },
        });
        expect(westPastIso.statusCode).toBe(400);

        const westTodayDate = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'lesionado', expectedReturnAt: '2026-07-16' },
        });
        expect(westTodayDate.statusCode).toBe(200);
        expect(westTodayDate.json().player.expectedReturnAt).toBe(
          '2026-07-16T12:00:00.000Z',
        );

        const westBoundaryIso = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            expectedReturnAt: '2026-07-15T23:00:00.000Z',
          },
        });
        expect(westBoundaryIso.statusCode).toBe(200);
        expect(westBoundaryIso.json().player.expectedReturnAt).toBe(
          '2026-07-15T23:00:00.000Z',
        );

        // Inverno (WET, UTC+0): 2026-01-15T23:30:00Z ainda é 2026-01-15 23:30 em Lisboa.
        vi.setSystemTime(new Date('2026-01-15T23:30:00.000Z'));

        const wetPastDate = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'lesionado', expectedReturnAt: '2026-01-14' },
        });
        expect(wetPastDate.statusCode).toBe(400);

        const wetPastIso = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            expectedReturnAt: '2026-01-14T23:59:59.000Z',
          },
        });
        expect(wetPastIso.statusCode).toBe(400);

        const wetTodayDate = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'lesionado', expectedReturnAt: '2026-01-15' },
        });
        expect(wetTodayDate.statusCode).toBe(200);
        expect(wetTodayDate.json().player.expectedReturnAt).toBe(
          '2026-01-15T12:00:00.000Z',
        );

        const wetBoundaryIso = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            expectedReturnAt: '2026-01-15T00:00:00.000Z',
          },
        });
        expect(wetBoundaryIso.statusCode).toBe(200);
        expect(wetBoundaryIso.json().player.expectedReturnAt).toBe(
          '2026-01-15T00:00:00.000Z',
        );
      } finally {
        vi.useRealTimers();
        await localCtx.db.close();
      }
    });
  });

  describe('PUT /me/unavailability e fluxo completo com staff', () => {
    it('rejeita sem sessão (401), rejeita staff (403) e valida motivo (400)', async () => {
      const unauth = await ctx.app.inject({
        method: 'PUT',
        url: '/me/unavailability',
        payload: { reason: 'Viagem' },
      });
      expect(unauth.statusCode).toBe(401);

      const staff = await registerViaEmail(ctx, {
        email: 'unav-staff@example.com',
        role: 'staff',
      });
      expect(staff.statusCode).toBe(200);
      const asStaff = await injectWithSession(ctx, staff, {
        method: 'PUT',
        url: '/me/unavailability',
        payload: { reason: 'Viagem' },
      });
      expect(asStaff.statusCode).toBe(403);

      const player = await registerViaEmail(ctx, {
        email: 'unav-validation@example.com',
        role: 'jogador',
      });
      expect(player.statusCode).toBe(200);

      const empty = await injectWithSession(ctx, player, {
        method: 'PUT',
        url: '/me/unavailability',
        payload: { reason: '   ' },
      });
      expect(empty.statusCode).toBe(400);

      const tooLong = await injectWithSession(ctx, player, {
        method: 'PUT',
        url: '/me/unavailability',
        payload: { reason: 'x'.repeat(501) },
      });
      expect(tooLong.statusCode).toBe(400);
    });

    it('executa fluxo completo: jogador informa motivo -> pendente -> staff classifica -> bloqueio 409 para lesionado e reformado', async () => {
      const localCtx = await createTestContext();
      try {
        const playerRes = await registerViaEmail(localCtx, {
          email: 'flow-player@example.com',
          name: 'Mateus WR',
          role: 'jogador',
          positions: ['WR'],
        });
        expect(playerRes.statusCode).toBe(200);
        const playerRow = await localCtx.db.query<{ id: string }>(
          'SELECT id FROM player WHERE user_id = $1',
          [playerRes.json().user.id],
        );
        const playerId = playerRow.rows[0].id;

        const head = await registerViaEmail(localCtx, {
          email: 'head@example.com',
          role: 'staff',
        });

        // 1. Jogador informa indisponibilidade no Perfil
        const reported = await injectWithSession(localCtx, playerRes, {
          method: 'PUT',
          url: '/me/unavailability',
          payload: { reason: '  Viagem profissional por 2 semanas  ' },
        });
        expect(reported.statusCode).toBe(200);
        expect(reported.json().user).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: null,
          unavailabilityReason: 'Viagem profissional por 2 semanas',
          expectedReturnAt: null,
        });

        // 1b. Jogador reenvia PUT /me/unavailability enquanto ainda em Aguardando análise -> 200, sobrescreve sem duplicar
        const updatedWhilePending = await injectWithSession(localCtx, playerRes, {
          method: 'PUT',
          url: '/me/unavailability',
          payload: { reason: 'Viagem profissional estendida para 3 semanas' },
        });
        expect(updatedWhilePending.statusCode).toBe(200);
        expect(updatedWhilePending.json().user).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: null,
          unavailabilityReason: 'Viagem profissional estendida para 3 semanas',
          expectedReturnAt: null,
        });
        const playerCount = await localCtx.db.query<{ count: string }>(
          'SELECT COUNT(*)::text AS count FROM player WHERE user_id = $1',
          [playerRes.json().user.id],
        );
        expect(playerCount.rows[0].count).toBe('1');

        // 2. Staff enxerga no filtro ?unavailabilityType=pendente com o motivo atualizado
        const pendingList = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unavailabilityType=pendente',
        });
        expect(pendingList.statusCode).toBe(200);
        expect(pendingList.json().players).toHaveLength(1);
        expect(pendingList.json().players[0]).toMatchObject({
          id: playerId,
          rosterStatus: 'indisponivel',
          unavailabilityType: null,
          unavailabilityReason: 'Viagem profissional estendida para 3 semanas',
        });

        // 2b. Trava otimista: staff tenta classificar com expectedUnavailabilityReason desatualizado -> 409 sem alterar o banco
        const badExpectedType = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'justificada',
            expectedUnavailabilityReason: 123,
          },
        });
        expect(badExpectedType.statusCode).toBe(400);

        const staleClassify = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'justificada',
            note: 'Tentativa com motivo antigo',
            expectedUnavailabilityReason: 'Viagem profissional por 2 semanas',
          },
        });
        expect(staleClassify.statusCode).toBe(409);
        expect(staleClassify.json()).toEqual({
          error:
            'O jogador atualizou o motivo enquanto você revisava. Revise o novo texto antes de classificar.',
        });

        const unchangedCheck = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unavailabilityType=pendente',
        });
        expect(unchangedCheck.statusCode).toBe(200);
        expect(unchangedCheck.json().players[0]).toMatchObject({
          id: playerId,
          rosterStatus: 'indisponivel',
          unavailabilityType: null,
          unavailabilityReason: 'Viagem profissional estendida para 3 semanas',
          note: null,
        });

        // 3. Staff reenvia com o expectedUnavailabilityReason atualizado -> 200 e classifica preservando o motivo
        const classified = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'justificada',
            note: 'Avisou com antecedência',
            expectedUnavailabilityReason:
              'Viagem profissional estendida para 3 semanas',
          },
        });
        expect(classified.statusCode).toBe(200);
        expect(classified.json().player).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: 'justificada',
          unavailabilityReason: 'Viagem profissional estendida para 3 semanas',
          note: 'Avisou com antecedência',
        });

        // 4. Sessão do jogador reflete classificação do staff
        const sessionAfter = await injectWithSession(localCtx, playerRes, {
          method: 'GET',
          url: '/auth/session',
        });
        expect(sessionAfter.statusCode).toBe(200);
        expect(sessionAfter.json().user).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: 'justificada',
          unavailabilityReason: 'Viagem profissional estendida para 3 semanas',
          rosterNote: 'Avisou com antecedência',
        });

        // 5. Jogador tenta alterar motivo após classificação (justificada) -> 409 e preserva intacto
        const blockedJustified = await injectWithSession(localCtx, playerRes, {
          method: 'PUT',
          url: '/me/unavailability',
          payload: { reason: 'Tentativa de sobrescrever após classificação' },
        });
        expect(blockedJustified.statusCode).toBe(409);
        expect(blockedJustified.json()).toEqual({
          error:
            'Sua indisponibilidade já foi classificada pelo staff e não pode mais ser alterada pelo perfil.',
        });

        const sessionAfterBlockedJustified = await injectWithSession(
          localCtx,
          playerRes,
          {
            method: 'GET',
            url: '/auth/session',
          },
        );
        expect(sessionAfterBlockedJustified.json().user).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: 'justificada',
          unavailabilityReason: 'Viagem profissional estendida para 3 semanas',
        });

        // 5b. Também bloqueia com 409 quando classificada como injustificada e preserva intacto
        const reclassified = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'indisponivel',
            unavailabilityType: 'injustificada',
            note: 'Sem comprovante',
          },
        });
        expect(reclassified.statusCode).toBe(200);

        const blockedUnjustified = await injectWithSession(
          localCtx,
          playerRes,
          {
            method: 'PUT',
            url: '/me/unavailability',
            payload: { reason: 'Tentativa de sobrescrever injustificada' },
          },
        );
        expect(blockedUnjustified.statusCode).toBe(409);
        expect(blockedUnjustified.json()).toEqual({
          error:
            'Sua indisponibilidade já foi classificada pelo staff e não pode mais ser alterada pelo perfil.',
        });

        const sessionAfterBlockedUnjustified = await injectWithSession(
          localCtx,
          playerRes,
          {
            method: 'GET',
            url: '/auth/session',
          },
        );
        expect(sessionAfterBlockedUnjustified.json().user).toMatchObject({
          rosterStatus: 'indisponivel',
          unavailabilityType: 'injustificada',
          unavailabilityReason: 'Viagem profissional estendida para 3 semanas',
        });

        // 6. Staff muda jogador para lesionado -> limpa indisponibilidade e bloqueia PUT /me/unavailability com 409
        const toInjured = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: {
            rosterStatus: 'lesionado',
            expectedReturnAt: lisbonDateWithOffset(14),
            note: 'Lesão muscular',
          },
        });
        expect(toInjured.statusCode).toBe(200);
        expect(toInjured.json().player).toMatchObject({
          rosterStatus: 'lesionado',
          unavailabilityType: null,
          unavailabilityReason: null,
        });

        const blockedInjured = await injectWithSession(localCtx, playerRes, {
          method: 'PUT',
          url: '/me/unavailability',
          payload: { reason: 'Outro motivo' },
        });
        expect(blockedInjured.statusCode).toBe(409);
        expect(blockedInjured.json()).toEqual({
          error:
            'Seu status atual impede informar indisponibilidade pelo perfil; procure o staff.',
        });

        // 7. Staff muda jogador para reformado -> também bloqueia PUT /me/unavailability com 409
        const toRetired = await injectWithSession(localCtx, head, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'reformado', note: 'Encerrou carreira' },
        });
        expect(toRetired.statusCode).toBe(200);

        const blockedRetired = await injectWithSession(localCtx, playerRes, {
          method: 'PUT',
          url: '/me/unavailability',
          payload: { reason: 'Outro motivo' },
        });
        expect(blockedRetired.statusCode).toBe(409);
        expect(blockedRetired.json()).toEqual({
          error:
            'Seu status atual impede informar indisponibilidade pelo perfil; procure o staff.',
        });
      } finally {
        await localCtx.db.close();
      }
    });
  });

  describe('PUT /me/positions', () => {
    it('rejeita sem sessão (401) e rejeita staff (403)', async () => {
      const unauth = await ctx.app.inject({
        method: 'PUT',
        url: '/me/positions',
        payload: { positions: ['QB'] },
      });
      expect(unauth.statusCode).toBe(401);

      const staff = await registerViaEmail(ctx, {
        email: 'admin@example.com',
        role: 'staff',
      });
      expect(staff.statusCode).toBe(200);
      const asStaff = await injectWithSession(ctx, staff, {
        method: 'PUT',
        url: '/me/positions',
        payload: { positions: ['QB'] },
      });
      expect(asStaff.statusCode).toBe(403);
      expect(asStaff.json()).toEqual({
        error: 'apenas jogadores podem atualizar posições',
      });
    });

    it('rejeita payload inválido: vazio, duplicado, desconhecido ou special_teams (400)', async () => {
      const player = await registerViaEmail(ctx, {
        email: 'positions-validation@example.com',
        role: 'jogador',
        positions: ['QB'],
      });

      const empty = await injectWithSession(ctx, player, {
        method: 'PUT',
        url: '/me/positions',
        payload: { positions: [] },
      });
      expect(empty.statusCode).toBe(400);
      expect(empty.json().error).toContain('escolha ao menos uma posição');

      const duplicate = await injectWithSession(ctx, player, {
        method: 'PUT',
        url: '/me/positions',
        payload: { positions: ['QB', 'QB'] },
      });
      expect(duplicate.statusCode).toBe(400);
      expect(duplicate.json().error).toContain('posição duplicada');

      const unknown = await injectWithSession(ctx, player, {
        method: 'PUT',
        url: '/me/positions',
        payload: { positions: ['XYZ'] },
      });
      expect(unknown.statusCode).toBe(400);

      const specialTeams = await injectWithSession(ctx, player, {
        method: 'PUT',
        url: '/me/positions',
        payload: { positions: ['QB', 'K'] },
      });
      expect(specialTeams.statusCode).toBe(400);
    });

    it('salva novas posições como pendente, preserva aprovadas e preserva special_teams', async () => {
      const playerRes = await registerViaEmail(ctx, {
        email: 'positions-update@example.com',
        name: 'Diego Receiver',
        role: 'jogador',
        positions: ['QB', 'WR'],
      });
      expect(playerRes.statusCode).toBe(200);

      const userId = playerRes.json().user.id;
      const playerRow = await ctx.db.query<{ id: string; team_id: string }>(
        'SELECT id, team_id FROM player WHERE user_id = $1',
        [userId],
      );
      const { id: playerId, team_id: teamId } = playerRow.rows[0];

      await ctx.db.query(
        `UPDATE player_position SET approval_state = 'aprovada'
         WHERE player_id = $1 AND position = 'QB'`,
        [playerId],
      );
      await ctx.db.query(
        `INSERT INTO player_position (team_id, player_id, unit, position, approval_state)
         VALUES ($1, $2, 'special_teams', 'K', 'aprovada')`,
        [teamId, playerId],
      );

      const updated = await injectWithSession(ctx, playerRes, {
        method: 'PUT',
        url: '/me/positions',
        payload: { positions: ['QB', 'LB'] },
      });
      expect(updated.statusCode).toBe(200);
      const { user } = updated.json();
      expect(user.positions).toEqual(
        expect.arrayContaining([
          { unit: 'ofensiva', position: 'QB', approvalState: 'aprovada' },
          { unit: 'defesa', position: 'LB', approvalState: 'pendente' },
          { unit: 'special_teams', position: 'K', approvalState: 'aprovada' },
        ]),
      );
      expect(user.positions).toHaveLength(3);
      expect(user.units).toEqual(['ofensiva', 'special_teams']);
      expect(user.rosterStatus).toBe('disponivel');

      const session = await injectWithSession(ctx, playerRes, {
        method: 'GET',
        url: '/auth/session',
      });
      expect(session.statusCode).toBe(200);
      expect(session.json().user).toEqual(user);
    });
  });
});
