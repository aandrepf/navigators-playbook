import { describe, expect, it } from 'vitest';
import {
  createTestContext,
  injectWithSession,
  registerViaEmail,
} from './helpers.js';

describe('administração de staff (/staff)', () => {
  describe('GET /staff', () => {
    it('lista apenas staff ativo do time ativo, com head coach primeiro e ordenação determinística', async () => {
      const ctx = await createTestContext();
      try {
        const zoe = await registerViaEmail(ctx, {
          email: 'zoe@example.com',
          name: 'Zoe Silva',
          role: 'staff',
        });
        const ana = await registerViaEmail(ctx, {
          email: 'ana@example.com',
          name: '  ana Costa ',
          role: 'staff',
        });
        const blankName = await registerViaEmail(ctx, {
          email: 'bruno@example.com',
          name: '   ',
          role: 'staff',
        });
        const nullName = await registerViaEmail(ctx, {
          email: 'carla@example.com',
          role: 'staff',
        });
        const pendingStaff = await registerViaEmail(ctx, {
          email: 'pendente@example.com',
          name: 'Aguardando',
          role: 'staff',
        });
        const rejectedStaff = await registerViaEmail(ctx, {
          email: 'recusado@example.com',
          name: 'Recusado',
          role: 'staff',
        });
        await registerViaEmail(ctx, {
          email: 'jogador@example.com',
          name: 'Jogador Fora',
          role: 'jogador',
        });

        await ctx.db.query(
          `UPDATE "user" SET approval_state = 'ativo' WHERE id IN ($1, $2, $3, $4)`,
          [
            zoe.json().user.id,
            ana.json().user.id,
            blankName.json().user.id,
            nullName.json().user.id,
          ],
        );
        await ctx.db.query(
          `UPDATE "user" SET approval_state = 'recusado' WHERE id = $1`,
          [rejectedStaff.json().user.id],
        );

        const navsTeamId = (
          await ctx.db.query<{ id: string }>(
            `SELECT id FROM team WHERE code = 'NAVS-2026'`,
          )
        ).rows[0].id;
        await ctx.db.query(
          `INSERT INTO staff_role (team_id, user_id, role)
           VALUES ($1, $2, 'coordenador_ofensivo'),
                  ($1, $2, 'coordenador_special_teams')`,
          [navsTeamId, zoe.json().user.id],
        );

        // Staff ativo em outro time não deve aparecer
        const otherTeamId = (
          await ctx.db.query<{ id: string }>(
            `SELECT id FROM team WHERE code = 'DEVILS-2026'`,
          )
        ).rows[0].id;
        await ctx.db.query(
          `INSERT INTO "user" (team_id, email, name, role, approval_state)
           VALUES ($1, 'outro-time@example.com', 'Outro Time', 'staff', 'ativo')`,
          [otherTeamId],
        );

        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });

        const res = await injectWithSession(ctx, head, {
          method: 'GET',
          url: '/staff',
        });
        expect(res.statusCode).toBe(200);
        const { staff } = res.json();

        // head@example.com (HC) -> Admin Geral -> ana Costa -> bruno@example.com -> carla@example.com -> Zoe Silva
        expect(staff.map((m: { email: string }) => m.email)).toEqual([
          'head@example.com',
          'admin@example.com',
          'ana@example.com',
          'bruno@example.com',
          'carla@example.com',
          'zoe@example.com',
        ]);
        expect(
          staff.some(
            (m: { id: string }) =>
              m.id === pendingStaff.json().user.id ||
              m.id === rejectedStaff.json().user.id,
          ),
        ).toBe(false);

        expect(staff[0]).toMatchObject({
          email: 'head@example.com',
          name: 'Head Coach',
          isAdmin: false,
          subRoles: ['head_coach'],
        });
        expect(staff[0].createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

        expect(staff[1]).toMatchObject({
          email: 'admin@example.com',
          name: 'Admin Geral',
          isAdmin: true,
          subRoles: [],
        });

        expect(staff[5]).toMatchObject({
          email: 'zoe@example.com',
          isAdmin: false,
          subRoles: ['coordenador_ofensivo', 'coordenador_special_teams'],
        });
      } finally {
        await ctx.db.close();
      }
    });
  });

  describe('POST /staff/:userId/approve', () => {
    it('bloqueia autoaprovação inclusive para admin forçado pendente e libera acesso na mesma sessão ao aprovar', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const pending = await registerViaEmail(ctx, {
          email: 'novo-staff@example.com',
          name: 'Novo Staff',
          role: 'staff',
        });
        const pendingId = pending.json().user.id as string;

        // Antes da aprovação: sessão pendente bloqueada em /roster e /staff
        const beforeRoster = await injectWithSession(ctx, pending, {
          method: 'GET',
          url: '/roster',
        });
        expect(beforeRoster.statusCode).toBe(403);

        // Head coach aprova o cadastro pendente
        const approved = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${pendingId}/approve`,
        });
        expect(approved.statusCode).toBe(200);
        expect(approved.json().member).toMatchObject({
          id: pendingId,
          email: 'novo-staff@example.com',
          name: 'Novo Staff',
          isAdmin: false,
          subRoles: [],
        });

        // Sai da fila de pendentes e aparece em GET /staff
        const pendingList = await injectWithSession(ctx, head, {
          method: 'GET',
          url: '/staff/pending',
        });
        expect(
          pendingList.json().staff.some((s: { id: string }) => s.id === pendingId),
        ).toBe(false);

        const activeList = await injectWithSession(ctx, head, {
          method: 'GET',
          url: '/staff',
        });
        expect(
          activeList.json().staff.some((s: { id: string }) => s.id === pendingId),
        ).toBe(true);

        // Na MESMA sessão existente (sem novo login), já acessa /staff, GET /roster e PATCH /roster/:id/status
        const player = await registerViaEmail(ctx, {
          email: 'roster-player@example.com',
          name: 'Jogador Elenco',
          role: 'jogador',
        });
        const playerId = (
          await ctx.db.query<{ id: string }>(
            'SELECT id FROM player WHERE user_id = $1',
            [player.json().user.id],
          )
        ).rows[0].id;

        const staffListAfter = await injectWithSession(ctx, pending, {
          method: 'GET',
          url: '/staff',
        });
        expect(staffListAfter.statusCode).toBe(200);

        const rosterAfter = await injectWithSession(ctx, pending, {
          method: 'GET',
          url: '/roster',
        });
        expect(rosterAfter.statusCode).toBe(200);

        const patchAfter = await injectWithSession(ctx, pending, {
          method: 'PATCH',
          url: `/roster/${playerId}/status`,
          payload: { rosterStatus: 'reformado', note: 'Aprovado na mesma sessão' },
        });
        expect(patchAfter.statusCode).toBe(200);

        // Autoaprovação bloqueada (403), inclusive para is_admin = true forçado em estado pendente no banco
        const admin = await registerViaEmail(ctx, {
          email: 'admin@example.com',
          role: 'staff',
        });
        const adminId = admin.json().user.id as string;
        await ctx.db.query(
          `UPDATE "user" SET approval_state = 'pendente' WHERE id = $1`,
          [adminId],
        );

        const selfApproveAdmin = await injectWithSession(ctx, admin, {
          method: 'POST',
          url: `/staff/${adminId}/approve`,
        });
        expect(selfApproveAdmin.statusCode).toBe(403);
        expect(selfApproveAdmin.json()).toEqual({
          error: 'você não pode aprovar o próprio cadastro',
        });

        // Verifica que continua pendente no banco
        const adminRow = await ctx.db.query<{ approval_state: string }>(
          'SELECT approval_state FROM "user" WHERE id = $1',
          [adminId],
        );
        expect(adminRow.rows[0].approval_state).toBe('pendente');
      } finally {
        await ctx.db.close();
      }
    });

    it('rejeita UUID inválido (400), usuário inexistente/outro time (404) e não-pendente (409)', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const player = await registerViaEmail(ctx, {
          email: 'player-approve@example.com',
          role: 'jogador',
        });
        const activeStaff = await registerViaEmail(ctx, {
          email: 'ativo-approve@example.com',
          role: 'staff',
        });
        await ctx.db.query(
          `UPDATE "user" SET approval_state = 'ativo' WHERE id = $1`,
          [activeStaff.json().user.id],
        );
        const rejectedStaff = await registerViaEmail(ctx, {
          email: 'recusado-approve@example.com',
          role: 'staff',
        });
        await ctx.db.query(
          `UPDATE "user" SET approval_state = 'recusado' WHERE id = $1`,
          [rejectedStaff.json().user.id],
        );

        const otherTeamId = (
          await ctx.db.query<{ id: string }>(
            `SELECT id FROM team WHERE code = 'DEVILS-2026'`,
          )
        ).rows[0].id;
        const otherTeamUser = (
          await ctx.db.query<{ id: string }>(
            `INSERT INTO "user" (team_id, email, role, approval_state)
             VALUES ($1, 'rival-pending@example.com', 'staff', 'pendente')
             RETURNING id`,
            [otherTeamId],
          )
        ).rows[0].id;

        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: '/staff/not-a-uuid/approve',
            })
          ).statusCode,
        ).toBe(400);

        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: '/staff/00000000-0000-0000-0000-000000000000/approve',
            })
          ).statusCode,
        ).toBe(404);

        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: `/staff/${otherTeamUser}/approve`,
            })
          ).statusCode,
        ).toBe(404);

        for (const id of [
          player.json().user.id,
          activeStaff.json().user.id,
          rejectedStaff.json().user.id,
        ]) {
          expect(
            (
              await injectWithSession(ctx, head, {
                method: 'POST',
                url: `/staff/${id}/approve`,
              })
            ).statusCode,
          ).toBe(409);
        }
      } finally {
        await ctx.db.close();
      }
    });
  });

  describe('POST /staff/:userId/reject', () => {
    it('recusa cadastro pendente, bloqueia acesso de staff e persiste estado recusado em novo login', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const pending = await registerViaEmail(ctx, {
          email: 'recusar@example.com',
          name: 'Para Recusar',
          role: 'staff',
        });
        const pendingId = pending.json().user.id as string;

        const rejected = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${pendingId}/reject`,
        });
        expect(rejected.statusCode).toBe(200);
        expect(rejected.json().user).toMatchObject({
          id: pendingId,
          email: 'recusar@example.com',
          role: 'staff',
          approvalState: 'recusado',
          subRoles: [],
        });

        // Bloqueia acesso de staff na mesma sessão
        for (const url of ['/roster', '/staff', '/staff/pending']) {
          const res = await injectWithSession(ctx, pending, {
            method: 'GET',
            url,
          });
          expect(res.statusCode).toBe(403);
        }

        // Sai da fila de pendentes e não entra em GET /staff
        const pendingList = await injectWithSession(ctx, head, {
          method: 'GET',
          url: '/staff/pending',
        });
        expect(
          pendingList.json().staff.some((s: { id: string }) => s.id === pendingId),
        ).toBe(false);

        // Envelhece o OTP anterior para contornar o intervalo de reenvio e faz novo login
        await ctx.db.query(
          `UPDATE email_code SET created_at = now() - interval '5 minutes' WHERE email = $1`,
          ['recusar@example.com'],
        );

        const relogin = await registerViaEmail(ctx, {
          email: 'recusar@example.com',
          role: 'staff',
        });
        expect(relogin.statusCode).toBe(200);
        expect(relogin.json().user).toMatchObject({
          id: pendingId,
          role: 'staff',
          approvalState: 'recusado',
        });

        const reloginRoster = await injectWithSession(ctx, relogin, {
          method: 'GET',
          url: '/roster',
        });
        expect(reloginRoster.statusCode).toBe(403);
      } finally {
        await ctx.db.close();
      }
    });

    it('bloqueia autorecusa (403), recusa de admin (403), UUID inválido (400), 404 e 409', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const admin = await registerViaEmail(ctx, {
          email: 'admin@example.com',
          role: 'staff',
        });
        const adminId = admin.json().user.id as string;

        // Autorecusa do head coach
        const selfReject = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${head.json().user.id}/reject`,
        });
        expect(selfReject.statusCode).toBe(403);
        expect(selfReject.json()).toEqual({
          error: 'você não pode recusar o próprio cadastro',
        });

        // Recusa de admin (mesmo se forçado como pendente) -> 403
        await ctx.db.query(
          `UPDATE "user" SET approval_state = 'pendente' WHERE id = $1`,
          [adminId],
        );
        const rejectAdmin = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${adminId}/reject`,
        });
        expect(rejectAdmin.statusCode).toBe(403);

        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: '/staff/invalido/reject',
            })
          ).statusCode,
        ).toBe(400);

        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: '/staff/00000000-0000-0000-0000-000000000000/reject',
            })
          ).statusCode,
        ).toBe(404);

        const player = await registerViaEmail(ctx, {
          email: 'player-reject@example.com',
          role: 'jogador',
        });
        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: `/staff/${player.json().user.id}/reject`,
            })
          ).statusCode,
        ).toBe(409);
      } finally {
        await ctx.db.close();
      }
    });
  });

  describe('PUT /staff/:userId/subroles', () => {
    it('garante exclusividade de OC/DC por time e por pessoa, remoção, reatribuição e acúmulo livre de special teams', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const staff1 = await registerViaEmail(ctx, {
          email: 's1@example.com',
          name: 'Staff Um',
          role: 'staff',
        });
        const staff2 = await registerViaEmail(ctx, {
          email: 's2@example.com',
          name: 'Staff Dois',
          role: 'staff',
        });
        const s1Id = staff1.json().user.id as string;
        const s2Id = staff2.json().user.id as string;

        await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${s1Id}/approve`,
        });
        await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${s2Id}/approve`,
        });

        // Atribui OC + ST ao staff1
        const assignS1 = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s1Id}/subroles`,
          payload: {
            subRoles: ['coordenador_special_teams', 'coordenador_ofensivo'],
          },
        });
        expect(assignS1.statusCode).toBe(200);
        expect(assignS1.json().member.subRoles).toEqual([
          'coordenador_ofensivo',
          'coordenador_special_teams',
        ]);

        // Acúmulo de múltiplos subpapéis exclusivos na mesma pessoa -> 400
        const multiExclusive = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s2Id}/subroles`,
          payload: {
            subRoles: ['coordenador_ofensivo', 'coordenador_defensivo'],
          },
        });
        expect(multiExclusive.statusCode).toBe(400);
        expect(multiExclusive.json()).toEqual({
          error: 'um membro do staff não pode acumular múltiplos subpapéis exclusivos',
        });

        // Exclusividade por time: staff2 não pode ser OC enquanto staff1 é OC -> 409
        const conflictOc = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s2Id}/subroles`,
          payload: { subRoles: ['coordenador_ofensivo'] },
        });
        expect(conflictOc.statusCode).toBe(409);

        // Mas staff2 pode ser DC + ST ao mesmo tempo que staff1 tem ST e HC também acumula ST
        const assignS2 = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s2Id}/subroles`,
          payload: {
            subRoles: ['coordenador_defensivo', 'coordenador_special_teams'],
          },
        });
        expect(assignS2.statusCode).toBe(200);
        expect(assignS2.json().member.subRoles).toEqual([
          'coordenador_defensivo',
          'coordenador_special_teams',
        ]);

        const headWithSt = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${head.json().user.id}/subroles`,
          payload: {
            subRoles: ['head_coach', 'coordenador_special_teams'],
          },
        });
        expect(headWithSt.statusCode).toBe(200);
        expect(headWithSt.json().member.subRoles).toEqual([
          'head_coach',
          'coordenador_special_teams',
        ]);

        // Conflito de DC ocupado por staff2 -> 409
        const conflictDc = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s1Id}/subroles`,
          payload: { subRoles: ['coordenador_defensivo'] },
        });
        expect(conflictDc.statusCode).toBe(409);

        // Remove subpapéis de staff1 (liberando OC) e reatribui OC ao staff2
        const clearS1 = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s1Id}/subroles`,
          payload: { subRoles: [] },
        });
        expect(clearS1.statusCode).toBe(200);
        expect(clearS1.json().member.subRoles).toEqual([]);

        const reassignOc = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s2Id}/subroles`,
          payload: { subRoles: ['coordenador_ofensivo'] },
        });
        expect(reassignOc.statusCode).toBe(200);
        expect(reassignOc.json().member.subRoles).toEqual([
          'coordenador_ofensivo',
        ]);

        // Membro só com ST (sem subpapel exclusivo) -> 200
        const onlySt = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s1Id}/subroles`,
          payload: { subRoles: ['coordenador_special_teams'] },
        });
        expect(onlySt.statusCode).toBe(200);
        expect(onlySt.json().member.subRoles).toEqual([
          'coordenador_special_teams',
        ]);
      } finally {
        await ctx.db.close();
      }
    });

    it('protege head_coach único e valida payload/estado do alvo (400/404/409)', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const headId = head.json().user.id as string;

        const staff1 = await registerViaEmail(ctx, {
          email: 'hc-check@example.com',
          role: 'staff',
        });
        const s1Id = staff1.json().user.id as string;
        await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${s1Id}/approve`,
        });

        // Remover único head coach -> 409
        const removeHc = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${headId}/subroles`,
          payload: { subRoles: ['coordenador_ofensivo'] },
        });
        expect(removeHc.statusCode).toBe(409);
        expect(removeHc.json()).toEqual({
          error:
            'o time precisa manter um head coach ativo; use a transferência de head coach',
        });

        // Adicionar head_coach a outro membro quando já existe HC -> 409
        const addSecondHc = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${s1Id}/subroles`,
          payload: { subRoles: ['head_coach'] },
        });
        expect(addSecondHc.statusCode).toBe(409);
        expect(addSecondHc.json()).toEqual({
          error:
            'já existe um head coach ativo neste time; use a transferência de head coach',
        });

        // Erros 400 de entrada
        const invalidCases = [
          { url: '/staff/bad-uuid/subroles', payload: { subRoles: [] } },
          { url: `/staff/${s1Id}/subroles`, payload: {} },
          {
            url: `/staff/${s1Id}/subroles`,
            payload: { subRoles: [], extra: true },
          },
          {
            url: `/staff/${s1Id}/subroles`,
            payload: { subRoles: 'coordenador_ofensivo' },
          },
          {
            url: `/staff/${s1Id}/subroles`,
            payload: { subRoles: ['invalido'] },
          },
          {
            url: `/staff/${s1Id}/subroles`,
            payload: {
              subRoles: [
                'coordenador_special_teams',
                'coordenador_special_teams',
              ],
            },
          },
        ];
        for (const testCase of invalidCases) {
          const res = await injectWithSession(ctx, head, {
            method: 'PUT',
            url: testCase.url,
            payload: testCase.payload,
          });
          expect(res.statusCode).toBe(400);
        }

        // 404 para inexistente
        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'PUT',
              url: '/staff/00000000-0000-0000-0000-000000000000/subroles',
              payload: { subRoles: [] },
            })
          ).statusCode,
        ).toBe(404);

        // 409 para jogador ou staff pendente
        const player = await registerViaEmail(ctx, {
          email: 'jogador-sub@example.com',
          role: 'jogador',
        });
        const pending = await registerViaEmail(ctx, {
          email: 'pendente-sub@example.com',
          role: 'staff',
        });
        for (const id of [player.json().user.id, pending.json().user.id]) {
          expect(
            (
              await injectWithSession(ctx, head, {
                method: 'PUT',
                url: `/staff/${id}/subroles`,
                payload: { subRoles: ['coordenador_special_teams'] },
              })
            ).statusCode,
          ).toBe(409);
        }
      } finally {
        await ctx.db.close();
      }
    });
  });

  describe('POST /staff/:userId/transfer-head-coach', () => {
    it('transfere atomicamente preservando ST, liberando subpapel exclusivo do novo titular e permitindo revogar o antigo HC', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const headId = head.json().user.id as string;

        const oc = await registerViaEmail(ctx, {
          email: 'novo-hc@example.com',
          name: 'Novo HC',
          role: 'staff',
        });
        const ocId = oc.json().user.id as string;

        const terceiro = await registerViaEmail(ctx, {
          email: 'terceiro@example.com',
          name: 'Terceiro Staff',
          role: 'staff',
        });
        const terceiroId = terceiro.json().user.id as string;

        await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${ocId}/approve`,
        });
        await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${terceiroId}/approve`,
        });

        // Antigo HC acumula ST; novo HC tem OC + ST
        await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${headId}/subroles`,
          payload: { subRoles: ['head_coach', 'coordenador_special_teams'] },
        });
        await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${ocId}/subroles`,
          payload: {
            subRoles: ['coordenador_ofensivo', 'coordenador_special_teams'],
          },
        });

        // Transfere HC para ocId
        const transfer = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${ocId}/transfer-head-coach`,
        });
        expect(transfer.statusCode).toBe(200);
        expect(transfer.json()).toMatchObject({
          headCoach: {
            id: ocId,
            email: 'novo-hc@example.com',
            subRoles: ['head_coach', 'coordenador_special_teams'],
          },
          previousHeadCoach: {
            id: headId,
            email: 'head@example.com',
            subRoles: ['coordenador_special_teams'],
          },
        });

        // Permissões refletem imediatamente nas sessões existentes
        const oldHcPending = await injectWithSession(ctx, head, {
          method: 'GET',
          url: '/staff/pending',
        });
        expect(oldHcPending.statusCode).toBe(403);

        const oldHcStaffList = await injectWithSession(ctx, head, {
          method: 'GET',
          url: '/staff',
        });
        expect(oldHcStaffList.statusCode).toBe(200);

        const newHcPending = await injectWithSession(ctx, oc, {
          method: 'GET',
          url: '/staff/pending',
        });
        expect(newHcPending.statusCode).toBe(200);

        // Antigo cargo de OC do novo HC foi liberado e pode ser atribuído a terceiro
        const assignFreedOc = await injectWithSession(ctx, oc, {
          method: 'PUT',
          url: `/staff/${terceiroId}/subroles`,
          payload: { subRoles: ['coordenador_ofensivo'] },
        });
        expect(assignFreedOc.statusCode).toBe(200);

        // Novo HC pode revogar o antigo HC
        const revokeOldHc = await injectWithSession(ctx, oc, {
          method: 'POST',
          url: `/staff/${headId}/revoke`,
        });
        expect(revokeOldHc.statusCode).toBe(200);
        expect(revokeOldHc.json().user).toMatchObject({
          id: headId,
          role: 'jogador',
          approvalState: 'ativo',
          subRoles: [],
          rosterStatus: 'disponivel',
        });
      } finally {
        await ctx.db.close();
      }
    });

    it('permite admin nomear head coach quando não há nenhum (previousHeadCoach: null) e rejeita casos inválidos', async () => {
      const ctx = await createTestContext();
      try {
        const admin = await registerViaEmail(ctx, {
          email: 'admin@example.com',
          role: 'staff',
        });
        // Remove o head coach semeado para simular time sem HC
        await ctx.db.query(`DELETE FROM staff_role WHERE role = 'head_coach'`);

        const staff = await registerViaEmail(ctx, {
          email: 'sem-hc@example.com',
          name: 'Novo Líder',
          role: 'staff',
        });
        const staffId = staff.json().user.id as string;
        await injectWithSession(ctx, admin, {
          method: 'POST',
          url: `/staff/${staffId}/approve`,
        });

        const appointed = await injectWithSession(ctx, admin, {
          method: 'POST',
          url: `/staff/${staffId}/transfer-head-coach`,
        });
        expect(appointed.statusCode).toBe(200);
        expect(appointed.json()).toMatchObject({
          headCoach: {
            id: staffId,
            subRoles: ['head_coach'],
          },
          previousHeadCoach: null,
        });

        // Transferir para quem já é head coach -> 409
        const alreadyHc = await injectWithSession(ctx, admin, {
          method: 'POST',
          url: `/staff/${staffId}/transfer-head-coach`,
        });
        expect(alreadyHc.statusCode).toBe(409);
        expect(alreadyHc.json()).toEqual({
          error: 'este membro já é o head coach do time',
        });

        // Alvo não ativo (jogador/pendente) -> 409; UUID inválido -> 400; inexistente -> 404
        const pending = await registerViaEmail(ctx, {
          email: 'pendente-hc@example.com',
          role: 'staff',
        });
        const player = await registerViaEmail(ctx, {
          email: 'jogador-hc@example.com',
          role: 'jogador',
        });
        expect(
          (
            await injectWithSession(ctx, admin, {
              method: 'POST',
              url: `/staff/${pending.json().user.id}/transfer-head-coach`,
            })
          ).statusCode,
        ).toBe(409);
        expect(
          (
            await injectWithSession(ctx, admin, {
              method: 'POST',
              url: `/staff/${player.json().user.id}/transfer-head-coach`,
            })
          ).statusCode,
        ).toBe(409);
        expect(
          (
            await injectWithSession(ctx, admin, {
              method: 'POST',
              url: '/staff/nao-uuid/transfer-head-coach',
            })
          ).statusCode,
        ).toBe(400);
        expect(
          (
            await injectWithSession(ctx, admin, {
              method: 'POST',
              url: '/staff/00000000-0000-0000-0000-000000000000/transfer-head-coach',
            })
          ).statusCode,
        ).toBe(404);
      } finally {
        await ctx.db.close();
      }
    });
  });

  describe('POST /staff/:userId/revoke', () => {
    it('devolve staff a jogador ativo preservando conta/sessão/vínculos, criando player no elenco e liberando subpapel', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const target = await registerViaEmail(ctx, {
          email: 'revogado@example.com',
          name: 'Ex Coordenador',
          phone: '+351912345678',
          role: 'staff',
        });
        const targetId = target.json().user.id as string;

        await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${targetId}/approve`,
        });
        await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${targetId}/subroles`,
          payload: {
            subRoles: ['coordenador_defensivo', 'coordenador_special_teams'],
          },
        });

        // Simula google_id e passkey vinculados que devem ser preservados
        const teamId = (
          await ctx.db.query<{ id: string }>(
            `SELECT id FROM team WHERE code = 'NAVS-2026'`,
          )
        ).rows[0].id;
        await ctx.db.query(
          `UPDATE "user" SET google_id = 'google-keep-1' WHERE id = $1`,
          [targetId],
        );
        await ctx.db.query(
          `INSERT INTO passkey_credential (id, team_id, user_id, public_key, counter)
           VALUES ('pk-keep-1', $1, $2, 'pub-key', 3)`,
          [teamId, targetId],
        );

        const revoked = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${targetId}/revoke`,
        });
        expect(revoked.statusCode).toBe(200);
        expect(revoked.json().user).toMatchObject({
          id: targetId,
          email: 'revogado@example.com',
          name: 'Ex Coordenador',
          phone: '+351912345678',
          role: 'jogador',
          approvalState: 'ativo',
          subRoles: [],
          rosterStatus: 'disponivel',
        });

        // Conta, google_id e passkey preservados
        const userRow = await ctx.db.query<{
          email: string;
          phone: string | null;
          google_id: string | null;
        }>('SELECT email, phone, google_id FROM "user" WHERE id = $1', [
          targetId,
        ]);
        expect(userRow.rows[0]).toEqual({
          email: 'revogado@example.com',
          phone: '+351912345678',
          google_id: 'google-keep-1',
        });
        const passkeyRow = await ctx.db.query(
          'SELECT id FROM passkey_credential WHERE user_id = $1',
          [targetId],
        );
        expect(passkeyRow.rows).toHaveLength(1);

        // Aparece no elenco como disponivel
        const roster = await injectWithSession(ctx, head, {
          method: 'GET',
          url: '/roster?search=revogado@example.com',
        });
        expect(roster.statusCode).toBe(200);
        expect(roster.json().players).toHaveLength(1);
        expect(roster.json().players[0]).toMatchObject({
          userId: targetId,
          email: 'revogado@example.com',
          rosterStatus: 'disponivel',
        });

        // Na mesma sessão existente: perde /roster e /staff (403) e ganha PUT /me/positions (200)
        expect(
          (
            await injectWithSession(ctx, target, {
              method: 'GET',
              url: '/roster',
            })
          ).statusCode,
        ).toBe(403);
        expect(
          (
            await injectWithSession(ctx, target, {
              method: 'GET',
              url: '/staff',
            })
          ).statusCode,
        ).toBe(403);

        const updatePositions = await injectWithSession(ctx, target, {
          method: 'PUT',
          url: '/me/positions',
          payload: { positions: ['LB'] },
        });
        expect(updatePositions.statusCode).toBe(200);
        expect(updatePositions.json().user.positions).toEqual([
          { unit: 'defesa', position: 'LB', approvalState: 'pendente' },
        ]);

        // Antigo subpapel exclusivo foi liberado
        const other = await registerViaEmail(ctx, {
          email: 'novo-dc@example.com',
          role: 'staff',
        });
        await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${other.json().user.id}/approve`,
        });
        const reuseDc = await injectWithSession(ctx, head, {
          method: 'PUT',
          url: `/staff/${other.json().user.id}/subroles`,
          payload: { subRoles: ['coordenador_defensivo'] },
        });
        expect(reuseDc.statusCode).toBe(200);
      } finally {
        await ctx.db.close();
      }
    });

    it('bloqueia auto-revogação (403), revogação de admin (403), único HC (409), 400 e 404', async () => {
      const ctx = await createTestContext();
      try {
        const head = await registerViaEmail(ctx, {
          email: 'head@example.com',
          role: 'staff',
        });
        const admin = await registerViaEmail(ctx, {
          email: 'admin@example.com',
          role: 'staff',
        });

        // Auto-revogação -> 403
        const selfRevoke = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${head.json().user.id}/revoke`,
        });
        expect(selfRevoke.statusCode).toBe(403);
        expect(selfRevoke.json()).toEqual({
          error: 'você não pode revogar o próprio papel de staff',
        });

        // Revogar admin -> 403
        const revokeAdmin = await injectWithSession(ctx, head, {
          method: 'POST',
          url: `/staff/${admin.json().user.id}/revoke`,
        });
        expect(revokeAdmin.statusCode).toBe(403);
        expect(revokeAdmin.json()).toEqual({
          error: 'não é possível revogar o papel de staff de um administrador geral',
        });

        // Admin tentando revogar o único head coach ativo -> 409
        const revokeUniqueHc = await injectWithSession(ctx, admin, {
          method: 'POST',
          url: `/staff/${head.json().user.id}/revoke`,
        });
        expect(revokeUniqueHc.statusCode).toBe(409);
        expect(revokeUniqueHc.json()).toEqual({
          error:
            'não é possível revogar o único head coach do time; transfira o cargo antes',
        });

        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: '/staff/bad-id/revoke',
            })
          ).statusCode,
        ).toBe(400);

        expect(
          (
            await injectWithSession(ctx, head, {
              method: 'POST',
              url: '/staff/00000000-0000-0000-0000-000000000000/revoke',
            })
          ).statusCode,
        ).toBe(404);
      } finally {
        await ctx.db.close();
      }
    });
  });
});
