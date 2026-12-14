/**
 * Cliente HTTP único do SnapIn.
 *
 * Único lugar do frontend que conhece URLs, métodos e formato de erro da API.
 * Todas as chamadas são relative ao mesmo origin pois o backend serve o
 * frontend e usa cookie de sessão httpOnly.
 */

export type ApiError = {
  error: string
  field?: string
}

export type RosterStatus = 'disponivel' | 'indisponivel' | 'lesionado' | 'reformado'

export type UnavailabilityType = 'justificada' | 'injustificada'

export type UnavailabilityTypeFilter = UnavailabilityType | 'pendente'

export type PlayerPosition = {
  unit: 'ofensiva' | 'defesa' | 'special_teams'
  position: string
  approvalState: 'pendente' | 'aprovada'
}

export type StaffSubrole =
  | 'head_coach'
  | 'coordenador_ofensivo'
  | 'coordenador_defensivo'
  | 'coordenador_special_teams'

export type StaffMember = {
  id: string
  email: string
  name: string | null
  isAdmin: boolean
  subRoles: StaffSubrole[]
  createdAt: string
}

export type User = {
  id: string
  email: string
  name: string | null
  phone: string | null
  role: 'jogador' | 'staff'
  approvalState: 'ativo' | 'pendente' | 'recusado'
  isAdmin: boolean
  subRoles: StaffSubrole[]
  positions: PlayerPosition[]
  units: Array<'ofensiva' | 'defesa' | 'special_teams'>
  rosterStatus: RosterStatus | null
  rosterNote: string | null
  expectedReturnAt: string | null
  unavailabilityType: UnavailabilityType | null
  unavailabilityReason: string | null
}

export type RosterPlayer = {
  id: string
  userId: string
  name: string | null
  email: string
  rosterStatus: RosterStatus
  note: string | null
  expectedReturnAt: string | null
  unavailabilityType: UnavailabilityType | null
  unavailabilityReason: string | null
  positions: PlayerPosition[]
  units: Array<'ofensiva' | 'defesa' | 'special_teams'>
}

export type UpdateRosterStatusPayload = {
  rosterStatus: RosterStatus
  unavailabilityType?: UnavailabilityType | null
  unavailabilityReason?: string | null
  expectedUnavailabilityReason?: string | null
  expectedReturnAt?: string | null
  note?: string | null
}

export type PendingStaff = {
  id: string
  email: string
  name: string | null
  createdAt: string
}

export type PasskeyItem = {
  id: string
  deviceName: string | null
  createdAt: string
  lastUsedAt: string | null
}

const API_BASE = ''

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  let fetchBody: BodyInit | undefined
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    fetchBody = JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: fetchBody,
    credentials: 'same-origin',
  })

  if (response.status === 204) {
    return undefined as T
  }

  const data = (await response.json().catch(() => ({}))) as T | ApiError

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && 'error' in data && data.error) ||
      `Erro ${response.status}`
    throw new ApiClientError(message, response.status)
  }

  return data as T
}

export class ApiClientError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
  }
}

