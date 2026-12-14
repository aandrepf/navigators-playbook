import { http, HttpResponse } from 'msw'
import { isValidInternationalPhone } from '../domain/phoneCountries'
import { todayInTeamTimezone } from '../lib/formatDate'
import type {
  PendingStaff,
  PlayerPosition,
  RosterPlayer,
  RosterStatus,
  StaffMember,
  StaffSubrole,
  UnavailabilityType,
  UpdateRosterStatusPayload,
  User,
} from '../api/client'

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

export const mockRejectedStaff: User = {
  id: 'usr-12',
  email: 'recusado@navigators.fa',
  name: 'Pedro Nogueira',
  phone: null,
  role: 'staff',
  approvalState: 'recusado',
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

export const mockActiveCoordinator: User = {
  id: 'usr-8',
  email: 'ricardo@navigators.fa',
  name: 'Ricardo Silva',
  phone: null,
  role: 'staff',
  approvalState: 'ativo',
  isAdmin: false,
  subRoles: ['coordenador_ofensivo', 'coordenador_special_teams'],
  positions: [],
  units: [],
  rosterStatus: null,
  rosterNote: null,
  expectedReturnAt: null,
  unavailabilityType: null,
  unavailabilityReason: null,
}

export const mockAdmin: User = {
  id: 'usr-10',
  email: 'admin@navigators.fa',
  name: 'Admin Geral',
  phone: null,
  role: 'staff',
  approvalState: 'ativo',
  isAdmin: true,
  subRoles: [],
  positions: [],
  units: [],
  rosterStatus: null,
  rosterNote: null,
  expectedReturnAt: null,
  unavailabilityType: null,
  unavailabilityReason: null,
}

export const mockPendingStaffList: PendingStaff[] = [
  {
    id: 'pend-1',
    email: 'pendente@navigators.fa',
    name: 'Marcos Viana',
    createdAt: '2026-12-14T11:30:00Z',
  },
  {
    id: 'pend-2',
    email: 'ana@navigators.fa',
    name: 'Ana Beatriz',
    createdAt: '2026-07-15T23:30:00Z',
  },
]

export const mockStaffMembers: StaffMember[] = [
  {
    id: 'usr-2',
    email: 'coach@navigators.fa',
    name: 'Carlos Eduardo',
    isAdmin: false,
    subRoles: ['head_coach'],
    createdAt: '2026-01-10T10:00:00Z',
  },
  {
    id: 'usr-10',
    email: 'admin@navigators.fa',
    name: 'Admin Geral',
    isAdmin: true,
    subRoles: [],
    createdAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'usr-9',
    email: 'fernanda@navigators.fa',
    name: 'Fernanda Lima',
    isAdmin: false,
    subRoles: ['coordenador_defensivo'],
    createdAt: '2026-02-15T14:00:00Z',
  },
  {
    id: 'usr-11',
    email: 'joao@navigators.fa',
    name: 'João Pereira',
    isAdmin: false,
    subRoles: [],
    createdAt: '2026-03-01T16:30:00Z',
  },
  {
    id: 'usr-8',
    email: 'ricardo@navigators.fa',
    name: 'Ricardo Silva',
    isAdmin: false,
    subRoles: ['coordenador_ofensivo', 'coordenador_special_teams'],
    createdAt: '2026-02-01T11:00:00Z',
  },
]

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

  http.get('/staff', () => {
    return HttpResponse.json({ staff: mockStaffMembers })
  }),

  http.get('/staff/pending', () => {
    return HttpResponse.json({ staff: mockPendingStaffList })
  }),

  http.post('/staff/:userId/approve', ({ params }) => {
    const userId = String(params.userId ?? '')
    const pending = mockPendingStaffList.find((item) => item.id === userId)
    if (!pending) {
      return HttpResponse.json(
        { error: 'usuário não encontrado' },
        { status: 404 },
      )
    }
    const member: StaffMember = {
      id: pending.id,
      email: pending.email,
      name: pending.name,
      isAdmin: false,
      subRoles: [],
      createdAt: pending.createdAt,
    }
    return HttpResponse.json({ member })
  }),

  http.post('/staff/:userId/reject', ({ params }) => {
    const userId = String(params.userId ?? '')
    const pending = mockPendingStaffList.find((item) => item.id === userId)
    if (!pending) {
      return HttpResponse.json(
        { error: 'usuário não encontrado' },
        { status: 404 },
      )
    }
    const user: User = {
      id: pending.id,
      email: pending.email,
      name: pending.name,
      phone: null,
      role: 'staff',
      approvalState: 'recusado',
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
    return HttpResponse.json({ user })
  }),

  http.put('/staff/:userId/subroles', async ({ params, request }) => {
    const userId = String(params.userId ?? '')
    const target = mockStaffMembers.find((item) => item.id === userId)
    if (!target) {
      return HttpResponse.json(
        { error: 'usuário não encontrado' },
        { status: 404 },
      )
    }
    const body = (await request.json()) as { subRoles?: StaffSubrole[] }
    const nextSubRoles = Array.isArray(body.subRoles) ? body.subRoles : []

    for (const role of ['coordenador_ofensivo', 'coordenador_defensivo'] as const) {
      if (
        nextSubRoles.includes(role) &&
        mockStaffMembers.some((other) => other.id !== userId && other.subRoles.includes(role))
      ) {
        return HttpResponse.json(
          {
            error:
              role === 'coordenador_ofensivo'
                ? 'já existe um coordenador ofensivo neste time'
                : 'já existe um coordenador defensivo neste time',
          },
          { status: 409 },
        )
      }
    }

    return HttpResponse.json({
      member: {
        ...target,
        subRoles: nextSubRoles,
      },
    })
  }),

  http.post('/staff/:userId/transfer-head-coach', ({ params }) => {
    const userId = String(params.userId ?? '')
    const target = mockStaffMembers.find((item) => item.id === userId)
    if (!target) {
      return HttpResponse.json(
        { error: 'usuário não encontrado' },
        { status: 404 },
      )
    }
    const previous = mockStaffMembers.find((item) => item.subRoles.includes('head_coach')) ?? null
    const nextTargetRoles: StaffSubrole[] = target.subRoles.includes('coordenador_special_teams')
      ? ['head_coach', 'coordenador_special_teams']
      : ['head_coach']
    const headCoach: StaffMember = {
      ...target,
      subRoles: nextTargetRoles,
    }
    const previousHeadCoach: StaffMember | null = previous
      ? {
          ...previous,
          subRoles: previous.subRoles.filter((role) => role !== 'head_coach'),
        }
      : null
    return HttpResponse.json({ headCoach, previousHeadCoach })
  }),

  http.post('/staff/:userId/revoke', ({ params }) => {
    const userId = String(params.userId ?? '')
    const target = mockStaffMembers.find((item) => item.id === userId)
    if (!target) {
      return HttpResponse.json(
        { error: 'usuário não encontrado' },
        { status: 404 },
      )
    }
    if (target.isAdmin) {
      return HttpResponse.json(
        { error: 'não é possível revogar o papel de staff de um administrador geral' },
        { status: 403 },
      )
    }
    if (target.subRoles.includes('head_coach')) {
      return HttpResponse.json(
        { error: 'não é possível revogar o único head coach do time; transfira o cargo antes' },
        { status: 409 },
      )
    }
    const user: User = {
      id: target.id,
      email: target.email,
      name: target.name,
      phone: null,
      role: 'jogador',
      approvalState: 'ativo',
      isAdmin: false,
      subRoles: [],
      positions: [],
      units: [],
      rosterStatus: 'disponivel',
      rosterNote: null,
      expectedReturnAt: null,
      unavailabilityType: null,
      unavailabilityReason: null,
    }
    return HttpResponse.json({ user })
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
        if (match[1] < todayInTeamTimezone()) {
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
