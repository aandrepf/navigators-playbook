import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import {
  DEFAULT_APPEARANCE,
  getContrastForeground,
  isValidHexColor,
  normalizeHexColor,
  useAppearance,
  type ThemeMode,
} from '../hooks/useAppearance'
import { api, type PasskeyItem } from '../api/client'
import { formatReturnDate } from '../lib/formatDate'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { RosterStatusBadge } from '../components/RosterStatusBadge'
import { UnitBadge } from '../components/UnitBadge'
import {
  CheckIcon,
  ChevronRightIcon,
  InfoIcon,
  NavigatorsMark,
  ThemeModeIcon,
} from '../components/NavIcons'
import { useProfileMenu } from '../components/ProfileMenuContext'
import { startPasskeyRegistration } from '../lib/webauthn'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardTitle,
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
  Input,
  SectionHeading,
} from '../components/ui'

type ProfileSection = 'perfil' | 'aparencia'

const OFFENSE_POSITIONS = ['QB', 'RB', 'FB', 'WR', 'TE', 'OL'] as const
const DEFENSE_POSITIONS = ['DL', 'LB', 'CB', 'S'] as const

const SUBROLE_LABELS: Record<string, string> = {
  head_coach: 'Head Coach',
  coordenador_ofensivo: 'Coordenador Ofensivo',
  coordenador_defensivo: 'Coordenador Defensivo',
  coordenador_special_teams: 'Coordenador de Special Teams',
}

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeMode; label: string }> = [
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Sistema' },
  { value: 'dark', label: 'Dark' },
]

const THEME_LABELS: Record<ThemeMode, string> = {
  light: 'Light',
  system: 'Sistema',
  dark: 'Dark',
}

