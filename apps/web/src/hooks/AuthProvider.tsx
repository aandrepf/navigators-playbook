import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { api, type User, ApiClientError } from '../api/client'
import { AuthContext } from './useAuth'

export type AuthState =
  | { status: 'loading' }
  | { status: 'authenticated'; user: User }
  | { status: 'unauthenticated' }
  | { status: 'error'; error: string }

export type AuthContextValue = {
  state: AuthState
  refresh: () => Promise<void>
  loginWithEmail: (payload: {
    email: string
    code: string
    teamCode: string
    name?: string
    phone?: string | null
    role: 'jogador' | 'staff'
    positions?: string[]
  }) => Promise<User>
  completeGoogleOnboarding: (payload: {
    teamCode: string
    name?: string
    phone?: string | null
    role: 'jogador' | 'staff'
    positions?: string[]
  }) => Promise<User>
  loginWithPasskey: (credential: unknown) => Promise<User>
  requestEmailCode: (email: string) => Promise<void>
  updatePositions: (positions: string[]) => Promise<User>
  updatePhone: (phone: string | null) => Promise<User>
  reportUnavailability: (reason: string) => Promise<User>
  logout: () => Promise<void>
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  const refresh = useCallback(async () => {
    try {
      const { user } = await api.auth.getSession()
      setState({ status: 'authenticated', user })
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setState({ status: 'unauthenticated' })
      } else {
        setState({
          status: 'error',
          error:
            error instanceof ApiClientError
              ? `Não foi possível verificar a sessão: ${error.message}.`
              : 'Não foi possível verificar a sessão.',
        })
      }
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const requestEmailCode = useCallback(async (email: string) => {
    await api.auth.requestEmailCode(email)
  }, [])

  const loginWithEmail = useCallback(
    async (payload: Parameters<AuthContextValue['loginWithEmail']>[0]) => {
      const { user } = await api.auth.verifyEmailCode(payload)
      setState({ status: 'authenticated', user })
      return user
    },
    [],
  )

  const completeGoogleOnboarding = useCallback(
    async (payload: Parameters<AuthContextValue['completeGoogleOnboarding']>[0]) => {
      const { user } = await api.auth.completeGoogleOnboarding(payload)
      setState({ status: 'authenticated', user })
      return user
    },
    [],
  )

  const loginWithPasskey = useCallback(
    async (credential: unknown) => {
      const { user } = await api.auth.verifyPasskeyLogin({ credential })
      setState({ status: 'authenticated', user })
      return user
    },
    [],
  )

  const updatePositions = useCallback(async (positions: string[]) => {
    const { user } = await api.me.updatePositions(positions)
    setState({ status: 'authenticated', user })
    return user
  }, [])

  const updatePhone = useCallback(async (phone: string | null) => {
    const { user } = await api.me.updatePhone(phone)
    setState({ status: 'authenticated', user })
    return user
  }, [])

  const reportUnavailability = useCallback(async (reason: string) => {
    const { user } = await api.me.reportUnavailability(reason)
    setState({ status: 'authenticated', user })
    return user
  }, [])

  const logout = useCallback(async () => {
    await api.auth.logout()
    setState({ status: 'unauthenticated' })
  }, [])

  const value = useMemo(
    () => ({
      state,
      refresh,
      loginWithEmail,
      completeGoogleOnboarding,
      loginWithPasskey,
      requestEmailCode,
      updatePositions,
      updatePhone,
      reportUnavailability,
      logout,
    }),
    [
      state,
      refresh,
      loginWithEmail,
      completeGoogleOnboarding,
      loginWithPasskey,
      requestEmailCode,
      updatePositions,
      updatePhone,
      reportUnavailability,
      logout,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
