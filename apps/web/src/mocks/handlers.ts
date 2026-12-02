import { http, HttpResponse } from 'msw'
import type { PlayerPosition, RosterPlayer, User } from '../api/client'

const OFFENSE_POSITIONS = ['QB', 'RB', 'FB', 'WR', 'TE', 'OL'] as const
const DEFENSE_POSITIONS = ['DL', 'LB', 'CB', 'S'] as const

function mapPositionToUnit(position: string): 'ofensiva' | 'defesa' | null {
  if ((OFFENSE_POSITIONS as readonly string[]).includes(position)) {
    return 'ofensiva'
  }
  if ((DEFENSE_POSITIONS as readonly string[]).includes(position)) {
    return 'defesa'
  }
  return null
}

export const mockUser: User = {
  id: 'usr-1',
  email: 'jogador@navigators.fa',
  name: 'Rafael Costa',
  phone: null,
  role: 'jogador',
  approvalState: 'ativo',
  isAdmin: false,
  subRoles: [],
  positions: [{ unit: 'ofensiva', position: 'WR', approvalState: 'aprovada' }],
  units: ['ofensiva'],
  rosterStatus: 'disponivel',
  rosterNote: null,
  expectedReturnAt: null,
}

export const mockStaff: User = {
  id: 'usr-2',
  email: 'coach@navigators.fa',
  name: 'Carlos Eduardo',
  phone: null,
  role: 'staff',
  approvalState: 'ativo',
  isAdmin: false,
  subRoles: ['head_coach'],
  positions: [],
  units: [],
  rosterStatus: null,
  rosterNote: null,
  expectedReturnAt: null,
}

export const mockPendingStaff: User = {
  id: 'usr-3',
  email: 'pendente@navigators.fa',
  name: 'Marcos Viana',
  phone: null,
  role: 'staff',
  approvalState: 'pendente',
  isAdmin: false,
  subRoles: [],
  positions: [],
  units: [],
  rosterStatus: null,
  rosterNote: null,
  expectedReturnAt: null,
}

export const mockRosterPlayers: RosterPlayer[] = [
  {
    id: 'roster-1',
    userId: 'usr-1',
    name: 'Rafael Costa',
    email: 'jogador@navigators.fa',
    rosterStatus: 'disponivel',
    note: null,
    expectedReturnAt: null,
    positions: [{ unit: 'ofensiva', position: 'WR', approvalState: 'aprovada' }],
    units: ['ofensiva'],
  },
  {
    id: 'roster-2',
    userId: 'usr-4',
    name: 'Diego Almeida',
    email: 'diego@navigators.fa',
    rosterStatus: 'lesionado',
    note: 'Entorse no tornozelo esquerdo em fisioterapia',
    expectedReturnAt: '2026-12-15T00:00:00.000Z',
    positions: [{ unit: 'defesa', position: 'LB', approvalState: 'aprovada' }],
    units: ['defesa'],
  },
  {
    id: 'roster-3',
    userId: 'usr-5',
    name: 'Lucas Mendes',
    email: 'lucas@navigators.fa',
    rosterStatus: 'indisponivel',
    note: 'Viagem a trabalho até sexta-feira',
    expectedReturnAt: null,
    positions: [{ unit: 'ofensiva', position: 'QB', approvalState: 'aprovada' }],
    units: ['ofensiva'],
  },
  {
    id: 'roster-4',
    userId: 'usr-6',
    name: 'Bruno Ferreira',
    email: 'bruno@navigators.fa',
    rosterStatus: 'reformado',
    note: 'Acompanha treinos como veterano',
    expectedReturnAt: null,
    positions: [
      { unit: 'ofensiva', position: 'OL', approvalState: 'aprovada' },
      { unit: 'special_teams', position: 'LS', approvalState: 'aprovada' },
    ],
    units: ['ofensiva', 'special_teams'],
  },
]