export function Perfil() {
  const { state, logout, updatePositions } = useAuth()
  const { preferences, saveAppearance, resetAppearance } = useAppearance()
  const { isOpen: isMobileMenuOpen, setOpen: setMobileMenuOpen } = useProfileMenu()

  const [activeSection, setActiveSection] = useState<ProfileSection>('perfil')

  // Passkeys
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([])
  const [passkeyMessage, setPasskeyMessage] = useState<{
    type: 'status' | 'alert'
    text: string
  } | null>(null)
  const [passkeyLoading, setPasskeyLoading] = useState(false)

  // Posições em campo (null = deriva das posições atuais do usuário)
  const [draftPositions, setDraftPositions] = useState<string[] | null>(null)
  const [positionsSaving, setPositionsSaving] = useState(false)
  const [positionMessage, setPositionMessage] = useState<{
    type: 'status' | 'alert'
    text: string
  } | null>(null)

  // Aparência (draft local antes de Guardar)
  const [draftThemeMode, setDraftThemeMode] = useState<ThemeMode>(preferences.themeMode)
  const [draftPrimary, setDraftPrimary] = useState<string>(preferences.clubPrimary)
  const [draftSecondary, setDraftSecondary] = useState<string>(preferences.clubSecondary)
  const [lastValidPrimary, setLastValidPrimary] = useState<string>(preferences.clubPrimary)
  const [lastValidSecondary, setLastValidSecondary] = useState<string>(preferences.clubSecondary)
  const [primaryInvalid, setPrimaryInvalid] = useState(false)
  const [secondaryInvalid, setSecondaryInvalid] = useState(false)
  const [appearanceMessage, setAppearanceMessage] = useState<{
    type: 'status' | 'alert'
    text: string
  } | null>(null)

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

  function handleSelectSection(section: ProfileSection, scrollTargetId?: string) {
    setActiveSection(section)
    setMobileMenuOpen(false)
    if (section === 'aparencia') {
      setDraftThemeMode(preferences.themeMode)
      setDraftPrimary(preferences.clubPrimary)
      setDraftSecondary(preferences.clubSecondary)
      setLastValidPrimary(preferences.clubPrimary)
      setLastValidSecondary(preferences.clubSecondary)
      setPrimaryInvalid(false)
      setSecondaryInvalid(false)
      setAppearanceMessage(null)
    }
    if (scrollTargetId && typeof document !== 'undefined') {
      requestAnimationFrame(() => {
        const target = document.getElementById(scrollTargetId)
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      })
    }
  }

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
    setMobileMenuOpen(false)
    await logout()
  }

  if (state.status === 'loading') {
    return <LoadingState label="Carregando perfil" />
  }

  if (state.status === 'error') {
    return <ErrorState message={state.error} onRetry={() => window.location.reload()} />
  }

  const user = state.status === 'authenticated' ? state.user : null
  const currentUserPositions = user ? user.positions.map((item) => item.position) : []
  const selectedPositions = draftPositions ?? currentUserPositions

  function handleTogglePosition(position: string) {
    setPositionMessage(null)
    const next = selectedPositions.includes(position)
      ? selectedPositions.filter((item) => item !== position)
      : [...selectedPositions, position]
    setDraftPositions(next)
  }

  async function handleSavePositions() {
    if (selectedPositions.length === 0) {
      setPositionMessage({
        type: 'alert',
        text: 'Escolha ao menos uma posição antes de salvar.',
      })
      return
    }

    setPositionsSaving(true)
    setPositionMessage(null)
    try {
      await updatePositions(selectedPositions)
      setDraftPositions(null)
      setPositionMessage({
        type: 'status',
        text: 'Suas posições foram atualizadas.',
      })
    } catch (err) {
      setPositionMessage({
        type: 'alert',
        text:
          err instanceof Error ? err.message : 'Não foi possível atualizar suas posições.',
      })
    } finally {
      setPositionsSaving(false)
    }
  }

  function handlePrimaryHexChange(value: string) {
    setDraftPrimary(value)
    setAppearanceMessage(null)
    if (isValidHexColor(value)) {
      setLastValidPrimary(normalizeHexColor(value))
      setPrimaryInvalid(false)
    }
  }

  function handlePrimaryPickerChange(value: string) {
    const normalized = normalizeHexColor(value)
    setDraftPrimary(normalized)
    setLastValidPrimary(normalized)
    setPrimaryInvalid(false)
    setAppearanceMessage(null)
  }

  function handleSecondaryHexChange(value: string) {
    setDraftSecondary(value)
    setAppearanceMessage(null)
    if (isValidHexColor(value)) {
      setLastValidSecondary(normalizeHexColor(value))
      setSecondaryInvalid(false)
    }
  }

  function handleSecondaryPickerChange(value: string) {
    const normalized = normalizeHexColor(value)
    setDraftSecondary(normalized)
    setLastValidSecondary(normalized)
    setSecondaryInvalid(false)
    setAppearanceMessage(null)
  }

  function handleSaveAppearance() {
    const primaryOk = isValidHexColor(draftPrimary)
    const secondaryOk = isValidHexColor(draftSecondary)
    setPrimaryInvalid(!primaryOk)
    setSecondaryInvalid(!secondaryOk)

    if (!primaryOk || !secondaryOk) {
      setAppearanceMessage(null)
      return
    }

    const saved = saveAppearance({
      themeMode: draftThemeMode,
      clubPrimary: draftPrimary,
      clubSecondary: draftSecondary,
    })
    setDraftPrimary(saved.clubPrimary)
    setDraftSecondary(saved.clubSecondary)
    setLastValidPrimary(saved.clubPrimary)
    setLastValidSecondary(saved.clubSecondary)
    setAppearanceMessage({
      type: 'status',
      text: 'Preferências de aparência salvas.',
    })
  }

  function handleResetAppearance() {
    const restored = resetAppearance()
    setDraftThemeMode(restored.themeMode)
    setDraftPrimary(restored.clubPrimary)
    setDraftSecondary(restored.clubSecondary)
    setLastValidPrimary(restored.clubPrimary)
    setLastValidSecondary(restored.clubSecondary)
    setPrimaryInvalid(false)
    setSecondaryInvalid(false)
    setAppearanceMessage({
      type: 'status',
      text: 'Preferências de aparência salvas.',
    })
  }

  const subRolesLabel = user?.subRoles.map((role) => SUBROLE_LABELS[role] ?? role).join(', ')
  const previewPrimary = isValidHexColor(draftPrimary)
    ? normalizeHexColor(draftPrimary)
    : lastValidPrimary
  const previewSecondary = isValidHexColor(draftSecondary)
    ? normalizeHexColor(draftSecondary)
    : lastValidSecondary
  const previewPrimaryFg = getContrastForeground(previewPrimary)
  const previewSecondaryFg = getContrastForeground(previewSecondary)

  const contentAreaClass = isMobileMenuOpen
    ? 'profile-content-area profile-content-area--hidden-mobile'
    : 'profile-content-area'

  return (
    <section
      aria-label={activeSection === 'perfil' ? 'Meu Perfil' : 'Aparência'}
      className="profile-shell"
    >
      {/* Mobile Drill-Down Menu (Figma M2-Menu 2:2791, full-width, without BottomNav) */}
      {isMobileMenuOpen && (
        <nav
          className="profile-mobile-menu"
          data-slot="profile-mobile-menu"
          aria-label="Menu da conta"
        >
          <div className="fullwidth-menu-section">
            <p className="fullwidth-menu-header">Perfil</p>
            <button
              type="button"
              className="fullwidth-menu-row"
              aria-current={activeSection === 'perfil' ? 'true' : undefined}
              onClick={() => handleSelectSection('perfil')}
            >
              <span>Meu Perfil</span>
              <ChevronRightIcon size={18} />
            </button>
            {user?.role === 'jogador' && (
              <button
                type="button"
                className="fullwidth-menu-row"
                onClick={() => handleSelectSection('perfil', 'perfil-posicoes')}
              >
                <span>Posições em campo</span>
                <ChevronRightIcon size={18} />
              </button>
            )}
            <button
              type="button"
              className="fullwidth-menu-row"
              aria-current={activeSection === 'aparencia' ? 'true' : undefined}
              onClick={() => handleSelectSection('aparencia')}
            >
              <span>Aparência</span>
              <span className="fullwidth-menu-row__meta">
                <span>{THEME_LABELS[preferences.themeMode]}</span>
                <ChevronRightIcon size={18} />
              </span>
            </button>
          </div>

          <div className="fullwidth-menu-section">
            <p className="fullwidth-menu-header">Segurança &amp; Acesso Rápido</p>
            <button
              type="button"
              className="fullwidth-menu-row"
              onClick={() => handleSelectSection('perfil', 'perfil-passkeys')}
            >
              <span>Passkeys (Biometria)</span>
              <span className="fullwidth-menu-row__meta">
                <span>
                  {passkeys.length > 0 ? `${passkeys.length} ativa(s)` : 'Configurar'}
                </span>
                <ChevronRightIcon size={18} />
              </span>
            </button>
          </div>

          <div className="fullwidth-menu-section">
            <p className="fullwidth-menu-header">Conta</p>
            <button
              type="button"
              className="fullwidth-menu-row"
              onClick={() => void handleLogout()}
            >
              <span>Sair da conta</span>
              <ChevronRightIcon size={18} />
            </button>
            <button
              type="button"
              className="fullwidth-menu-row fullwidth-menu-row--danger"
              onClick={() => handleSelectSection('perfil', 'perfil-conta')}
            >
              <span>Apagar minha conta</span>
              <ChevronRightIcon size={18} />
            </button>
          </div>
        </nav>
      )}

      {/* Desktop AccountSubSidebar (250px in-flow, Figma D2/D3) */}
      <aside className="account-sub-sidebar" aria-label="Sub-navegação de conta">
        <div>
          <p className="account-sub-sidebar__group-title">Perfil</p>
          <div
            className="account-sub-sidebar__list"
            role="tablist"
            aria-label="Seções do Perfil"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'perfil'}
              className="account-sub-nav-item"
              onClick={() => handleSelectSection('perfil')}
            >
              Meu Perfil
            </button>
            {user?.role === 'jogador' && (
              <button
                type="button"
                className="account-sub-nav-item"
                onClick={() => handleSelectSection('perfil', 'perfil-posicoes')}
              >
                Posições em campo
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'aparencia'}
              className="account-sub-nav-item"
              onClick={() => handleSelectSection('aparencia')}
            >
              Aparência
            </button>
          </div>
        </div>

        <div>
          <p className="account-sub-sidebar__group-title">Segurança &amp; Acesso Rápido</p>
          <div className="account-sub-sidebar__list">
            <button
              type="button"
              className="account-sub-nav-item"
              onClick={() => handleSelectSection('perfil', 'perfil-passkeys')}
            >
              Passkeys (Biometria)
            </button>
          </div>
        </div>

        <div>
          <p className="account-sub-sidebar__group-title">Conta</p>
          <div className="account-sub-sidebar__list">
            <button
              type="button"
              className="account-sub-nav-item"
              onClick={() => handleSelectSection('perfil', 'perfil-conta')}
            >
              Sessão e Privacidade
            </button>
            <button
              type="button"
              className="account-sub-nav-item account-sub-nav-item--danger"
              onClick={() => handleSelectSection('perfil', 'perfil-conta')}
            >
              Zona de Perigo
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={contentAreaClass}>
        {activeSection === 'perfil' ? (
          <div className="stack-md">
            <SectionHeading
              id="perfil-title"
              title="Meu Perfil"
              body="Consulte seu registro no elenco e gerencie suas posições e acesso."
            />

            <Card className="profile-main-container" data-testid="profile-main-container">
              <div className="profile-section-block">
                <CardTitle>Dados no elenco</CardTitle>
                <div className="profile-readonly-grid">
                  <div className="profile-readonly-item">
                    <FieldLabel>Nome</FieldLabel>
                    <div className="profile-readonly-value profile-readonly-value--field">
                      {user?.name || 'Não informado'}
                    </div>
                  </div>

                  <div className="profile-readonly-item">
                    <FieldLabel>E-mail</FieldLabel>
                    <div className="profile-readonly-value profile-readonly-value--field">
                      <span>{user?.email}</span>
                      <Badge variant="available">Confirmado</Badge>
                    </div>
                  </div>

                  <div className="profile-readonly-item">
                    <FieldLabel>Papel</FieldLabel>
                    <div className="profile-readonly-value profile-readonly-value--field">
                      <span>{user?.role === 'staff' ? 'Staff' : 'Jogador'}</span>
                      {subRolesLabel && <span>• {subRolesLabel}</span>}
                    </div>
                  </div>

                  {user?.role === 'jogador' && (
                    <div className="profile-readonly-item">
                      <FieldLabel>Status do elenco</FieldLabel>
                      <div className="profile-readonly-value">
                        <RosterStatusBadge
                          status={user.rosterStatus ?? 'disponivel'}
                          returnDate={formatReturnDate(user.expectedReturnAt)}
                        />
                      </div>
                      {user.rosterNote && <p className="roster-row__note">{user.rosterNote}</p>}
                      <FieldHint>
                        Seu status do elenco é atualizado pelo staff e exibido em modo somente
                        leitura.
                      </FieldHint>
                    </div>
                  )}

                  {user?.role === 'jogador' && (
                    <div className="profile-readonly-item">
                      <FieldLabel>Unidades liberadas</FieldLabel>
                      <div className="badge-row">
                        {user.units.length > 0 ? (
                          user.units.map((unit) => <UnitBadge key={unit} unit={unit} />)
                        ) : (
                          <span className="form-hint">Nenhuma unidade liberada ainda.</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {user?.role === 'jogador' && (
                <>
                  <hr className="profile-section-divider" />

                  <div className="profile-section-block" id="perfil-posicoes">
                    <CardTitle>Posições em campo</CardTitle>

                    {user.positions.length === 0 ? (
                      <div className="profile-callout" role="note">
                        <InfoIcon size={18} className="profile-callout__icon" />
                        <div>
                          <p className="profile-callout__title">Complete suas posições em campo</p>
                          <p className="profile-callout__body">
                            Você ainda não tem posições cadastradas. Selecione pelo menos uma
                            posição abaixo e clique em Guardar para personalizar seu playbook.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="badge-row" aria-label="Status de validação das posições">
                        {user.positions.map((item) => (
                          <Badge
                            key={`${item.unit}-${item.position}`}
                            variant={
                              item.approvalState === 'aprovada' ? 'available' : 'unavailable'
                            }
                            className={
                              item.approvalState === 'aprovada'
                                ? 'position-pill--approved'
                                : 'position-pill--pending'
                            }
                          >
                            {item.approvalState === 'aprovada'
                              ? `${item.position} — Aprovada`
                              : `${item.position} — Aguardando validação`}
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="position-unit-group">
                      <span className="position-unit-group__label">Ofensiva</span>
                      <div className="position-toggle-grid">
                        {OFFENSE_POSITIONS.map((pos) => {
                          const pressed = selectedPositions.includes(pos)
                          return (
                            <Button
                              key={pos}
                              variant="outline"
                              size="sm"
                              className="position-toggle"
                              aria-pressed={pressed}
                              onClick={() => handleTogglePosition(pos)}
                            >
                              {pressed && <CheckIcon size={14} />}
                              {pos}
                            </Button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="position-unit-group">
                      <span className="position-unit-group__label">Defesa</span>
                      <div className="position-toggle-grid">
                        {DEFENSE_POSITIONS.map((pos) => {
                          const pressed = selectedPositions.includes(pos)
                          return (
                            <Button
                              key={pos}
                              variant="outline"
                              size="sm"
                              className="position-toggle"
                              aria-pressed={pressed}
                              onClick={() => handleTogglePosition(pos)}
                            >
                              {pressed && <CheckIcon size={14} />}
                              {pos}
                            </Button>
                          )
                        })}
                      </div>
                    </div>

                    {positionMessage && (
                      <p
                        role={positionMessage.type === 'alert' ? 'alert' : 'status'}
                        className={
                          positionMessage.type === 'alert'
                            ? 'auth-resend-status auth-resend-status--error'
                            : 'auth-resend-status auth-resend-status--success'
                        }
                      >
                        {positionMessage.text}
                      </p>
                    )}
                  </div>
                </>
              )}
            </Card>

            {/* ProfileExternalSaveRow fora e abaixo do ProfileMainContainer */}
            {user?.role === 'jogador' && (
              <div className="profile-external-save-row" data-slot="profile-external-save-row">
                <Button
                  variant="default"
                  onClick={() => void handleSavePositions()}
                  loading={positionsSaving}
                  loadingLabel="Salvando posições..."
                >
                  Guardar
                </Button>
              </div>
            )}

            <div className="grid-2col">
              <Card id="perfil-passkeys">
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

              <div className="stack-md" id="perfil-conta">
                <Card>
                  <CardTitle>Sessão e Privacidade</CardTitle>
                  <CardDescription style={{ marginTop: 'var(--space-2)' }}>
                    Você permanece conectado entre visitas neste aparelho.
                  </CardDescription>
                  <CardContent style={{ marginTop: 'var(--space-3)' }}>
                    <Button variant="secondary" onClick={() => void handleLogout()}>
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
          </div>
        ) : (
          <div className="stack-md">
            <SectionHeading
              id="aparencia-title"
              title="Aparência"
              body="Personalize o modo claro/escuro e as cores do clube neste aparelho."
            />

            <Card className="profile-main-container" data-testid="appearance-main-container">
              <div className="profile-section-block">
                <CardTitle>Modo de cor</CardTitle>
                <div className="theme-segmented" role="radiogroup" aria-label="Modo de cor">
                  {THEME_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={draftThemeMode === option.value}
                      className="theme-segmented__option"
                      onClick={() => {
                        setDraftThemeMode(option.value)
                        setAppearanceMessage(null)
                      }}
                    >
                      <ThemeModeIcon mode={option.value} size={20} />
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <hr className="profile-section-divider" />

              <div className="profile-section-block">
                <CardTitle>Cor do clube</CardTitle>
                <div className="color-picker-grid">
                  <Field>
                    <FieldLabel htmlFor="club-primary-hex">Cor Primária</FieldLabel>
                    <div className="color-picker-field__row">
                      <input
                        type="color"
                        className="color-picker-swatch"
                        aria-label="Selecionar Cor Primária"
                        value={previewPrimary}
                        onChange={(event) => handlePrimaryPickerChange(event.target.value)}
                      />
                      <Input
                        id="club-primary-hex"
                        aria-label="Cor Primária HEX"
                        value={draftPrimary}
                        error={primaryInvalid}
                        placeholder={DEFAULT_APPEARANCE.clubPrimary}
                        onChange={(event) => handlePrimaryHexChange(event.target.value)}
                      />
                    </div>
                    <FieldHint>Botões principais, aba ativa e marca Navigators.</FieldHint>
                    {primaryInvalid && (
                      <FieldError>Informe uma cor hexadecimal válida no formato #RRGGBB.</FieldError>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="club-secondary-hex">Cor Secundária</FieldLabel>
                    <div className="color-picker-field__row">
                      <input
                        type="color"
                        className="color-picker-swatch"
                        aria-label="Selecionar Cor Secundária"
                        value={previewSecondary}
                        onChange={(event) => handleSecondaryPickerChange(event.target.value)}
                      />
                      <Input
                        id="club-secondary-hex"
                        aria-label="Cor Secundária HEX"
                        value={draftSecondary}
                        error={secondaryInvalid}
                        placeholder={DEFAULT_APPEARANCE.clubSecondary}
                        onChange={(event) => handleSecondaryHexChange(event.target.value)}
                      />
                    </div>
                    <FieldHint>Destaques e acentos visuais do clube.</FieldHint>
                    {secondaryInvalid && (
                      <FieldError>Informe uma cor hexadecimal válida no formato #RRGGBB.</FieldError>
                    )}
                  </Field>
                </div>

                <FieldHint>
                  Nesta versão, as cores do clube e o tema ficam salvos localmente neste aparelho.
                </FieldHint>
              </div>

              <hr className="profile-section-divider" />

              <div className="profile-section-block">
                <CardTitle>Pré-visualização</CardTitle>
                <div className="appearance-preview" data-slot="appearance-preview">
                  <div className="appearance-preview__header">
                    <div className="appearance-preview__brand">
                      <NavigatorsMark
                        style={{
                          backgroundColor: previewPrimary,
                          color: previewPrimaryFg,
                        }}
                      />
                      <span>Navigators</span>
                    </div>
                    <span
                      className="appearance-preview__secondary-pill"
                      style={{
                        backgroundColor: previewSecondary,
                        color: previewSecondaryFg,
                      }}
                    >
                      Destaque do clube
                    </span>
                  </div>

                  <div className="appearance-preview__actions">
                    <span
                      className="appearance-preview__primary-btn"
                      style={{
                        backgroundColor: previewPrimary,
                        color: previewPrimaryFg,
                      }}
                    >
                      Botão primário
                    </span>
                  </div>
                </div>

                {appearanceMessage && (
                  <p
                    role={appearanceMessage.type === 'alert' ? 'alert' : 'status'}
                    className={
                      appearanceMessage.type === 'alert'
                        ? 'auth-resend-status auth-resend-status--error'
                        : 'auth-resend-status auth-resend-status--success'
                    }
                  >
                    {appearanceMessage.text}
                  </p>
                )}
              </div>
            </Card>

            {/* ProfileExternalSaveRow fora do card */}
            <div className="profile-external-save-row" data-slot="profile-external-save-row">
              <button
                type="button"
                className="profile-link-action"
                onClick={handleResetAppearance}
              >
                Restaurar padrão
              </button>
              <Button variant="default" onClick={handleSaveAppearance}>
                Guardar
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
