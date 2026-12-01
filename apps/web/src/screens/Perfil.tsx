import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { api, type PasskeyItem } from '../api/client'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { RosterStatusBadge } from '../components/RosterStatusBadge'
import { startPasskeyRegistration } from '../lib/webauthn'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardTitle,
  FieldLabel,
  SectionHeading,
} from '../components/ui'

export function Perfil() {
  const { state, logout } = useAuth()
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([])
  const [passkeyMessage, setPasskeyMessage] = useState<{ type: 'status' | 'alert'; text: string } | null>(null)
  const [passkeyLoading, setPasskeyLoading] = useState(false)

  useEffect(() => {
    async function loadPasskeys() {
      try {
        const { passkeys: list } = await api.auth.listPasskeys()
        setPasskeys(list)
      } catch {
        // Tratamos silenciosamente: a lista pode estar vazia nos mocks padrão.
      }
    }
    if (state.status === 'authenticated') {
      void loadPasskeys()
    }
  }, [state.status])

  async function handleRegisterPasskey() {
    setPasskeyLoading(true)
    setPasskeyMessage(null)
    try {
      const { options } = await api.auth.getPasskeyRegisterOptions()
      const credential = await startPasskeyRegistration(options)
      const { passkey } = await api.auth.verifyPasskeyRegistration({
        credential,
        deviceName: 'Passkey neste aparelho',
      })
      setPasskeys((prev) => [...prev, passkey])
      setPasskeyMessage({ type: 'status', text: 'Passkey ativada neste aparelho.' })
    } catch (err) {
      const message =
        err instanceof Error && (err.name === 'NotAllowedError' || err.name === 'AbortError')
          ? 'Autenticação com Passkey cancelada.'
          : err instanceof Error
            ? err.message
            : 'Não foi possível ativar a Passkey.'
      setPasskeyMessage({ type: 'alert', text: message })
    } finally {
      setPasskeyLoading(false)
    }
  }

  async function handleDeletePasskey(id: string) {
    try {
      await api.auth.deletePasskey(id)
      setPasskeys((prev) => prev.filter((p) => p.id !== id))
      setPasskeyMessage({ type: 'status', text: 'Passkey removida.' })
    } catch (err) {
      setPasskeyMessage({
        type: 'alert',
        text: err instanceof Error ? err.message : 'Não foi possível remover a Passkey.',
      })
    }
  }

  async function handleLogout() {
    await logout()
  }

  if (state.status === 'loading') {
    return <LoadingState label="Carregando perfil" />
  }

  if (state.status === 'error') {
    return <ErrorState message={state.error} onRetry={() => window.location.reload()} />
  }

  const user = state.status === 'authenticated' ? state.user : null

  return (
    <section aria-labelledby="perfil-title" className="stack-md">
      <SectionHeading title="Perfil" />

      <div className="grid-2col">
        <div className="stack-md">
          <Card>
            <CardTitle>Identidade e Papel</CardTitle>
            <CardContent className="stack-sm" style={{ marginTop: 'var(--space-3)' }}>
              <div>
                <FieldLabel>Nome:</FieldLabel>{' '}
                <span>{user?.name || 'Não informado'}</span>
              </div>
              <div>
                <FieldLabel>E-mail:</FieldLabel>{' '}
                <span>{user?.email}</span>
                <Badge variant="available" style={{ marginLeft: 'var(--space-2)' }}>
                  Confirmado
                </Badge>
              </div>
              <div>
                <FieldLabel>Papel:</FieldLabel>{' '}
                <span>{user?.role === 'staff' ? 'Staff' : 'Jogador'}</span>
              </div>
              {user?.subRoles && user.subRoles.length > 0 && (
                <div>
                  <FieldLabel>Subpapéis:</FieldLabel>{' '}
                  <span>{user.subRoles.join(', ')}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {user?.role === 'jogador' && (
            <Card>
              <CardTitle>Meu Status do Elenco</CardTitle>
              <CardContent style={{ marginTop: 'var(--space-3)' }}>
                <RosterStatusBadge status="disponivel" />
                <p className="form-hint" style={{ marginTop: 'var(--space-2)' }}>
                  Seu status do elenco é atualizado pelo staff. Caso precise comunicar uma lesão ou
                  mudança cadastral, fale com o staff abaixo.
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="stack-md">
          <Card>
            <CardTitle>Acesso rápido (Passkey)</CardTitle>
            <CardDescription style={{ marginTop: 'var(--space-2)' }}>
              Use biometria ou chave de segurança para entrar sem senha.
            </CardDescription>
            <CardContent className="stack-sm" style={{ marginTop: 'var(--space-3)' }}>
              {passkeyMessage && (
                <p
                  role={passkeyMessage.type === 'alert' ? 'alert' : 'status'}
                  className={
                    passkeyMessage.type === 'alert'
                      ? 'auth-resend-status auth-resend-status--error'
                      : 'auth-resend-status auth-resend-status--success'
                  }
                >
                  {passkeyMessage.text}
                </p>
              )}
              <Button
                variant="secondary"
                onClick={() => void handleRegisterPasskey()}
                loading={passkeyLoading}
                loadingLabel="Ativando Passkey..."
              >
                Ativar Passkey neste aparelho
              </Button>
              {passkeys.length > 0 && (
                <ul className="stack-sm" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {passkeys.map((passkey) => (
                    <li
                      key={passkey.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 'var(--space-2)',
                      }}
                    >
                      <span>{passkey.deviceName || 'Passkey'}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeletePasskey(passkey.id)}
                      >
                        Remover
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardTitle>Sessão e Privacidade</CardTitle>
            <CardDescription style={{ marginTop: 'var(--space-2)' }}>
              Você permanece conectado entre visitas neste aparelho.
            </CardDescription>
            <CardContent style={{ marginTop: 'var(--space-3)' }}>
              <Button variant="secondary" onClick={handleLogout}>
                Sair da conta
              </Button>
            </CardContent>
          </Card>

          <Card variant="danger">
            <CardTitle>Zona de Perigo</CardTitle>
            <CardDescription style={{ marginTop: 'var(--space-2)' }}>
              A exclusão da conta é irreversível.
            </CardDescription>
            <CardContent style={{ marginTop: 'var(--space-3)' }}>
              <Button variant="destructive">Apagar minha conta</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}
