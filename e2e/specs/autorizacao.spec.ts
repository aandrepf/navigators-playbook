import { apiAs, createAccount } from '../support/accounts'
import { expect, openAs, test } from '../support/fixtures'
import { navLink } from '../support/shell'
import { withExclusiveSubroleLock, withHeadCoachRead } from '../support/staff-lock'

/**
 * Fronteiras de autorização. A regra vale no servidor (docs/api, ADR-0005 e
 * ADR-0006); a tela só reflete. Por isso cada regra é checada duas vezes: pela
 * API direta e pelo que o usuário vê no app.
 */

test.describe('Jogador', () => {
  test('não vê as abas Staff nem Elenco na navegação', async ({ page, jogador }) => {
    await openAs(page, jogador)
    await expect(navLink(page, 'Playbook')).toBeVisible()
    await expect(navLink(page, 'Staff')).toHaveCount(0)
    await expect(navLink(page, 'Elenco')).toHaveCount(0)
  })

  test('acessar /staff pela URL mostra acesso restrito, sem dados de staff', async ({
    page,
    jogador,
  }) => {
    await openAs(page, jogador, '/staff')
    await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toBeVisible()
    await expect(page.getByText('A tela Staff é exclusiva do staff aprovado.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Staff', exact: true })).toHaveCount(0)
  })

  test('acessar /elenco pela URL mostra acesso restrito, sem dados do elenco', async ({ page, jogador }) => {
    await openAs(page, jogador, '/elenco')
    await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toHaveCount(0)
  })

  test('acessar /elenco/ajustar-status/:id pela URL mostra acesso restrito, sem vazar dados do jogador', async ({
    page,
    jogador,
    headCoach,
  }) => {
    const target = await createAccount({
      role: 'jogador',
      name: 'Jogador Protegido D6',
      positions: ['QB'],
    })
    const coachApi = await apiAs(headCoach)
    let playerId: string
    try {
      const { players } = (await (await coachApi.get('/roster')).json()) as {
        players: Array<{ id: string; userId: string }>
      }
      playerId = players.find((item) => item.userId === target.user.id)!.id
    } finally {
      await coachApi.dispose()
    }

    await openAs(page, jogador, `/elenco/ajustar-status/${playerId}`)
    await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Alterar status do elenco' })).toHaveCount(0)
    await expect(page.getByText('Jogador Protegido D6')).toHaveCount(0)
  })

  test('sessão da API é jogador ativo e não acessa a fila de staff', async ({ jogador }) => {
    const api = await apiAs(jogador)
    try {
      const session = await api.get('/auth/session')
      expect(((await session.json()) as { user: unknown }).user).toMatchObject({
        role: 'jogador',
        approvalState: 'ativo',
        subRoles: [],
      })
      expect((await api.get('/staff/pending')).status()).toBe(403)
    } finally {
      await api.dispose()
    }
  })

  test.fixme(
    'não vê a justificativa de outro jogador nem o consolidado de presença',
    async () => {
      // BLOQUEADO: eventos e justificativas ainda não estão em docs/api. Desbloquear
      // com a fatia de presença (story 53–54): jogador vê só "ausente", nunca o texto.
    },
  )
})

