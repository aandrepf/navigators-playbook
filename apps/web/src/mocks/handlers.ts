import { http, HttpResponse } from 'msw'
import { isValidInternationalPhone } from '../domain/phoneCountries'
import type {
  PlayerPosition,
  RosterPlayer,
  RosterStatus,
  UnavailabilityType,
  UpdateRosterStatusPayload,
  User,
} from '../api/client'

const OFFENSE_POSITIONS = ['QB', 'RB', 'FB', 'WR', 'TE', 'OL'] as const
const DEFENSE_POSITIONS = ['DL', 'LB', 'CB', 'S'] as const

function todayInSaoPaulo(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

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
  unavailabilityType: null,
  unavailabilityReason: null,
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
  unavailabilityType: null,
  unavailabilityReason: null,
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
  unavailabilityType: null,
  unavailabilityReason: null,
}

export const mockRosterPlayers: RosterPlayer[] = [
  {
    id: 'roster-1',
    userId: 'usr-1',
    name: 'Rafael Costa',
    email: 'jogador@navigators.fa',
    rosterStatus: 'disponivel',
    note: 'Apto para jogo',
    expectedReturnAt: null,
    unavailabilityType: null,
    unavailabilityReason: null,
    positions: [
      { unit: 'ofensiva', position: 'WR', approvalState: 'aprovada' },
      { unit: 'defesa', position: 'CB', approvalState: 'pendente' },
    ],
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
    unavailabilityType: null,
    unavailabilityReason: null,
    positions: [{ unit: 'defesa', position: 'LB', approvalState: 'aprovada' }],
    units: ['defesa'],
  },
  {
    id: 'roster-3',
    userId: 'usr-5',
    name: 'Lucas Mendes',
    email: 'lucas@navigators.fa',
    rosterStatus: 'indisponivel',
    note: 'Aprovado pela comissão técnica',
    expectedReturnAt: null,
    unavailabilityType: 'justificada',
    unavailabilityReason: 'Viagem a trabalho até sexta-feira',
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
    unavailabilityType: null,
    unavailabilityReason: null,
    positions: [
      { unit: 'ofensiva', position: 'OL', approvalState: 'aprovada' },
      { unit: 'special_teams', position: 'LS', approvalState: 'aprovada' },
    ],
    units: ['ofensiva', 'special_teams'],
  },
  {
    id: 'roster-5',
    userId: 'usr-7',
    name: 'Thiago Martins',
    email: 'thiago@navigators.fa',
    rosterStatus: 'indisponivel',
    note: null,
    expectedReturnAt: null,
    unavailabilityType: null,
    unavailabilityReason: 'Prova da faculdade no domingo',
    positions: [{ unit: 'ofensiva', position: 'TE', approvalState: 'aprovada' }],
    units: ['ofensiva'],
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
            unavailabilityType: null,
            unavailabilityReason: null,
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
    const position = url.searchParams.get('position')?.trim().toUpperCase() ?? ''
    const status = url.searchParams.get('status') ?? ''
    const unavailabilityType = url.searchParams.get('unavailabilityType') ?? ''

    const filtered = mockRosterPlayers.filter((player) => {
      if (unit && !player.units.includes(unit as RosterPlayer['units'][number])) {
        return false
      }
      if (position && !player.positions.some((p) => p.position.toUpperCase() === position)) {
        return false
      }
      if (status && player.rosterStatus !== status) {
        return false
      }
      if (unavailabilityType) {
        if (player.rosterStatus !== 'indisponivel') {
          return false
        }
        if (unavailabilityType === 'pendente') {
          if (player.unavailabilityType !== null) {
            return false
          }
        } else if (player.unavailabilityType !== unavailabilityType) {
          return false
        }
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

  http.patch('/roster/:playerId/status', async ({ params, request }) => {
    const playerId = String(params.playerId ?? '')
    const existing = mockRosterPlayers.find(
      (item) => item.id === playerId || item.userId === playerId,
    )
    if (!existing) {
      return HttpResponse.json({ error: 'Jogador não encontrado no elenco.' }, { status: 404 })
    }

    const body = (await request.json()) as UpdateRosterStatusPayload
    const nextStatus = body.rosterStatus as RosterStatus

    if (!['disponivel', 'indisponivel', 'lesionado', 'reformado'].includes(nextStatus)) {
      return HttpResponse.json({ error: 'Status do elenco inválido.' }, { status: 400 })
    }

    const trimmedNote =
      typeof body.note === 'string' && body.note.trim().length > 0 ? body.note.trim() : null
    if (trimmedNote && trimmedNote.length > 500) {
      return HttpResponse.json(
        { error: 'A observação pode ter no máximo 500 caracteres.' },
        { status: 400 },
      )
    }

    if (nextStatus === 'indisponivel') {
      if (body.expectedReturnAt) {
        return HttpResponse.json(
          { error: 'Data prevista de retorno só é permitida para status lesionado.' },
          { status: 400 },
        )
      }
      if (
        body.unavailabilityType !== 'justificada' &&
        body.unavailabilityType !== 'injustificada'
      ) {
        return HttpResponse.json(
          {
            error:
              'Escolha se a indisponibilidade é justificada ou injustificada antes de salvar.',
          },
          { status: 400 },
        )
      }
      if (body.expectedUnavailabilityReason !== undefined) {
        const expected = body.expectedUnavailabilityReason ?? null
        const actual = existing.unavailabilityReason ?? null
        if (expected !== actual) {
          return HttpResponse.json(
            {
              error:
                'O jogador atualizou o motivo enquanto você revisava. Revise o novo texto antes de classificar.',
            },
            { status: 409 },
          )
        }
      }
      const nextReason =
        body.unavailabilityReason === undefined
          ? existing.unavailabilityReason
          : typeof body.unavailabilityReason === 'string' && body.unavailabilityReason.trim()
            ? body.unavailabilityReason.trim()
            : null
      const updated: RosterPlayer = {
        ...existing,
        rosterStatus: 'indisponivel',
        unavailabilityType: body.unavailabilityType as UnavailabilityType,
        unavailabilityReason: nextReason,
        expectedReturnAt: null,
        note: trimmedNote,
      }
      return HttpResponse.json({ player: updated })
    }

    if (nextStatus === 'lesionado') {
      if (body.unavailabilityType) {
        return HttpResponse.json(
          { error: 'Tipo de indisponibilidade só é permitido para status indisponível.' },
          { status: 400 },
        )
      }
      let normalizedReturn: string | null = null
      if (body.expectedReturnAt) {
        const match = /^(\d{4}-\d{2}-\d{2})/.exec(body.expectedReturnAt)
        if (!match) {
          return HttpResponse.json(
            { error: 'Data prevista de retorno inválida.' },
            { status: 400 },
          )
        }
        if (match[1] < todayInSaoPaulo()) {
          return HttpResponse.json(
            { error: 'A data prevista de retorno não pode estar no passado.' },
            { status: 400 },
          )
        }
        normalizedReturn = `${match[1]}T00:00:00.000Z`
      }
      const updated: RosterPlayer = {
        ...existing,
        rosterStatus: 'lesionado',
        unavailabilityType: null,
        unavailabilityReason: null,
        expectedReturnAt: normalizedReturn,
        note: trimmedNote,
      }
      return HttpResponse.json({ player: updated })
    }

    if (body.expectedReturnAt || body.unavailabilityType) {
      return HttpResponse.json(
        { error: 'Campos condicionais não são permitidos para este status.' },
        { status: 400 },
      )
    }

    const updated: RosterPlayer = {
      ...existing,
      rosterStatus: nextStatus,
      unavailabilityType: null,
      unavailabilityReason: null,
      expectedReturnAt: null,
      note: trimmedNote,
    }
    return HttpResponse.json({ player: updated })
  }),

  http.put('/me/unavailability', async ({ request }) => {
    const body = (await request.json()) as { reason?: string }
    const reason = typeof body.reason === 'string' ? body.reason.trim() : ''

    if (!reason) {
      return HttpResponse.json(
        { error: 'Informe o motivo da indisponibilidade.' },
        { status: 400 },
      )
    }

    if (reason.length > 500) {
      return HttpResponse.json(
        { error: 'O motivo pode ter no máximo 500 caracteres.' },
        { status: 400 },
      )
    }

    if (mockUser.rosterStatus === 'lesionado' || mockUser.rosterStatus === 'reformado') {
      return HttpResponse.json(
        {
          error:
            'Seu status atual impede informar indisponibilidade pelo perfil; procure o staff.',
        },
        { status: 409 },
      )
    }

    if (mockUser.rosterStatus === 'indisponivel' && mockUser.unavailabilityType !== null) {
      return HttpResponse.json(
        {
          error:
            'Sua indisponibilidade já foi classificada pelo staff e não pode mais ser alterada pelo perfil.',
        },
        { status: 409 },
      )
    }

    const updatedUser: User = {
      ...mockUser,
      rosterStatus: 'indisponivel',
      unavailabilityType: null,
      unavailabilityReason: reason,
      expectedReturnAt: null,
    }

    return HttpResponse.json({ user: updatedUser })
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

  http.put('/me/phone', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return HttpResponse.json({ error: 'corpo da requisição inválido' }, { status: 400 })
    }
    if (!Object.hasOwn(body, 'phone')) {
      return HttpResponse.json({ error: 'campo phone é obrigatório' }, { status: 400 })
    }
    if (Object.keys(body).some((key) => key !== 'phone')) {
      return HttpResponse.json({ error: 'propriedades extras não são permitidas' }, { status: 400 })
    }

    const raw = body.phone
    let normalizedPhone: string | null = null
    if (raw !== null) {
      if (typeof raw !== 'string') {
        return HttpResponse.json(
          { error: 'informe um número de telefone válido' },
          { status: 400 },
        )
      }
      const trimmed = raw.trim().replace(/\s+/g, ' ')
      if (trimmed) {
        if (!isValidInternationalPhone(trimmed)) {
          return HttpResponse.json(
            { error: 'informe um número de telefone válido com prefixo internacional' },
            { status: 400 },
          )
        }
        normalizedPhone = trimmed
      }
    }

    const updatedUser: User = {
      ...mockUser,
      phone: normalizedPhone,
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
            unavailabilityType: null,
            unavailabilityReason: null,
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
            unavailabilityType: null,
            unavailabilityReason: null,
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
