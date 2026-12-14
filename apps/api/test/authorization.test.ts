import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTestContext,
  injectWithSession,
  registerViaEmail,
  type TestContext,
} from './helpers.js';

describe('autorização por papel', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.db.close();
  });

  it('staff pendente lê o próprio estado e nada mais', async () => {
    const pending = await registerViaEmail(ctx, {
      email: 'coord@example.com',
      name: 'Coordenador',
      role: 'staff',
    });
    expect(pending.statusCode).toBe(200);
    expect(pending.json().user).toMatchObject({
      role: 'staff',
      approvalState: 'pendente',
      subRoles: [],
    });

    // lê o próprio estado
    const own = await injectWithSession(ctx, pending, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(own.statusCode).toBe(200);
    expect(own.json().user.approvalState).toBe('pendente');

    // mas não acessa recurso restrito a head coach
    const restricted = await injectWithSession(ctx, pending, {
      method: 'GET',
      url: '/staff/pending',
    });
    expect(restricted.statusCode).toBe(403);
  });

  it('jogador não acessa a fila de aprovação de staff', async () => {
    const player = await registerViaEmail(ctx, {
      email: 'jogador@example.com',
      role: 'jogador',
    });
    expect(player.statusCode).toBe(200);

    const res = await injectWithSession(ctx, player, {
      method: 'GET',
      url: '/staff/pending',
    });
    expect(res.statusCode).toBe(403);
  });

  it('head coach (semeado) vê os cadastros pendentes', async () => {
    await registerViaEmail(ctx, {
      email: 'coord2@example.com',
      name: 'Coordenador Dois',
      role: 'staff',
    });

    // o head coach semeado entra pelo mesmo fluxo de código
    const head = await registerViaEmail(ctx, {
      email: 'head@example.com',
      role: 'staff',
    });
    expect(head.statusCode).toBe(200);
    expect(head.json().user).toMatchObject({
      role: 'staff',
      approvalState: 'ativo',
      subRoles: ['head_coach'],
      isAdmin: false,
    });

    const res = await injectWithSession(ctx, head, {
      method: 'GET',
      url: '/staff/pending',
    });
    expect(res.statusCode).toBe(200);

    const { staff } = res.json();
    expect(staff.map((s: { email: string }) => s.email)).toContain(
      'coord2@example.com',
    );
    expect(staff.find((s: { email: string }) => s.email === 'coord2@example.com')).toMatchObject({
      email: 'coord2@example.com',
      name: 'Coordenador Dois',
    });
  });

  it('admin geral (semeado) administra a fila de staff pendentes', async () => {
    await registerViaEmail(ctx, {
      email: 'staff-admin@example.com',
      name: 'Staff Para Admin',
      role: 'staff',
    });

    const admin = await registerViaEmail(ctx, {
      email: 'admin@example.com',
      role: 'staff',
    });
    expect(admin.statusCode).toBe(200);
    expect(admin.json().user).toMatchObject({
      role: 'staff',
      approvalState: 'ativo',
      isAdmin: true,
    });

    const res = await injectWithSession(ctx, admin, {
      method: 'GET',
      url: '/staff/pending',
    });
    expect(res.statusCode).toBe(200);

    const { staff } = res.json();
    expect(staff.map((s: { email: string }) => s.email)).toContain(
      'staff-admin@example.com',
    );
  });

  it('staff ativo sem subpapel não administra a fila de pendentes', async () => {
    const staff = await registerViaEmail(ctx, {
      email: 'staff-ativo@example.com',
      name: 'Staff Ativo',
      role: 'staff',
    });
    expect(staff.statusCode).toBe(200);

    // promove manualmente a staff ativo (a aprovação formal é a próxima fatia)
    await ctx.db.query(`UPDATE "user" SET approval_state = 'ativo' WHERE id = $1`, [
      staff.json().user.id,
    ]);

    const res = await injectWithSession(ctx, staff, {
      method: 'GET',
      url: '/staff/pending',
    });
    expect(res.statusCode).toBe(403);
  });

  it('deriva unidades apenas de posições aprovadas na sessão', async () => {
    const res = await registerViaEmail(ctx, {
      email: 'jogador-unidades@example.com',
      role: 'jogador',
      positions: ['QB', 'LB'],
    });
    expect(res.statusCode).toBe(200);
    const { user } = res.json();
    expect(user.units).toEqual([]);

    // aprova a posição de ofensiva (fixture direta no banco; a revisão de
    // posições pelo staff é a próxima fatia)
    const player = await ctx.db.query<{ id: string }>(
      'SELECT id FROM player WHERE user_id = $1',
      [user.id],
    );
    await ctx.db.query(
      `UPDATE player_position SET approval_state = 'aprovada'
       WHERE player_id = $1 AND position = 'QB'`,
      [player.rows[0].id],
    );

    const session = await injectWithSession(ctx, res, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(session.statusCode).toBe(200);
    expect(session.json().user.units).toEqual(['ofensiva']);
    expect(session.json().user.positions).toEqual([
      { unit: 'ofensiva', position: 'QB', approvalState: 'aprovada' },
      { unit: 'defesa', position: 'LB', approvalState: 'pendente' },
    ]);
  });

  describe('matriz de autorização — rotas de administração de staff', () => {
    it('aplica 401/403/200 nas 7 rotas para anônimo, jogador, staff pendente, recusado, ativo sem subpapel e coordenadores', async () => {
      const localCtx = await createTestContext();
      try {
        const player = await registerViaEmail(localCtx, {
          email: 'mat-jogador@example.com',
          name: 'Jogador',
          role: 'jogador',
        });
        const pendingSelf = await registerViaEmail(localCtx, {
          email: 'mat-pendente@example.com',
          name: 'Pendente',
          role: 'staff',
        });
        const pendingTarget = await registerViaEmail(localCtx, {
          email: 'mat-alvo-pendente@example.com',
          name: 'Alvo Pendente',
          role: 'staff',
        });
        const rejected = await registerViaEmail(localCtx, {
          email: 'mat-recusado@example.com',
          name: 'Recusado',
          role: 'staff',
        });
        const activeNoSubrole = await registerViaEmail(localCtx, {
          email: 'mat-ativo@example.com',
          name: 'Ativo Sem Subpapel',
          role: 'staff',
        });
        const coordOfensivo = await registerViaEmail(localCtx, {
          email: 'mat-oc@example.com',
          name: 'OC',
          role: 'staff',
        });
        const coordDefensivo = await registerViaEmail(localCtx, {
          email: 'mat-dc@example.com',
          name: 'DC',
          role: 'staff',
        });
        const coordSt = await registerViaEmail(localCtx, {
          email: 'mat-st@example.com',
          name: 'ST',
          role: 'staff',
        });
        const activeTarget = await registerViaEmail(localCtx, {
          email: 'mat-alvo-ativo@example.com',
          name: 'Alvo Ativo',
          role: 'staff',
        });

        const teamId = (
          await localCtx.db.query<{ id: string }>(
            `SELECT id FROM team WHERE code = 'NAVS-2026'`,
          )
        ).rows[0].id;

        await localCtx.db.query(
          `UPDATE "user" SET approval_state = 'recusado' WHERE id = $1`,
          [rejected.json().user.id],
        );
        for (const res of [
          activeNoSubrole,
          coordOfensivo,
          coordDefensivo,
          coordSt,
          activeTarget,
        ]) {
          await localCtx.db.query(
            `UPDATE "user" SET approval_state = 'ativo' WHERE id = $1`,
            [res.json().user.id],
          );
        }
        await localCtx.db.query(
          `INSERT INTO staff_role (team_id, user_id, role)
           VALUES ($1, $2, 'coordenador_ofensivo'),
                  ($1, $3, 'coordenador_defensivo'),
                  ($1, $4, 'coordenador_special_teams')`,
          [
            teamId,
            coordOfensivo.json().user.id,
            coordDefensivo.json().user.id,
            coordSt.json().user.id,
          ],
        );

        const pendingId = pendingTarget.json().user.id as string;
        const activeId = activeTarget.json().user.id as string;

        const requestsForTarget = (targetPending: string, targetActive: string) => [
          { method: 'GET' as const, url: '/staff/pending' },
          { method: 'GET' as const, url: '/staff' },
          { method: 'POST' as const, url: `/staff/${targetPending}/approve` },
          { method: 'POST' as const, url: `/staff/${targetPending}/reject` },
          {
            method: 'PUT' as const,
            url: `/staff/${targetActive}/subroles`,
            payload: { subRoles: [] },
          },
          {
            method: 'POST' as const,
            url: `/staff/${targetActive}/transfer-head-coach`,
          },
          { method: 'POST' as const, url: `/staff/${targetActive}/revoke` },
        ];

        // Anônimo -> 401 em todas
        for (const req of requestsForTarget(pendingId, activeId)) {
          const res = await localCtx.app.inject(req);
          expect(res.statusCode).toBe(401);
        }

        // Jogador, staff pendente (inclusive autoaprovação/autorecusa) e recusado -> 403 em todas
        const blockedActors = [
          {
            session: player,
            pendingTarget: pendingId,
            activeTarget: activeId,
          },
          {
            session: pendingSelf,
            pendingTarget: pendingId,
            activeTarget: activeId,
          },
          {
            session: pendingSelf,
            pendingTarget: pendingSelf.json().user.id as string,
            activeTarget: activeId,
          },
          {
            session: rejected,
            pendingTarget: pendingId,
            activeTarget: activeId,
          },
        ];
        for (const actor of blockedActors) {
          for (const req of requestsForTarget(
            actor.pendingTarget,
            actor.activeTarget,
          )) {
            const res = await injectWithSession(localCtx, actor.session, req);
            expect(res.statusCode).toBe(403);
          }
        }

        // Staff ativo sem subpapel e coordenadores (OC, DC, ST) -> 200 só em GET /staff, 403 nas demais 6
        for (const actor of [
          activeNoSubrole,
          coordOfensivo,
          coordDefensivo,
          coordSt,
        ]) {
          for (const req of requestsForTarget(pendingId, activeId)) {
            const res = await injectWithSession(localCtx, actor, req);
            if (req.method === 'GET' && req.url === '/staff') {
              expect(res.statusCode).toBe(200);
            } else {
              expect(res.statusCode).toBe(403);
            }
          }
        }
      } finally {
        await localCtx.db.close();
      }
    });

    it('permite todas as 7 rotas para head coach e admin geral', async () => {
      for (const actorEmail of ['head@example.com', 'admin@example.com']) {
        const localCtx = await createTestContext();
        try {
          const actor = await registerViaEmail(localCtx, {
            email: actorEmail,
            role: 'staff',
          });
          const pendingToApprove = await registerViaEmail(localCtx, {
            email: 'p1@example.com',
            name: 'Pendente 1',
            role: 'staff',
          });
          const pendingToReject = await registerViaEmail(localCtx, {
            email: 'p2@example.com',
            name: 'Pendente 2',
            role: 'staff',
          });
          const activeForSubrolesAndRevoke = await registerViaEmail(localCtx, {
            email: 'a1@example.com',
            name: 'Ativo 1',
            role: 'staff',
          });
          const activeForTransfer = await registerViaEmail(localCtx, {
            email: 'a2@example.com',
            name: 'Ativo 2',
            role: 'staff',
          });

          await localCtx.db.query(
            `UPDATE "user" SET approval_state = 'ativo' WHERE id IN ($1, $2)`,
            [
              activeForSubrolesAndRevoke.json().user.id,
              activeForTransfer.json().user.id,
            ],
          );

          const pendingRes = await injectWithSession(localCtx, actor, {
            method: 'GET',
            url: '/staff/pending',
          });
          expect(pendingRes.statusCode).toBe(200);

          const listRes = await injectWithSession(localCtx, actor, {
            method: 'GET',
            url: '/staff',
          });
          expect(listRes.statusCode).toBe(200);

          const approveRes = await injectWithSession(localCtx, actor, {
            method: 'POST',
            url: `/staff/${pendingToApprove.json().user.id}/approve`,
          });
          expect(approveRes.statusCode).toBe(200);

          const rejectRes = await injectWithSession(localCtx, actor, {
            method: 'POST',
            url: `/staff/${pendingToReject.json().user.id}/reject`,
          });
          expect(rejectRes.statusCode).toBe(200);

          const subrolesRes = await injectWithSession(localCtx, actor, {
            method: 'PUT',
            url: `/staff/${activeForSubrolesAndRevoke.json().user.id}/subroles`,
            payload: { subRoles: ['coordenador_ofensivo'] },
          });
          expect(subrolesRes.statusCode).toBe(200);

          const revokeRes = await injectWithSession(localCtx, actor, {
            method: 'POST',
            url: `/staff/${activeForSubrolesAndRevoke.json().user.id}/revoke`,
          });
          expect(revokeRes.statusCode).toBe(200);

          const transferRes = await injectWithSession(localCtx, actor, {
            method: 'POST',
            url: `/staff/${activeForTransfer.json().user.id}/transfer-head-coach`,
          });
          expect(transferRes.statusCode).toBe(200);
        } finally {
          await localCtx.db.close();
        }
      }
    });
  });
});