export const api = {
  auth: {
    requestEmailCode: (email: string) =>
      request<{ ok: true }>('POST', '/auth/email/request', { email }),

    verifyEmailCode: (payload: {
      email: string
      code: string
      teamCode: string
      name?: string
      phone?: string | null
      role: 'jogador' | 'staff'
      positions?: string[]
    }) => request<{ user: User }>('POST', '/auth/email/verify', payload),

    getSession: () => request<{ user: User }>('GET', '/auth/session'),

    logout: () => request<void>('POST', '/auth/logout'),

    checkGoogleLogin: async (forceError?: string | null) => {
      const query = forceError ? `?forceError=${forceError}` : ''
      const response = await fetch(`${API_BASE}/auth/google${query}`, {
        method: 'GET',
        redirect: 'manual',
        credentials: 'same-origin',
      })
      if (response.status === 503) {
        const data = (await response.json().catch(() => ({}))) as ApiError
        throw new ApiClientError(data.error || 'Login com Google não configurado', 503)
      }
      return response
    },

    getGooglePending: () =>
      request<{
        pending: { email: string; name: string | null; teamCode: string; teamName: string }
      }>('GET', '/auth/google/pending'),

    completeGoogleOnboarding: (payload: {
      teamCode: string
      name?: string
      phone?: string | null
      role: 'jogador' | 'staff'
      positions?: string[]
    }) => request<{ user: User }>('POST', '/auth/google/complete', payload),

    listPasskeys: () => request<{ passkeys: PasskeyItem[] }>('GET', '/auth/passkey'),

    getPasskeyRegisterOptions: () =>
      request<{ options: Record<string, unknown> }>('POST', '/auth/passkey/register/options'),

    verifyPasskeyRegistration: (payload: { credential: unknown; deviceName?: string }) =>
      request<{ passkey: PasskeyItem }>('POST', '/auth/passkey/register/verify', payload),

    deletePasskey: (id: string) =>
      request<void>('DELETE', `/auth/passkey/${encodeURIComponent(id)}`),

    getPasskeyLoginOptions: () =>
      request<{ options: Record<string, unknown> }>('POST', '/auth/passkey/login/options'),

    verifyPasskeyLogin: (payload: { credential: unknown }) =>
      request<{ user: User }>('POST', '/auth/passkey/login/verify', payload),
  },

  staff: {
    list: () => request<{ staff: StaffMember[] }>('GET', '/staff'),

    listPending: () => request<{ staff: PendingStaff[] }>('GET', '/staff/pending'),

    approve: (userId: string) =>
      request<{ member: StaffMember }>('POST', `/staff/${encodeURIComponent(userId)}/approve`),

    reject: (userId: string) =>
      request<{ user: User }>('POST', `/staff/${encodeURIComponent(userId)}/reject`),

    updateSubRoles: (userId: string, subRoles: StaffSubrole[]) =>
      request<{ member: StaffMember }>(
        'PUT',
        `/staff/${encodeURIComponent(userId)}/subroles`,
        { subRoles },
      ),

    transferHeadCoach: (userId: string) =>
      request<{ headCoach: StaffMember; previousHeadCoach: StaffMember | null }>(
        'POST',
        `/staff/${encodeURIComponent(userId)}/transfer-head-coach`,
      ),

    revoke: (userId: string) =>
      request<{ user: User }>('POST', `/staff/${encodeURIComponent(userId)}/revoke`),
  },

  roster: {
    list: (filters?: {
      search?: string
      unit?: string
      position?: string
      status?: string
      unavailabilityType?: UnavailabilityTypeFilter
    }) => {
      const params = new URLSearchParams()
      if (filters?.search?.trim()) {
        params.set('search', filters.search.trim())
      }
      if (filters?.unit) {
        params.set('unit', filters.unit)
      }
      if (filters?.position) {
        params.set('position', filters.position)
      }
      if (filters?.status) {
        params.set('status', filters.status)
      }
      if (filters?.unavailabilityType) {
        params.set('unavailabilityType', filters.unavailabilityType)
      }
      const query = params.toString()
      return request<{ players: RosterPlayer[] }>('GET', query ? `/roster?${query}` : '/roster')
    },

    updateStatus: (playerId: string, payload: UpdateRosterStatusPayload) =>
      request<{ player: RosterPlayer }>(
        'PATCH',
        `/roster/${encodeURIComponent(playerId)}/status`,
        payload,
      ),
  },

  me: {
    updatePositions: (positions: string[]) =>
      request<{ user: User }>('PUT', '/me/positions', { positions }),

    updatePhone: (phone: string | null) =>
      request<{ user: User }>('PUT', '/me/phone', { phone }),

    reportUnavailability: (reason: string) =>
      request<{ user: User }>('PUT', '/me/unavailability', { reason }),
  },
}