test.describe('Staff pendente', () => {
  test('vê só o aviso de pendência na Home', async ({ page, staffPendente }) => {
    await openAs(page, staffPendente)
    await expect(page.getByRole('heading', { name: 'Seu cadastro como Staff está pendente' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toHaveCount(0)
  })

  test('Staff, Playbook, Elenco, Ajustar Status, Evento e Jogo ficam bloqueados', async ({
    page,
    staffPendente,
    headCoach,
  }) => {
    const target = await createAccount({
      role: 'jogador',
      name: 'Jogador Bloqueado Staff Pendente',
      positions: ['WR'],
    })
    const coachApi = await apiAs(headCoach)
    let playerId: string
    try {
      const { players } = (await (await coachApi.get('/roster')).json()) as {
        players: Array<{ id: string; userId: string }>
      }
      playerId = players.find((item) => item.userId === target.user.id)!.id
    } finally {
      await coachApi.dispose()
    }

    await openAs(page, staffPendente)

    for (const path of ['/staff', '/playbook', '/elenco', `/elenco/ajustar-status/${playerId}`, '/evento', '/jogo']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'Acesso bloqueado' }), `bloqueio em ${path}`).toBeVisible()
    }
    await expect(page.getByText('Jogador Bloqueado Staff Pendente')).toHaveCount(0)
  })

  test('não vê ação de edição nem lista de elenco', async ({ page, staffPendente }) => {
    await openAs(page, staffPendente, '/playbook')
    await expect(page.getByRole('heading', { name: 'Acesso bloqueado' })).toBeVisible()
    await expect(page.getByRole('button', { name: '+ Criar jogada' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toHaveCount(0)
  })

  test('sessão da API é pendente e não lê /staff nem aprova a si mesmo', async ({ staffPendente }) => {
    const api = await apiAs(staffPendente)
    try {
      const session = await api.get('/auth/session')
      expect(((await session.json()) as { user: unknown }).user).toMatchObject({
        role: 'staff',
        approvalState: 'pendente',
        subRoles: [],
        positions: [],
        units: [],
        isAdmin: false,
      })
      expect((await api.get('/staff')).status()).toBe(403)
      expect((await api.get('/staff/pending')).status()).toBe(403)
      expect((await api.post(`/staff/${staffPendente.user.id}/approve`)).status()).toBe(403)
    } finally {
      await api.dispose()
    }
  })
})

test.describe('Head coach', () => {
  test('lê a fila de cadastros pendentes, sem subpapel solicitado', async ({ headCoach, staffPendente }) => {
    await withHeadCoachRead(async () => {
      const api = await apiAs(headCoach)
      try {
        const response = await api.get('/staff/pending')
        expect(response.status()).toBe(200)
        const { staff } = (await response.json()) as {
          staff: Array<{ id: string; email: string; name: string | null; createdAt: string }>
        }
        const entry = staff.find((item) => item.email === staffPendente.email)
        expect(entry, 'staff pendente aparece na fila').toBeDefined()
        expect(entry).toMatchObject({ id: staffPendente.user.id, name: 'Marcos Viana' })
        // O contrato PendingStaff não traz subpapel: staff escolhe subpapel só
        // depois, por admin ou head coach (story 13 e card 06).
        expect(entry).not.toHaveProperty('requestedSubrole')
      } finally {
        await api.dispose()
      }
    })
  })

  test('vê Staff e Elenco no app', async ({ page, headCoach }) => {
    await openAs(page, headCoach, '/elenco')
    await expect(navLink(page, 'Staff')).toBeVisible()
    await expect(navLink(page, 'Elenco')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()
  })
})

test.describe('Fila de staff sem sessão ou com papel errado', () => {
  test('sem sessão responde 401', async () => {
    const api = await apiAs()
    try {
      expect((await api.get('/staff/pending')).status()).toBe(401)
    } finally {
      await api.dispose()
    }
  })

  test('jogador ativo responde 403', async ({ jogador }) => {
    const api = await apiAs(jogador)
    try {
      expect((await api.get('/staff/pending')).status()).toBe(403)
    } finally {
      await api.dispose()
    }
  })
})

test.describe('Elenco (GET /roster)', () => {
  test('sem sessão responde 401', async () => {
    const api = await apiAs()
    try {
      expect((await api.get('/roster')).status()).toBe(401)
    } finally {
      await api.dispose()
    }
  })

  test('jogador ativo responde 403', async ({ jogador }) => {
    const api = await apiAs(jogador)
    try {
      expect((await api.get('/roster')).status()).toBe(403)
    } finally {
      await api.dispose()
    }
  })

  test('staff pendente responde 403', async ({ staffPendente }) => {
    const api = await apiAs(staffPendente)
    try {
      expect((await api.get('/roster')).status()).toBe(403)
    } finally {
      await api.dispose()
    }
  })

  test('head coach ativo responde 200 com jogadores reais do elenco', async ({ headCoach }) => {
    const player = await createAccount({
      role: 'jogador',
      name: 'Jogador Auth Roster',
      positions: ['WR'],
    })
    const api = await apiAs(headCoach)
    try {
      const response = await api.get('/roster')
      expect(response.status()).toBe(200)
      const body = (await response.json()) as {
        players: Array<{
          id: string
          userId: string
          name: string | null
          email: string
          rosterStatus: string
          note: string | null
          expectedReturnAt: string | null
          positions: Array<{ unit: string; position: string; approvalState: string }>
          units: string[]
        }>
      }
      const found = body.players.find((item) => item.userId === player.user.id)
      expect(found, 'jogador criado aparece no elenco real').toBeDefined()
      expect(found).toMatchObject({
        userId: player.user.id,
        name: 'Jogador Auth Roster',
        email: player.email,
        rosterStatus: 'disponivel',
        positions: [{ unit: 'ofensiva', position: 'WR', approvalState: 'pendente' }],
        units: [],
      })
    } finally {
      await api.dispose()
    }
  })
})

test.describe('Posições próprias (PUT /me/positions)', () => {
  test('sem sessão responde 401', async () => {
    const api = await apiAs()
    try {
      const response = await api.put('/me/positions', { data: { positions: ['WR'] } })
      expect(response.status()).toBe(401)
    } finally {
      await api.dispose()
    }
  })

  test('staff ativo e staff pendente respondem 403', async ({ headCoach, staffPendente }) => {
    const coachApi = await apiAs(headCoach)
    const pendingApi = await apiAs(staffPendente)
    try {
      expect((await coachApi.put('/me/positions', { data: { positions: ['QB'] } })).status()).toBe(
        403,
      )
      expect(
        (await pendingApi.put('/me/positions', { data: { positions: ['QB'] } })).status(),
      ).toBe(403)
    } finally {
      await coachApi.dispose()
      await pendingApi.dispose()
    }
  })

  test('payload vazio, inválido ou de special_teams responde 400', async ({ jogador }) => {
    const api = await apiAs(jogador)
    try {
      expect((await api.put('/me/positions', { data: { positions: [] } })).status()).toBe(400)
      expect((await api.put('/me/positions', { data: { positions: ['XYZ'] } })).status()).toBe(400)
      expect((await api.put('/me/positions', { data: { positions: ['K'] } })).status()).toBe(400)
      expect((await api.put('/me/positions', { data: { positions: ['QB', 'QB'] } })).status()).toBe(
        400,
      )
    } finally {
      await api.dispose()
    }
  })

  test('jogador ativo atualiza posições com 200 e persiste na sessão', async ({ jogador }) => {
    const api = await apiAs(jogador)
    try {
      const response = await api.put('/me/positions', { data: { positions: ['WR', 'CB'] } })
      expect(response.status()).toBe(200)
      const { user } = (await response.json()) as {
        user: {
          id: string
          role: string
          positions: Array<{ unit: string; position: string; approvalState: string }>
        }
      }
      expect(user).toMatchObject({
        id: jogador.user.id,
        role: 'jogador',
        positions: [
          { unit: 'ofensiva', position: 'WR', approvalState: 'pendente' },
          { unit: 'defesa', position: 'CB', approvalState: 'pendente' },
        ],
      })

      const session = await api.get('/auth/session')
      expect(session.status()).toBe(200)
      expect(((await session.json()) as { user: unknown }).user).toMatchObject({
        positions: [
          { unit: 'ofensiva', position: 'WR', approvalState: 'pendente' },
          { unit: 'defesa', position: 'CB', approvalState: 'pendente' },
        ],
      })
    } finally {
      await api.dispose()
    }
  })
})

test.describe('Edição de status do elenco (PATCH /roster/:playerId/status)', () => {
  test('sem sessão responde 401; jogador ativo e staff pendente respondem 403', async ({
    headCoach,
    jogador,
    staffPendente,
  }) => {
    const targetPlayer = await createAccount({
      role: 'jogador',
      name: 'Jogador Auth Patch Status',
      positions: ['WR'],
    })
    const coachApi = await apiAs(headCoach)
    let playerId: string
    try {
      const rosterResp = await coachApi.get('/roster')
      expect(rosterResp.status()).toBe(200)
      const { players } = (await rosterResp.json()) as {
        players: Array<{ id: string; userId: string }>
      }
      const match = players.find((item) => item.userId === targetPlayer.user.id)
      expect(match).toBeDefined()
      playerId = match!.id
    } finally {
      await coachApi.dispose()
    }

    const anonApi = await apiAs()
    const playerApi = await apiAs(jogador)
    const pendingApi = await apiAs(staffPendente)
    try {
      expect(
        (
          await anonApi.patch(`/roster/${playerId}/status`, {
            data: { rosterStatus: 'reformado' },
          })
        ).status(),
      ).toBe(401)
      expect(
        (
          await playerApi.patch(`/roster/${playerId}/status`, {
            data: { rosterStatus: 'reformado' },
          })
        ).status(),
      ).toBe(403)
      expect(
        (
          await pendingApi.patch(`/roster/${playerId}/status`, {
            data: { rosterStatus: 'reformado' },
          })
        ).status(),
      ).toBe(403)
    } finally {
      await anonApi.dispose()
      await playerApi.dispose()
      await pendingApi.dispose()
    }
  })
})

test.describe('Indisponibilidade própria (PUT /me/unavailability)', () => {
  test('sem sessão responde 401; staff ativo e staff pendente respondem 403', async ({
    headCoach,
    staffPendente,
  }) => {
    const anonApi = await apiAs()
    const coachApi = await apiAs(headCoach)
    const pendingApi = await apiAs(staffPendente)
    try {
      expect(
        (
          await anonApi.put('/me/unavailability', {
            data: { reason: 'Viagem a trabalho' },
          })
        ).status(),
      ).toBe(401)
      expect(
        (
          await coachApi.put('/me/unavailability', {
            data: { reason: 'Viagem a trabalho' },
          })
        ).status(),
      ).toBe(403)
      expect(
        (
          await pendingApi.put('/me/unavailability', {
            data: { reason: 'Viagem a trabalho' },
          })
        ).status(),
      ).toBe(403)
    } finally {
      await anonApi.dispose()
      await coachApi.dispose()
      await pendingApi.dispose()
    }
  })

  test('jogador lesionado ou reformado responde 409 ao informar indisponibilidade', async ({
    headCoach,
  }) => {
    const player = await createAccount({
      role: 'jogador',
      name: 'Jogador Conflito Indisp',
      positions: ['QB'],
    })
    const coachApi = await apiAs(headCoach)
    const playerApi = await apiAs(player)
    try {
      const rosterResp = await coachApi.get('/roster')
      expect(rosterResp.status()).toBe(200)
      const { players } = (await rosterResp.json()) as {
        players: Array<{ id: string; userId: string }>
      }
      const match = players.find((item) => item.userId === player.user.id)
      expect(match).toBeDefined()
      const playerId = match!.id

      // Lesionado → 409
      const injuredResp = await coachApi.patch(`/roster/${playerId}/status`, {
        data: { rosterStatus: 'lesionado', note: 'Recuperação muscular' },
      })
      expect(injuredResp.status()).toBe(200)
      expect(
        (
          await playerApi.put('/me/unavailability', {
            data: { reason: 'Tentativa enquanto lesionado' },
          })
        ).status(),
      ).toBe(409)

      // Reformado → 409
      const retiredResp = await coachApi.patch(`/roster/${playerId}/status`, {
        data: { rosterStatus: 'reformado' },
      })
      expect(retiredResp.status()).toBe(200)
      expect(
        (
          await playerApi.put('/me/unavailability', {
            data: { reason: 'Tentativa enquanto reformado' },
          })
        ).status(),
      ).toBe(409)
    } finally {
      await coachApi.dispose()
      await playerApi.dispose()
    }
  })

  test('jogador indisponível já classificado (justificada ou injustificada) responde 409 e preserva classificação', async ({
    headCoach,
  }) => {
    const player = await createAccount({
      role: 'jogador',
      name: 'Jogador Bloqueio Pos Classificacao',
      positions: ['WR'],
    })
    const coachApi = await apiAs(headCoach)
    const playerApi = await apiAs(player)
    try {
      const initialReason = 'Viagem profissional confirmada'
      expect(
        (await playerApi.put('/me/unavailability', { data: { reason: initialReason } })).status(),
      ).toBe(200)

      const rosterResp = await coachApi.get('/roster')
      expect(rosterResp.status()).toBe(200)
      const { players } = (await rosterResp.json()) as {
        players: Array<{ id: string; userId: string }>
      }
      const match = players.find((item) => item.userId === player.user.id)
      expect(match).toBeDefined()
      const playerId = match!.id

      // Classifica como justificada -> PUT /me/unavailability retorna 409 e preserva classificação
      expect(
        (
          await coachApi.patch(`/roster/${playerId}/status`, {
            data: {
              rosterStatus: 'indisponivel',
              unavailabilityType: 'justificada',
              expectedUnavailabilityReason: initialReason,
              note: 'Aprovado pelo HC',
            },
          })
        ).status(),
      ).toBe(200)

      expect(
        (
          await playerApi.put('/me/unavailability', {
            data: { reason: 'Tentativa apos justificada' },
          })
        ).status(),
      ).toBe(409)

      const sessionAfterJustificada = await playerApi.get('/auth/session')
      expect(sessionAfterJustificada.status()).toBe(200)
      expect(((await sessionAfterJustificada.json()) as { user: unknown }).user).toMatchObject({
        rosterStatus: 'indisponivel',
        unavailabilityType: 'justificada',
        unavailabilityReason: initialReason,
      })

      // Classifica como injustificada -> PUT /me/unavailability continua 409 e preserva classificação
      expect(
        (
          await coachApi.patch(`/roster/${playerId}/status`, {
            data: {
              rosterStatus: 'indisponivel',
              unavailabilityType: 'injustificada',
              expectedUnavailabilityReason: initialReason,
              note: 'Reclassificado',
            },
          })
        ).status(),
      ).toBe(200)

      expect(
        (
          await playerApi.put('/me/unavailability', {
            data: { reason: 'Tentativa apos injustificada' },
          })
        ).status(),
      ).toBe(409)

      const sessionAfterInjustificada = await playerApi.get('/auth/session')
      expect(sessionAfterInjustificada.status()).toBe(200)
      expect(((await sessionAfterInjustificada.json()) as { user: unknown }).user).toMatchObject({
        rosterStatus: 'indisponivel',
        unavailabilityType: 'injustificada',
        unavailabilityReason: initialReason,
      })
    } finally {
      await coachApi.dispose()
      await playerApi.dispose()
    }
  })
})

test.describe('Administração de staff (7 rotas /staff)', () => {
  function staffRouteRequests(pendingUserId: string, activeUserId: string) {
    return [
      { method: 'get' as const, path: '/staff' },
      { method: 'get' as const, path: '/staff/pending' },
      { method: 'post' as const, path: `/staff/${pendingUserId}/approve` },
      { method: 'post' as const, path: `/staff/${pendingUserId}/reject` },
      {
        method: 'put' as const,
        path: `/staff/${activeUserId}/subroles`,
        data: { subRoles: [] },
      },
      { method: 'post' as const, path: `/staff/${activeUserId}/transfer-head-coach` },
      { method: 'post' as const, path: `/staff/${activeUserId}/revoke` },
    ]
  }

  test('anônimo responde 401 nas 7 rotas /staff', async ({ admin }) => {
    const pendingTarget = await createAccount({ role: 'staff', name: 'Alvo Anon Pendente' })
    const activeTarget = await createAccount({ role: 'staff', name: 'Alvo Anon Ativo' })
    const adminApi = await apiAs(admin)
    const anonApi = await apiAs()

    try {
      expect((await adminApi.post(`/staff/${activeTarget.user.id}/approve`)).status()).toBe(200)

      for (const req of staffRouteRequests(pendingTarget.user.id, activeTarget.user.id)) {
        const res =
          req.method === 'get'
            ? await anonApi.get(req.path)
            : req.method === 'post'
              ? await anonApi.post(req.path)
              : await anonApi.put(req.path, { data: req.data })
        expect(res.status(), `anônimo em ${req.method.toUpperCase()} ${req.path}`).toBe(401)
      }
    } finally {
      await adminApi.post(`/staff/${activeTarget.user.id}/revoke`).catch(() => {})
      await adminApi.dispose()
      await anonApi.dispose()
    }
  })

  test('jogador, staff pendente (incl. autoaprovação/autorecusa) e staff recusado respondem 403 nas 7 rotas /staff', async ({
    jogador,
    staffPendente,
    admin,
  }) => {
    const pendingTarget = await createAccount({ role: 'staff', name: 'Alvo Bloqueado Pendente' })
    const activeTarget = await createAccount({ role: 'staff', name: 'Alvo Bloqueado Ativo' })
    const rejectedActor = await createAccount({ role: 'staff', name: 'Ator Recusado Auth' })

    const adminApi = await apiAs(admin)
    const playerApi = await apiAs(jogador)
    const pendingApi = await apiAs(staffPendente)
    const rejectedApi = await apiAs(rejectedActor)

    try {
      expect((await adminApi.post(`/staff/${activeTarget.user.id}/approve`)).status()).toBe(200)
      expect((await adminApi.post(`/staff/${rejectedActor.user.id}/reject`)).status()).toBe(200)

      const cases = [
        {
          label: 'jogador',
          api: playerApi,
          pendingId: pendingTarget.user.id,
          activeId: activeTarget.user.id,
        },
        {
          label: 'staff pendente (outro alvo)',
          api: pendingApi,
          pendingId: pendingTarget.user.id,
          activeId: activeTarget.user.id,
        },
        {
          label: 'staff pendente (autoaprovação/autorecusa)',
          api: pendingApi,
          pendingId: staffPendente.user.id,
          activeId: activeTarget.user.id,
        },
        {
          label: 'staff recusado',
          api: rejectedApi,
          pendingId: pendingTarget.user.id,
          activeId: activeTarget.user.id,
        },
      ]

      for (const actor of cases) {
        for (const req of staffRouteRequests(actor.pendingId, actor.activeId)) {
          const res =
            req.method === 'get'
              ? await actor.api.get(req.path)
              : req.method === 'post'
                ? await actor.api.post(req.path)
                : await actor.api.put(req.path, { data: req.data })
          expect(res.status(), `${actor.label} em ${req.method.toUpperCase()} ${req.path}`).toBe(403)
        }
      }
    } finally {
      await adminApi.post(`/staff/${activeTarget.user.id}/revoke`).catch(() => {})
      await adminApi.dispose()
      await playerApi.dispose()
      await pendingApi.dispose()
      await rejectedApi.dispose()
    }
  })

  test('staff ativo sem subpapel e coordenador respondem 200 apenas em GET /staff e 403 nas outras 6 rotas', async ({
    admin,
  }) => {
    test.setTimeout(90_000)

    await withHeadCoachRead(() =>
      withExclusiveSubroleLock(async () => {
        const activeNoSubrole = await createAccount({ role: 'staff', name: 'Ativo Sem Subpapel Auth' })
        const coordinator = await createAccount({ role: 'staff', name: 'Coordenador Ofensivo Auth' })
        const pendingTarget = await createAccount({ role: 'staff', name: 'Alvo Coord Pendente' })
        const activeTarget = await createAccount({ role: 'staff', name: 'Alvo Coord Ativo' })

        const adminApi = await apiAs(admin)
        const noSubApi = await apiAs(activeNoSubrole)
        const coordApi = await apiAs(coordinator)

        try {
          expect((await adminApi.post(`/staff/${activeNoSubrole.user.id}/approve`)).status()).toBe(200)
          expect((await adminApi.post(`/staff/${coordinator.user.id}/approve`)).status()).toBe(200)
          expect((await adminApi.post(`/staff/${activeTarget.user.id}/approve`)).status()).toBe(200)
          expect(
            (
              await adminApi.put(`/staff/${coordinator.user.id}/subroles`, {
                data: { subRoles: ['coordenador_ofensivo', 'coordenador_special_teams'] },
              })
            ).status(),
          ).toBe(200)

          for (const [label, api] of [
            ['staff ativo sem subpapel', noSubApi],
            ['coordenador (OC + ST)', coordApi],
          ] as const) {
            expect((await api.get('/roster')).status(), `${label} GET /roster`).toBe(200)
            for (const req of staffRouteRequests(pendingTarget.user.id, activeTarget.user.id)) {
              const res =
                req.method === 'get'
                  ? await api.get(req.path)
                  : req.method === 'post'
                    ? await api.post(req.path)
                    : await api.put(req.path, { data: req.data })
              const expected = req.method === 'get' && req.path === '/staff' ? 200 : 403
              expect(res.status(), `${label} em ${req.method.toUpperCase()} ${req.path}`).toBe(expected)
            }
          }
        } finally {
          await adminApi
            .put(`/staff/${coordinator.user.id}/subroles`, { data: { subRoles: [] } })
            .catch(() => {})
          await adminApi.post(`/staff/${coordinator.user.id}/revoke`).catch(() => {})
          await adminApi.post(`/staff/${activeNoSubrole.user.id}/revoke`).catch(() => {})
          await adminApi.post(`/staff/${activeTarget.user.id}/revoke`).catch(() => {})
          await adminApi.dispose()
          await noSubApi.dispose()
          await coordApi.dispose()
        }
      }),
    )
  })

  test('head coach e admin geral têm 200 nas rotas /staff e proteções 403 contra autoaprovação e revogação de admin/própria', async ({
    headCoach,
    admin,
  }) => {
    test.setTimeout(90_000)

    await withHeadCoachRead(() =>
      withExclusiveSubroleLock(async () => {
        const headApi = await apiAs(headCoach)
        const adminApi = await apiAs(admin)
        const toCleanupActiveIds: string[] = []

        try {
          // Proteções obrigatórias (inclusive para Admin)
          expect((await adminApi.post(`/staff/${admin.user.id}/approve`)).status()).toBe(403)
          expect((await adminApi.post(`/staff/${admin.user.id}/reject`)).status()).toBe(403)
          expect((await adminApi.post(`/staff/${admin.user.id}/revoke`)).status()).toBe(403)
          expect((await headApi.post(`/staff/${admin.user.id}/revoke`)).status()).toBe(403)
          expect((await headApi.post(`/staff/${headCoach.user.id}/revoke`)).status()).toBe(403)

          for (const [label, api] of [
            ['head coach', headApi],
            ['admin geral', adminApi],
          ] as const) {
            const toApprove = await createAccount({ role: 'staff', name: `Aprovar ${label}` })
            const toReject = await createAccount({ role: 'staff', name: `Recusar ${label}` })

            expect((await api.get('/staff')).status(), `${label} GET /staff`).toBe(200)
            expect((await api.get('/staff/pending')).status(), `${label} GET /staff/pending`).toBe(200)

            const approveRes = await api.post(`/staff/${toApprove.user.id}/approve`)
            expect(approveRes.status(), `${label} approve`).toBe(200)
            toCleanupActiveIds.push(toApprove.user.id)

            const rejectRes = await api.post(`/staff/${toReject.user.id}/reject`)
            expect(rejectRes.status(), `${label} reject`).toBe(200)

            const subroleRes = await api.put(`/staff/${toApprove.user.id}/subroles`, {
              data: { subRoles: ['coordenador_defensivo', 'coordenador_special_teams'] },
            })
            expect(subroleRes.status(), `${label} put subroles`).toBe(200)

            const revokeRes = await api.post(`/staff/${toApprove.user.id}/revoke`)
            expect(revokeRes.status(), `${label} revoke`).toBe(200)
          }
        } finally {
          for (const id of toCleanupActiveIds) {
            await adminApi.put(`/staff/${id}/subroles`, { data: { subRoles: [] } }).catch(() => {})
            await adminApi.post(`/staff/${id}/revoke`).catch(() => {})
          }
          await headApi.dispose()
          await adminApi.dispose()
        }
      }),
    )
  })
})

test.describe('Coordenadores por unidade', () => {
  test.fixme(
    'coordenador ofensivo edita só a ofensiva e vê, sem editar, as outras unidades liberadas',
    async () => {
      // BLOQUEADO: aprovação e subpapéis de staff já foram entregues no Card 06,
      // mas as rotas de jogadas do playbook ainda não estão em docs/api.
    },
  )
})