export const handlers = [
  http.get('/auth/session', () => {
    return HttpResponse.json({ user: mockUser })
  }),

  http.post('/auth/email/request', async () => {
    return HttpResponse.json({ ok: true }, { status: 202 })
  }),

  http.post('/auth/email/verify', async ({ request }) => {
    const body = (await request.json()) as {
      role: 'jogador' | 'staff'
      positions?: string[]
    }

    const user: User =
      body.role === 'staff'
        ? {
            id: 'usr-new',
            email: 'novo@navigators.fa',
            name: 'Novo Usuário',
            phone: null,
            role: 'staff',
            approvalState: 'pendente',
            isAdmin: false,
            subRoles: [],
            positions: [],
            units: [],
            rosterStatus: null,
            rosterNote: null,
            expectedReturnAt: null,
          }
        : mockUser

    return HttpResponse.json({ user })
  }),

  http.post('/auth/logout', () => {
    return new HttpResponse(null, { status: 204 })
  }),

  http.get('/auth/google', ({ request }) => {
    const forceError = new URL(request.url).searchParams.get('forceError')
    if (forceError === '503') {
      return HttpResponse.json({ error: 'Login com Google não configurado' }, { status: 503 })
    }
    return HttpResponse.json(null, { status: 302, headers: { Location: '/auth/google/callback?code=abc' } })
  }),

  http.get('/staff/pending', () => {
    return HttpResponse.json({
      staff: [
        {
          id: 'pend-1',
          email: 'pendente@navigators.fa',
          name: 'Marcos Viana',
          createdAt: new Date().toISOString(),
        },
      ],
    })
  }),

  http.get('/roster', ({ request }) => {
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.trim().toLowerCase() ?? ''
    const unit = url.searchParams.get('unit') ?? ''
    const status = url.searchParams.get('status') ?? ''

    const filtered = mockRosterPlayers.filter((player) => {
      if (unit && !player.units.includes(unit as RosterPlayer['units'][number])) {
        return false
      }
      if (status && player.rosterStatus !== status) {
        return false
      }
      if (search) {
        const nameMatch = (player.name ?? '').toLowerCase().includes(search)
        const emailMatch = player.email.toLowerCase().includes(search)
        const posMatch = player.positions.some((p) => p.position.toLowerCase().includes(search))
        if (!nameMatch && !emailMatch && !posMatch) {
          return false
        }
      }
      return true
    })

    return HttpResponse.json({ players: filtered })
  }),

  http.put('/me/positions', async ({ request }) => {
    const body = (await request.json()) as { positions?: string[] }
    const requested = Array.isArray(body.positions) ? body.positions : []

    if (requested.length === 0) {
      return HttpResponse.json(
        { error: 'Escolha ao menos uma posição antes de salvar.' },
        { status: 400 },
      )
    }

    const unique = Array.from(new Set(requested))
    const mappedPositions: PlayerPosition[] = []
    for (const pos of unique) {
      const unit = mapPositionToUnit(pos)
      if (!unit) {
        return HttpResponse.json({ error: `Posição inválida: ${pos}` }, { status: 400 })
      }
      const existing = mockUser.positions.find((p) => p.position === pos)
      mappedPositions.push({
        unit,
        position: pos,
        approvalState: existing ? existing.approvalState : 'pendente',
      })
    }

    const units = Array.from(new Set(mappedPositions.map((p) => p.unit)))

    const updatedUser: User = {
      ...mockUser,
      positions: mappedPositions,
      units,
    }

    return HttpResponse.json({ user: updatedUser })
  }),

  http.get('/auth/google/pending', () => {
    return HttpResponse.json({
      pending: {
        email: 'google@navigators.fa',
        name: 'Usuário Google',
        teamCode: 'NAVS-2026',
        teamName: 'Navigators',
      },
    })
  }),

  http.post('/auth/google/complete', async ({ request }) => {
    const body = (await request.json()) as {
      role: 'jogador' | 'staff'
      positions?: string[]
    }

    const user: User =
      body.role === 'staff'
        ? {
            id: 'usr-google-staff',
            email: 'google@navigators.fa',
            name: 'Usuário Google',
            phone: null,
            role: 'staff',
            approvalState: 'pendente',
            isAdmin: false,
            subRoles: [],
            positions: [],
            units: [],
            rosterStatus: null,
            rosterNote: null,
            expectedReturnAt: null,
          }
        : {
            id: 'usr-google-jogador',
            email: 'google@navigators.fa',
            name: 'Usuário Google',
            phone: null,
            role: 'jogador',
            approvalState: 'ativo',
            isAdmin: false,
            subRoles: [],
            positions:
              body.positions?.map((position) => ({
                unit: (['QB', 'RB', 'FB', 'WR', 'TE', 'OL'].includes(position)
                  ? 'ofensiva'
                  : 'defesa') as 'ofensiva' | 'defesa',
                position,
                approvalState: 'pendente' as const,
              })) ?? [],
            units: [],
            rosterStatus: 'disponivel',
            rosterNote: null,
            expectedReturnAt: null,
          }

    return HttpResponse.json({ user })
  }),

  http.get('/auth/passkey', () => {
    return HttpResponse.json({ passkeys: [] })
  }),

  http.post('/auth/passkey/register/options', () => {
    return HttpResponse.json({
      options: {
        challenge: 'dGVzdC1jaGFsbGVuZ2U',
        rp: { name: 'SnapIn', id: 'localhost' },
        user: {
          id: 'dXNlcjE',
          name: 'jogador@navigators.fa',
          displayName: 'Rafael Costa',
        },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
        attestation: 'none',
      },
    })
  }),

  http.post('/auth/passkey/register/verify', async ({ request }) => {
    const body = (await request.json()) as { deviceName?: string }
    return HttpResponse.json({
      passkey: {
        id: 'passkey-1',
        deviceName: body.deviceName || 'Passkey',
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
      },
    })
  }),

  http.delete('/auth/passkey/:id', () => {
    return new HttpResponse(null, { status: 204 })
  }),

  http.post('/auth/passkey/login/options', () => {
    return HttpResponse.json({
      options: {
        challenge: 'dGVzdC1jaGFsbGVuZ2UtbG9naW4',
        rpId: 'localhost',
        allowCredentials: [],
        userVerification: 'preferred',
      },
    })
  }),

  http.post('/auth/passkey/login/verify', () => {
    return HttpResponse.json({ user: mockUser })
  }),
]
