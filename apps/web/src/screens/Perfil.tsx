import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import {
  DEFAULT_APPEARANCE,
  getContrastForeground,
  isValidHexColor,
  normalizeHexColor,
  useAppearance,
  type TextSize,
  type ThemeMode,
} from '../hooks/useAppearance'
import { ApiClientError, api, type PasskeyItem } from '../api/client'
import {
  composePhoneForSave,
  detectCountryPrefixInput,
  getPhoneCountry,
  isPhoneCountryCode,
  parseStoredPhone,
  type PhoneCountryCode,
} from '../domain/phoneCountries'
import { formatReturnDate } from '../lib/formatDate'
import { isPendingStaff, isRejectedStaff } from '../lib/permissions'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { DescribedBadge } from '../components/DescribedBadge'
import { RosterStatusBadge } from '../components/RosterStatusBadge'
import { UnitBadge } from '../components/UnitBadge'
import { PhoneCountrySelect } from '../components/PhoneCountrySelect'
import {
  BookOpenIcon,
  CheckIcon,
  ChevronRightIcon,
  LanguageFlagIcon,
  MessageCircleIcon,
  NavigatorsMark,
  PendingClockLabel,
  ThemeModeIcon,
} from '../components/NavIcons'
import { useProfileMenu } from '../components/ProfileMenuContext'
import { startPasskeyRegistration } from '../lib/webauthn'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldHint,
  FieldLabel,
  Input,
  SectionHeading,
  Textarea,
  Tooltip,
} from '../components/ui'

type ProfileSection = 'perfil' | 'aparencia' | 'passkeys' | 'sessao' | 'zona-de-perigo'

const OFFENSE_POSITIONS = ['QB', 'RB', 'FB', 'WR', 'TE', 'OL'] as const
const DEFENSE_POSITIONS = ['DL', 'LB', 'CB', 'S'] as const

const SUBROLE_LABELS: Record<string, string> = {
  head_coach: 'Head Coach',
  coordenador_ofensivo: 'Coordenador Ofensivo',
  coordenador_defensivo: 'Coordenador Defensivo',
  coordenador_special_teams: 'Coordenador de Special Teams',
}

const POSITION_TOOLTIPS: Record<string, string> = {
  QB: 'QB — Quarterback',
  RB: 'RB — Running Back',
  FB: 'FB — Fullback',
  WR: 'WR — Wide Receiver',
  TE: 'TE — Tight End',
  OL: 'OL — Linha Ofensiva',
  DL: 'DL — Linha Defensiva',
  LB: 'LB — Linebacker',
  CB: 'CB — Cornerback',
  S: 'S — Safety',
}

const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: 'pt' | 'en' | 'es'
  label: string
  tooltip: string
}> = [
  { code: 'pt', label: 'PT', tooltip: 'Idioma: Português (Em breve)' },
  { code: 'en', label: 'EN', tooltip: 'Idioma: Inglês (Em breve)' },
  { code: 'es', label: 'ES', tooltip: 'Idioma: Espanhol (Em breve)' },
]

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemeMode
  label: string
  tooltip: string
}> = [
  { value: 'light', label: 'Light', tooltip: 'Tema claro' },
  { value: 'system', label: 'Sistema', tooltip: 'Seguir tema do sistema' },
  { value: 'dark', label: 'Dark', tooltip: 'Tema escuro' },
]

const THEME_LABELS: Record<ThemeMode, string> = {
  light: 'Light',
  system: 'Sistema',
  dark: 'Dark',
}

const TEXT_SIZE_OPTIONS: ReadonlyArray<{
  value: TextSize
  label: string
  glyphClass: string
}> = [
  { value: 'compact', label: 'Compacto', glyphClass: 'appearance-text-size__glyph--compact' },
  { value: 'normal', label: 'Normal', glyphClass: 'appearance-text-size__glyph--normal' },
  { value: 'large', label: 'Grande', glyphClass: 'appearance-text-size__glyph--large' },
  { value: 'xlarge', label: 'Extra grande', glyphClass: 'appearance-text-size__glyph--xlarge' },
]

const TEXT_SIZE_LABELS: Record<TextSize, string> = {
  compact: 'Compacto',
  normal: 'Normal',
  large: 'Grande',
  xlarge: 'Extra grande',
}

const LANGUAGE_REGISTER_OPTIONS: ReadonlyArray<{
  id: 'classica' | 'simples'
  label: string
  tooltip: string
}> = [
  { id: 'classica', label: 'Clássica', tooltip: 'Linguagem clássica (Em breve)' },
  { id: 'simples', label: 'Simples', tooltip: 'Linguagem simples (Em breve)' },
]

