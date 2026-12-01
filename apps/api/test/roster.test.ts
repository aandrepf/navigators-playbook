import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTestContext,
  injectWithSession,
  registerViaEmail,
  type TestContext,
} from './helpers.js';

describe('elenco e perfil (GET /roster, PUT /me/positions e sessão)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.db.close();
  });

  describe('GET /auth/session — status do elenco', () => {
    it('devolve rosterStatus, rosterNote e expectedReturnAt reais para jogador e null para staff', async () => {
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

    it('permite head coach e staff ativo, retornando jogadores com posições, unidades, status e filtros', async () => {
      const localCtx = await createTestContext();
      try {
        // Cria 3 jogadores distintos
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

        const teamRes = await localCtx.db.query<{ id: string }>(
          `SELECT id FROM team WHERE code = 'NAVS-2026'`,
        );
        const teamId = teamRes.rows[0].id;

        // Aprova QB da Ana e atribui special_teams (K aprovada)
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

        // Marca Bruno como lesionado com nota e data de retorno, e aprova LB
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

        // Marca Carlos como reformado
        await localCtx.db.query(
          `UPDATE player SET roster_status = 'reformado', note = 'Aposentado em 2025'
           WHERE user_id = $1`,
          [semNome.json().user.id],
        );

        // Staff ativo sem subpapel + Head Coach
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

        // Head coach lista todo o elenco ordenado por nome/e-mail
        const allRes = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster',
        });
        expect(allRes.statusCode).toBe(200);
        const { players } = allRes.json();
        expect(players).toHaveLength(3);
        expect(players.map((p: { email: string }) => p.email)).toEqual([
          'ana@example.com',
          'bruno@example.com',
          'carlos@example.com',
        ]);

        // Verifica estrutura completa de Ana (posições ordenadas por unidade/posição)
        expect(players[0]).toEqual({
          id: anaPlayer.rows[0].id,
          userId: ana.json().user.id,
          name: 'Ana Quarterback',
          email: 'ana@example.com',
          rosterStatus: 'disponivel',
          note: null,
          expectedReturnAt: null,
          positions: [
            { unit: 'ofensiva', position: 'QB', approvalState: 'aprovada' },
            { unit: 'ofensiva', position: 'WR', approvalState: 'pendente' },
            { unit: 'special_teams', position: 'K', approvalState: 'aprovada' },
          ],
          units: ['ofensiva', 'special_teams'],
        });

        // Verifica estrutura completa de Bruno
        expect(players[1]).toEqual({
          id: brunoPlayer.rows[0].id,
          userId: bruno.json().user.id,
          name: 'Bruno Linebacker',
          email: 'bruno@example.com',
          rosterStatus: 'lesionado',
          note: 'Fisioterapia joelho',
          expectedReturnAt: brunoReturn,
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
        expect(asActiveStaff.json().players).toHaveLength(3);

        // Filtro por ?search= (nome, e-mail e posição, case-insensitive)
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

        const byPosition = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?search=lb',
        });
        expect(byPosition.statusCode).toBe(200);
        expect(byPosition.json().players.map((p: { email: string }) => p.email)).toEqual([
          'bruno@example.com',
        ]);

        // Filtro por ?unit=
        const byUnitSt = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unit=special_teams',
        });
        expect(byUnitSt.statusCode).toBe(200);
        expect(byUnitSt.json().players.map((p: { email: string }) => p.email)).toEqual([
          'ana@example.com',
        ]);

        const byUnitDef = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unit=defesa',
        });
        expect(byUnitDef.statusCode).toBe(200);
        expect(byUnitDef.json().players.map((p: { email: string }) => p.email)).toEqual([
          'bruno@example.com',
          'carlos@example.com',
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

        // Filtros combinados (?unit=defesa&status=lesionado&search=bruno)
        const combined = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unit=defesa&status=lesionado&search=bruno',
        });
        expect(combined.statusCode).toBe(200);
        expect(combined.json().players.map((p: { email: string }) => p.email)).toEqual([
          'bruno@example.com',
        ]);

        const combinedEmpty = await injectWithSession(localCtx, head, {
          method: 'GET',
          url: '/roster?unit=ofensiva&status=lesionado',
        });
        expect(combinedEmpty.statusCode).toBe(200);
        expect(combinedEmpty.json().players).toEqual([]);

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

      // Aprova QB e atribui K em special_teams (aprovada)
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

      // Atualiza para ['QB', 'LB']: mantém QB aprovada, remove WR, adiciona LB pendente, mantém K (special_teams)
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

      // Confirma persistência em nova leitura da sessão
      const session = await injectWithSession(ctx, playerRes, {
        method: 'GET',
        url: '/auth/session',
      });
      expect(session.statusCode).toBe(200);
      expect(session.json().user).toEqual(user);
    });
  });
});