const SECTION_ARIA_LABELS: Record<ProfileSection, string> = {
  perfil: 'Meu Perfil',
  aparencia: 'Aparência',
  passkeys: 'Acesso rápido (Passkey)',
  sessao: 'Sessão e Privacidade',
  'zona-de-perigo': 'Zona de Perigo',
}

export function Perfil() {
  const { state, logout, updatePositions, updatePhone, reportUnavailability, refresh } = useAuth()
  const { preferences, updateAppearance } = useAppearance()
  const { isOpen: isMobileMenuOpen, menuState, setOpen: setMobileMenuOpen } = useProfileMenu()

  const [activeSection, setActiveSection] = useState<ProfileSection>('perfil')

  // Telefone (null draft = acompanha user.phone atual)
  const storedPhone = state.status === 'authenticated' ? (state.user.phone ?? null) : null
  const parsedStoredPhone = useMemo(() => parseStoredPhone(storedPhone), [storedPhone])
  const [phoneDraft, setPhoneDraft] = useState<{
    sourcePhone: string | null
    countryCode: PhoneCountryCode
    nationalNumber: string
  } | null>(null)
  const [phoneSaving, setPhoneSaving] = useState(false)
  const [phoneInvalid, setPhoneInvalid] = useState(false)
  const [phoneFeedback, setPhoneFeedback] = useState<{
    type: 'status' | 'alert'
    text: string
  } | null>(null)

  const currentPhoneCountry =
    phoneDraft && phoneDraft.sourcePhone === storedPhone
      ? phoneDraft.countryCode
      : parsedStoredPhone.countryCode
  const currentPhoneNumber =
    phoneDraft && phoneDraft.sourcePhone === storedPhone
      ? phoneDraft.nationalNumber
      : parsedStoredPhone.nationalNumber
  const selectedPhoneCountry = getPhoneCountry(currentPhoneCountry)

  // Indisponibilidade informada pelo jogador
  const [unavailabilityDialogOpen, setUnavailabilityDialogOpen] = useState(false)
  const [unavailabilityDialogMode, setUnavailabilityDialogMode] = useState<'create' | 'update'>(
    'create',
  )
  const [unavailabilityReasonDraft, setUnavailabilityReasonDraft] = useState('')
  const [unavailabilitySaving, setUnavailabilitySaving] = useState(false)
  const [unavailabilityError, setUnavailabilityError] = useState<string | null>(null)
  const [unavailabilityFeedback, setUnavailabilityFeedback] = useState<{
    type: 'status' | 'alert'
    text: string
  } | null>(null)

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

  // Aparência (aplicação imediata; inputs de HEX controlam rascunho até #RRGGBB válido)
  const [primaryInput, setPrimaryInput] = useState<string>(preferences.clubPrimary)
  const [secondaryInput, setSecondaryInput] = useState<string>(preferences.clubSecondary)
  const [primaryInvalid, setPrimaryInvalid] = useState(false)
  const [secondaryInvalid, setSecondaryInvalid] = useState(false)
  const [appearanceLiveStatus, setAppearanceLiveStatus] = useState('')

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
      setPrimaryInput(preferences.clubPrimary)
      setSecondaryInput(preferences.clubSecondary)
      setPrimaryInvalid(false)
      setSecondaryInvalid(false)
      setAppearanceLiveStatus('')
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

  function handlePhoneCountryChange(nextCode: string) {
    const validCountry = isPhoneCountryCode(nextCode) ? nextCode : 'PT'
    setPhoneDraft({
      sourcePhone: storedPhone,
      countryCode: validCountry,
      nationalNumber: currentPhoneNumber,
    })
    setPhoneInvalid(false)
    setPhoneFeedback(null)
  }

  function handlePhoneNumberChange(rawValue: string) {
    const detected = detectCountryPrefixInput(rawValue)
    setPhoneDraft({
      sourcePhone: storedPhone,
      countryCode: detected ? detected.countryCode : currentPhoneCountry,
      nationalNumber: detected ? detected.nationalNumber : rawValue,
    })
    setPhoneInvalid(false)
    setPhoneFeedback(null)
  }

  async function handleSavePhone() {
    const trimmed = currentPhoneNumber.trim()
    if (!trimmed) {
      if (!storedPhone) {
        setPhoneInvalid(true)
        setPhoneFeedback({
          type: 'alert',
          text: 'Informe um número de telefone válido antes de salvar.',
        })
        return
      }

      setPhoneSaving(true)
      setPhoneInvalid(false)
      setPhoneFeedback(null)
      try {
        await updatePhone(null)
        setPhoneDraft(null)
        setPhoneFeedback({
          type: 'status',
          text: 'Contacto telefónico removido.',
        })
      } catch (err) {
        setPhoneInvalid(true)
        setPhoneFeedback({
          type: 'alert',
          text: err instanceof Error ? err.message : 'Não foi possível remover o telefone.',
        })
      } finally {
        setPhoneSaving(false)
      }
      return
    }

    const composed = composePhoneForSave(currentPhoneCountry, currentPhoneNumber)
    if (composed.error || !composed.phone) {
      setPhoneInvalid(true)
      setPhoneFeedback({
        type: 'alert',
        text: composed.error ?? 'Informe um número de telefone válido.',
      })
      return
    }

    setPhoneSaving(true)
    setPhoneInvalid(false)
    setPhoneFeedback(null)
    try {
      await updatePhone(composed.phone)
      setPhoneDraft(null)
      setPhoneFeedback({
        type: 'status',
        text: 'Contacto telefónico salvo com sucesso.',
      })
    } catch (err) {
      setPhoneInvalid(true)
      setPhoneFeedback({
        type: 'alert',
        text: err instanceof Error ? err.message : 'Não foi possível salvar o telefone.',
      })
    } finally {
      setPhoneSaving(false)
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
  const isPendingUnavailability =
    user?.role === 'jogador' &&
    user.rosterStatus === 'indisponivel' &&
    user.unavailabilityType === null
  const canReportUnavailability =
    user?.role === 'jogador' &&
    (user.rosterStatus === 'disponivel' ||
      user.rosterStatus === null ||
      isPendingUnavailability)

  function handleOpenUnavailabilityDialog() {
    setUnavailabilityDialogMode(isPendingUnavailability ? 'update' : 'create')
    setUnavailabilityReasonDraft(isPendingUnavailability ? (user?.unavailabilityReason ?? '') : '')
    setUnavailabilityError(null)
    setUnavailabilityFeedback(null)
    setUnavailabilityDialogOpen(true)
  }

  function handleCloseUnavailabilityDialog() {
    if (unavailabilitySaving) return
    setUnavailabilityDialogOpen(false)
    setUnavailabilityError(null)
  }

  async function handleSubmitUnavailability(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = unavailabilityReasonDraft.trim()
    if (!trimmed) {
      setUnavailabilityError('Informe o motivo da indisponibilidade.')
      return
    }
    if (trimmed.length > 500) {
      setUnavailabilityError('O motivo pode ter no máximo 500 caracteres.')
      return
    }

    setUnavailabilitySaving(true)
    setUnavailabilityError(null)
    try {
      await reportUnavailability(trimmed)
      setUnavailabilityDialogOpen(false)
      setUnavailabilityFeedback({
        type: 'status',
        text:
          unavailabilityDialogMode === 'update'
            ? 'Motivo da indisponibilidade atualizado. Seu status segue aguardando análise do staff.'
            : 'Indisponibilidade enviada. Seu status agora aguarda análise do staff.',
      })
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setUnavailabilityDialogOpen(false)
        setUnavailabilityFeedback({
          type: 'alert',
          text:
            err.message ||
            'Seu status foi atualizado pelo staff e não permite mais alterar a indisponibilidade pelo perfil.',
        })
        await refresh()
      } else {
        setUnavailabilityError(
          err instanceof Error
            ? err.message
            : 'Não foi possível enviar sua indisponibilidade.',
        )
      }
    } finally {
      setUnavailabilitySaving(false)
    }
  }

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

  function handleThemeModeChange(themeMode: ThemeMode) {
    updateAppearance({ themeMode })
    setAppearanceLiveStatus(
      `Tema alterado para ${THEME_LABELS[themeMode]} e guardado neste aparelho.`,
    )
  }

  function handleTextSizeChange(textSize: TextSize) {
    updateAppearance({ textSize })
    setAppearanceLiveStatus(
      `Tamanho do texto alterado para ${TEXT_SIZE_LABELS[textSize]} e guardado neste aparelho.`,
    )
  }

  function handlePrimaryHexChange(value: string) {
    setPrimaryInput(value)
    if (isValidHexColor(value)) {
      const updated = updateAppearance({ clubPrimary: value })
      setPrimaryInvalid(false)
      setAppearanceLiveStatus(
        `Cor Primária ${updated.clubPrimary} aplicada e guardada neste aparelho.`,
      )
      return
    }
    setPrimaryInvalid(true)
  }

  function handlePrimaryPickerChange(value: string) {
    const normalized = normalizeHexColor(value)
    setPrimaryInput(normalized)
    setPrimaryInvalid(false)
    updateAppearance({ clubPrimary: normalized })
    setAppearanceLiveStatus(`Cor Primária ${normalized} aplicada e guardada neste aparelho.`)
  }

  function handleSecondaryHexChange(value: string) {
    setSecondaryInput(value)
    if (isValidHexColor(value)) {
      const updated = updateAppearance({ clubSecondary: value })
      setSecondaryInvalid(false)
      setAppearanceLiveStatus(
        `Cor Secundária ${updated.clubSecondary} aplicada e guardada neste aparelho.`,
      )
      return
    }
    setSecondaryInvalid(true)
  }

  function handleSecondaryPickerChange(value: string) {
    const normalized = normalizeHexColor(value)
    setSecondaryInput(normalized)
    setSecondaryInvalid(false)
    updateAppearance({ clubSecondary: normalized })
    setAppearanceLiveStatus(`Cor Secundária ${normalized} aplicada e guardada neste aparelho.`)
  }

  const subRolesLabel = user?.subRoles.map((role) => SUBROLE_LABELS[role] ?? role).join(', ')
  const previewPrimary = preferences.clubPrimary
  const previewSecondary = preferences.clubSecondary
  const previewPrimaryFg = getContrastForeground(previewPrimary)
  const previewSecondaryFg = getContrastForeground(previewSecondary)

  const showMobileMenu = menuState !== 'closed'

  return (
    <section aria-label={SECTION_ARIA_LABELS[activeSection]} className="profile-shell">
      {/* Mobile Drill-Down Menu (Figma M2-Menu 2:2791, full-width, without BottomNav) */}
      {showMobileMenu && (
        <nav
          className="profile-mobile-menu"
          data-slot="profile-mobile-menu"
          data-state={menuState}
          aria-label="Menu da conta"
          aria-hidden={!isMobileMenuOpen || undefined}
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
              aria-current={activeSection === 'passkeys' ? 'true' : undefined}
              onClick={() => handleSelectSection('passkeys')}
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
              aria-current={activeSection === 'sessao' ? 'true' : undefined}
              onClick={() => handleSelectSection('sessao')}
            >
              <span>Sessão e Privacidade</span>
              <ChevronRightIcon size={18} />
            </button>
            <button
              type="button"
              className="fullwidth-menu-row fullwidth-menu-row--danger"
              aria-current={activeSection === 'zona-de-perigo' ? 'true' : undefined}
              onClick={() => handleSelectSection('zona-de-perigo')}
            >
              <span>Zona de Perigo</span>
              <ChevronRightIcon size={18} />
            </button>
          </div>
        </nav>
      )}

      {/* Desktop AccountSubSidebar (250px in-flow, Figma D2/D3) */}
      <aside className="account-sub-sidebar" aria-label="Sub-navegação de conta">
        <div>
          <p className="account-sub-sidebar__group-title">Perfil</p>
          <div className="account-sub-sidebar__list" role="tablist" aria-label="Seções do Perfil">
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
          <div
            className="account-sub-sidebar__list"
            role="tablist"
            aria-label="Segurança e Acesso Rápido"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'passkeys'}
              className="account-sub-nav-item"
              onClick={() => handleSelectSection('passkeys')}
            >
              Passkeys (Biometria)
            </button>
          </div>
        </div>

        <div>
          <p className="account-sub-sidebar__group-title">Conta</p>
          <div className="account-sub-sidebar__list" role="tablist" aria-label="Opções da Conta">
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'sessao'}
              className="account-sub-nav-item"
              onClick={() => handleSelectSection('sessao')}
            >
              Sessão e Privacidade
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'zona-de-perigo'}
              className="account-sub-nav-item account-sub-nav-item--danger"
              onClick={() => handleSelectSection('zona-de-perigo')}
            >
              Zona de Perigo
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="profile-content-area">
        <div key={activeSection} className="profile-section-panel">
        {activeSection === 'perfil' && (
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
                      {user?.isAdmin && <Badge variant="warning">Admin</Badge>}
                      {isPendingStaff(user) && <Badge variant="unavailable">Pendente</Badge>}
                      {isRejectedStaff(user) && <Badge variant="destructive">Recusado</Badge>}
                    </div>
                  </div>

                  <div className="profile-readonly-item profile-phone-field">
                    <FieldLabel htmlFor="profile-phone-number">Telefone</FieldLabel>
                    <div className="profile-phone-row">
                      <PhoneCountrySelect
                        id="profile-phone-prefix"
                        aria-label="Prefixo do país"
                        className="profile-phone-prefix-select"
                        value={currentPhoneCountry}
                        onChange={handlePhoneCountryChange}
                      />
                      <Input
                        id="profile-phone-number"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        placeholder={selectedPhoneCountry.placeholder}
                        value={currentPhoneNumber}
                        error={phoneInvalid}
                        onChange={(event) => handlePhoneNumberChange(event.target.value)}
                      />
                      <Button
                        type="button"
                        variant="default"
                        className="profile-phone-save-btn"
                        onClick={() => void handleSavePhone()}
                        loading={phoneSaving}
                        loadingLabel="Salvando..."
                      >
                        Salvar contacto telefónico
                      </Button>
                    </div>
                    {phoneFeedback && (
                      <Alert
                        variant={phoneFeedback.type === 'alert' ? 'error' : 'success'}
                        role={phoneFeedback.type === 'alert' ? 'alert' : 'status'}
                      >
                        {phoneFeedback.text}
                      </Alert>
                    )}
                  </div>

                  {user?.role === 'jogador' && (
                    <div className="profile-readonly-item">
                      <FieldLabel>Status do elenco</FieldLabel>
                      <div className="profile-readonly-value">
                        <RosterStatusBadge
                          status={user.rosterStatus ?? 'disponivel'}
                          unavailabilityType={user.unavailabilityType}
                          returnDate={formatReturnDate(user.expectedReturnAt)}
                        />
                      </div>
                      {user.unavailabilityReason && (
                        <div className="unavailability-reason-box">
                          <span className="unavailability-reason-box__label">Motivo enviado</span>
                          <p className="unavailability-reason-box__body">
                            {user.unavailabilityReason}
                          </p>
                        </div>
                      )}
                      {user.rosterNote && (
                        <p className="roster-row__note">
                          <strong>Observação do staff:</strong> {user.rosterNote}
                        </p>
                      )}
                      {canReportUnavailability && (
                        <div className="profile-status-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={handleOpenUnavailabilityDialog}
                          >
                            {isPendingUnavailability
                              ? 'Atualizar motivo'
                              : 'Informar indisponibilidade'}
                          </Button>
                        </div>
                      )}
                      {unavailabilityFeedback && (
                        <Alert
                          variant={unavailabilityFeedback.type === 'alert' ? 'error' : 'success'}
                          role={unavailabilityFeedback.type === 'alert' ? 'alert' : 'status'}
                        >
                          {unavailabilityFeedback.text}
                        </Alert>
                      )}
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
                      <Alert variant="info" role="note" title="Complete suas posições em campo">
                        Você ainda não tem posições cadastradas. Selecione pelo menos uma posição
                        abaixo e clique em Guardar para personalizar seu playbook.
                      </Alert>
                    ) : (
                      <div className="badge-row" aria-label="Status de validação das posições">
                        {user.positions.map((item) =>
                          item.approvalState === 'aprovada' ? (
                            <Badge
                              key={`${item.unit}-${item.position}`}
                              variant="available"
                              className="position-pill--approved"
                            >
                              {item.position}
                            </Badge>
                          ) : (
                            <DescribedBadge
                              key={`${item.unit}-${item.position}`}
                              variant="unavailable"
                              className="position-pill--pending"
                              description={`${item.position} — Aguardando validação`}
                            >
                              <PendingClockLabel tone="position" label="Aguardando validação">
                                {item.position}
                              </PendingClockLabel>
                            </DescribedBadge>
                          ),
                        )}
                      </div>
                    )}

                    <div className="position-unit-group">
                      <span className="position-unit-group__label">Ofensiva</span>
                      <div className="position-toggle-grid">
                        {OFFENSE_POSITIONS.map((pos) => {
                          const pressed = selectedPositions.includes(pos)
                          return (
                            <Tooltip
                              key={pos}
                              content={POSITION_TOOLTIPS[pos] ?? pos}
                              placement="top"
                            >
                              <Button
                                variant="outline"
                                size="sm"
                                className="position-toggle"
                                aria-pressed={pressed}
                                onClick={() => handleTogglePosition(pos)}
                              >
                                {pressed && <CheckIcon size={14} />}
                                {pos}
                              </Button>
                            </Tooltip>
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
                            <Tooltip
                              key={pos}
                              content={POSITION_TOOLTIPS[pos] ?? pos}
                              placement="top"
                            >
                              <Button
                                variant="outline"
                                size="sm"
                                className="position-toggle"
                                aria-pressed={pressed}
                                onClick={() => handleTogglePosition(pos)}
                              >
                                {pressed && <CheckIcon size={14} />}
                                {pos}
                              </Button>
                            </Tooltip>
                          )
                        })}
                      </div>
                    </div>

                    {positionMessage && (
                      <Alert
                        variant={positionMessage.type === 'alert' ? 'error' : 'success'}
                        role={positionMessage.type === 'alert' ? 'alert' : 'status'}
                      >
                        {positionMessage.text}
                      </Alert>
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
          </div>
        )}

        {activeSection === 'aparencia' && (
          <div className="stack-md">
            <SectionHeading
              id="aparencia-title"
              title="Aparência"
              body="Personalize o idioma, tema, tamanho do texto e cores do clube. As alterações são aplicadas e guardadas neste aparelho."
            />

            <p className="sr-only" role="status" aria-live="polite">
              {appearanceLiveStatus}
            </p>

            <Card
              className="profile-main-container appearance-main-container"
              data-testid="appearance-main-container"
            >
              {/* 1. Idioma (Em breve — desabilitado) */}
              <div className="appearance-section">
                <div className="appearance-section__header">
                  <div className="appearance-section__title-row">
                    <CardTitle>Idioma</CardTitle>
                    <span className="coming-soon-badge">Em breve</span>
                  </div>
                  <p className="appearance-section__desc">Idioma da aplicação e dos documentos.</p>
                </div>
                <div
                  className="appearance-segmented appearance-segmented--disabled"
                  role="group"
                  aria-label="Idioma"
                  aria-disabled="true"
                >
                  {LANGUAGE_OPTIONS.map((option) => (
                    <Tooltip
                      key={option.code}
                      content={option.tooltip}
                      placement="top"
                      wrapperClassName="appearance-segmented__tooltip-wrap"
                    >
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        data-initial={option.code === 'pt' ? 'true' : undefined}
                        className="appearance-segmented__option"
                      >
                        <LanguageFlagIcon code={option.code} />
                        <span>{option.label}</span>
                      </button>
                    </Tooltip>
                  ))}
                </div>
              </div>

              <hr className="appearance-divider" />

              {/* 2. Tema (ativo — aplicação imediata) */}
              <div className="appearance-section">
                <div className="appearance-section__header">
                  <CardTitle>Tema</CardTitle>
                  <p className="appearance-section__desc">
                    Escolha entre o tema claro, o padrão do sistema ou o tema escuro.
                  </p>
                </div>
                <div className="appearance-segmented" role="radiogroup" aria-label="Tema">
                  {THEME_OPTIONS.map((option) => (
                    <Tooltip key={option.value} content={option.tooltip} placement="top">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={preferences.themeMode === option.value}
                        className="appearance-segmented__option"
                        onClick={() => handleThemeModeChange(option.value)}
                      >
                        <ThemeModeIcon mode={option.value} size={16} strokeWidth={1.75} />
                        <span>{option.label}</span>
                      </button>
                    </Tooltip>
                  ))}
                </div>
              </div>

              <hr className="appearance-divider" />

              {/* 3. Tamanho do texto (ativo — aplicação imediata) */}
              <div className="appearance-section">
                <div className="appearance-section__header">
                  <CardTitle>Tamanho do texto</CardTitle>
                  <p className="appearance-section__desc">
                    Ajuste o tamanho do texto em toda a aplicação.
                  </p>
                </div>
                <div
                  className="appearance-segmented"
                  role="radiogroup"
                  aria-label="Tamanho do texto"
                >
                  {TEXT_SIZE_OPTIONS.map((option) => (
                    <Tooltip
                      key={option.value}
                      content={`Tamanho do texto: ${option.label}`}
                      placement="top"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={preferences.textSize === option.value}
                        aria-label={`Tamanho do texto: ${option.label}`}
                        className="appearance-segmented__option"
                        onClick={() => handleTextSizeChange(option.value)}
                      >
                        <span
                          aria-hidden="true"
                          className={`appearance-text-size__glyph ${option.glyphClass}`}
                        >
                          A
                        </span>
                      </button>
                    </Tooltip>
                  ))}
                </div>
              </div>

              <hr className="appearance-divider" />

              {/* 4. Registo de linguagem (Em breve — desabilitado) */}
              <div className="appearance-section">
                <div className="appearance-section__header">
                  <div className="appearance-section__title-row">
                    <CardTitle>Registo de linguagem</CardTitle>
                    <span className="coming-soon-badge">Em breve</span>
                  </div>
                  <p className="appearance-section__desc">
                    Alterne entre a linguagem clássica e a simples.
                  </p>
                </div>
                <div
                  className="appearance-segmented appearance-segmented--disabled"
                  role="group"
                  aria-label="Registo de linguagem"
                  aria-disabled="true"
                >
                  {LANGUAGE_REGISTER_OPTIONS.map((option) => (
                    <Tooltip
                      key={option.id}
                      content={option.tooltip}
                      placement="top"
                      wrapperClassName="appearance-segmented__tooltip-wrap"
                    >
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        data-initial={option.id === 'classica' ? 'true' : undefined}
                        className="appearance-segmented__option"
                      >
                        {option.id === 'classica' ? (
                          <BookOpenIcon size={16} strokeWidth={1.75} />
                        ) : (
                          <MessageCircleIcon size={16} strokeWidth={1.75} />
                        )}
                        <span>{option.label}</span>
                      </button>
                    </Tooltip>
                  ))}
                </div>
              </div>

              <hr className="appearance-divider" />

              {/* 5. Cor do clube (ativo — aplicação imediata ao escolher valor válido) */}
              <div className="appearance-section">
                <div className="appearance-section__header">
                  <CardTitle>Cor do clube</CardTitle>
                  <p className="appearance-section__desc">
                    As cores escolhidas são aplicadas e guardadas imediatamente neste aparelho.
                  </p>
                </div>
                <div className="color-picker-grid">
                  <Field>
                    <FieldLabel htmlFor="club-primary-hex">Cor Primária</FieldLabel>
                    <div className="color-picker-field__row">
                      <Tooltip content="Escolher cor primária" placement="top">
                        <input
                          type="color"
                          className="color-picker-swatch"
                          aria-label="Selecionar Cor Primária"
                          value={previewPrimary}
                          onChange={(event) => handlePrimaryPickerChange(event.target.value)}
                        />
                      </Tooltip>
                      <Input
                        id="club-primary-hex"
                        aria-label="Cor Primária HEX"
                        className="color-picker-hex-input"
                        value={primaryInput}
                        error={primaryInvalid}
                        placeholder={DEFAULT_APPEARANCE.clubPrimary}
                        onChange={(event) => handlePrimaryHexChange(event.target.value)}
                      />
                    </div>
                    <FieldHint>Botões principais, aba ativa e marca</FieldHint>
                    {primaryInvalid && (
                      <FieldError>Informe uma cor hexadecimal válida no formato #RRGGBB.</FieldError>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="club-secondary-hex">Cor Secundária</FieldLabel>
                    <div className="color-picker-field__row">
                      <Tooltip content="Escolher cor secundária" placement="top">
                        <input
                          type="color"
                          className="color-picker-swatch"
                          aria-label="Selecionar Cor Secundária"
                          value={previewSecondary}
                          onChange={(event) => handleSecondaryPickerChange(event.target.value)}
                        />
                      </Tooltip>
                      <Input
                        id="club-secondary-hex"
                        aria-label="Cor Secundária HEX"
                        className="color-picker-hex-input"
                        value={secondaryInput}
                        error={secondaryInvalid}
                        placeholder={DEFAULT_APPEARANCE.clubSecondary}
                        onChange={(event) => handleSecondaryHexChange(event.target.value)}
                      />
                    </div>
                    <FieldHint>Destaques e acentos do clube</FieldHint>
                    {secondaryInvalid && (
                      <FieldError>Informe uma cor hexadecimal válida no formato #RRGGBB.</FieldError>
                    )}
                  </Field>
                </div>
              </div>

              <hr className="appearance-divider" />

              {/* 6. Pré-visualização (reação ao vivo) */}
              <div className="appearance-section">
                <div className="appearance-section__header">
                  <CardTitle>Pré-visualização</CardTitle>
                  <p className="appearance-section__desc">
                    Veja em tempo real como o tema, o tamanho do texto e as cores do clube ficam na
                    interface.
                  </p>
                </div>
                <div className="appearance-preview" data-slot="appearance-preview">
                  <div className="appearance-preview__identity">
                    <NavigatorsMark
                      style={{
                        backgroundColor: previewPrimary,
                        color: previewPrimaryFg,
                      }}
                    />
                    <div className="appearance-preview__meta">
                      <span className="appearance-preview__title">Navigators</span>
                      <span
                        className="appearance-preview__secondary-pill"
                        style={{
                          backgroundColor: previewSecondary,
                          color: previewSecondaryFg,
                        }}
                      >
                        Destaque
                      </span>
                    </div>
                  </div>

                  <span
                    className="appearance-preview__primary-btn"
                    style={{
                      backgroundColor: previewPrimary,
                      color: previewPrimaryFg,
                    }}
                  >
                    Ação principal
                  </span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {activeSection === 'passkeys' && (
          <div className="stack-md">
            <SectionHeading
              id="passkeys-title"
              title="Acesso rápido (Passkey)"
              body="Use biometria ou chave de segurança para entrar sem senha."
            />

            <Card
              id="perfil-passkeys"
              className="profile-main-container"
              data-testid="passkeys-main-container"
            >
              <div className="profile-section-block">
                <CardTitle>Credenciais neste aparelho</CardTitle>
                <CardDescription>
                  Cadastre uma Passkey para autenticar rapidamente com Face ID, Touch ID ou chave de
                  segurança.
                </CardDescription>

                <CardContent className="stack-sm">
                  {passkeyMessage && (
                    <Alert
                      variant={passkeyMessage.type === 'alert' ? 'error' : 'success'}
                      role={passkeyMessage.type === 'alert' ? 'alert' : 'status'}
                    >
                      {passkeyMessage.text}
                    </Alert>
                  )}

                  <div>
                    <Button
                      variant="default"
                      onClick={() => void handleRegisterPasskey()}
                      loading={passkeyLoading}
                      loadingLabel="Ativando Passkey..."
                    >
                      Ativar Passkey neste aparelho
                    </Button>
                  </div>

                  {passkeys.length > 0 ? (
                    <ul className="passkey-list">
                      {passkeys.map((passkey) => (
                        <li key={passkey.id} className="passkey-list__item">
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
                  ) : (
                    <FieldHint>Nenhuma passkey cadastrada ainda.</FieldHint>
                  )}
                </CardContent>
              </div>
            </Card>
          </div>
        )}

        {activeSection === 'sessao' && (
          <div className="stack-md">
            <SectionHeading
              id="sessao-title"
              title="Sessão e Privacidade"
              body="Gerencie como sua conta permanece conectada neste aparelho."
            />

            <Card
              id="perfil-sessao"
              className="profile-main-container"
              data-testid="session-main-container"
            >
              <div className="profile-section-block">
                <CardTitle>Sessão neste aparelho</CardTitle>
                <CardDescription>
                  Você permanece conectado entre visitas neste aparelho. Caso esteja usando um
                  dispositivo compartilhado, termine a sessão abaixo.
                </CardDescription>
                <CardContent>
                  <Button variant="secondary" onClick={() => void handleLogout()}>
                    Sair da conta
                  </Button>
                </CardContent>
              </div>
            </Card>
          </div>
        )}

        {activeSection === 'zona-de-perigo' && (
          <div className="stack-md">
            <SectionHeading
              id="zona-de-perigo-title"
              title="Zona de Perigo"
              body="Ações irreversíveis que removem permanentemente seus dados de acesso."
            />

            <Card
              id="perfil-zona-de-perigo"
              variant="danger"
              className="profile-main-container"
              data-testid="danger-zone-main-container"
            >
              <div className="profile-section-block">
                <CardTitle>Apagar conta</CardTitle>
                <CardDescription>
                  A exclusão da conta é irreversível e remove seu acesso ao playbook e aos eventos do
                  time.
                </CardDescription>
                <CardContent>
                  <Button variant="destructive">Apagar minha conta</Button>
                </CardContent>
              </div>
            </Card>
          </div>
        )}
        </div>
      </div>

      <Dialog
        open={unavailabilityDialogOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            handleCloseUnavailabilityDialog()
          }
        }}
      >
        <DialogContent className="unavailability-dialog">
          {unavailabilityDialogOpen && (
            <form onSubmit={(event) => void handleSubmitUnavailability(event)} noValidate>
              <DialogHeader>
                <DialogTitle>
                  {unavailabilityDialogMode === 'update'
                    ? 'Atualizar motivo da indisponibilidade'
                    : 'Informar indisponibilidade'}
                </DialogTitle>
                <DialogDescription>
                  {unavailabilityDialogMode === 'update'
                    ? 'Edite o motivo enquanto sua indisponibilidade aguarda análise do staff.'
                    : 'Avise o staff caso não consiga participar dos treinos ou atividades do elenco.'}
                </DialogDescription>
              </DialogHeader>

              <div className="stack-sm">
                <Field>
                  <FieldLabel htmlFor="perfil-unavailability-reason">
                    Motivo da indisponibilidade
                  </FieldLabel>
                  <Textarea
                    id="perfil-unavailability-reason"
                    value={unavailabilityReasonDraft}
                    maxLength={500}
                    placeholder="Explique brevemente o motivo e o período estimado de ausência..."
                    error={Boolean(unavailabilityError)}
                    onChange={(event) => {
                      setUnavailabilityReasonDraft(event.target.value)
                      if (unavailabilityError) {
                        setUnavailabilityError(null)
                      }
                    }}
                    disabled={unavailabilitySaving}
                  />
                  <FieldHint>Obrigatório (até 500 caracteres).</FieldHint>
                  {unavailabilityError && <FieldError>{unavailabilityError}</FieldError>}
                </Field>

                <Alert variant="info" role="note">
                  Ao enviar, seu status passa para{' '}
                  <strong>
                    <PendingClockLabel tone="status" label="Aguardando análise">
                      Indisponível
                    </PendingClockLabel>
                  </strong>{' '}
                  até que o staff classifique como <strong>Justificada</strong> ou{' '}
                  <strong>Injustificada</strong>. Apenas você e o staff podem visualizar o motivo.
                </Alert>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseUnavailabilityDialog}
                  disabled={unavailabilitySaving}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  loading={unavailabilitySaving}
                  loadingLabel="Enviando..."
                >
                  {unavailabilityDialogMode === 'update'
                    ? 'Atualizar motivo'
                    : 'Enviar indisponibilidade'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
