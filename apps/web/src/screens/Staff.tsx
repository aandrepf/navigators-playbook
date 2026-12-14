import { useEffect, useState } from 'react'
import {
  ApiClientError,
  api,
  type PendingStaff,
  type StaffMember,
  type StaffSubrole,
} from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { formatDateTimeInTeamTimezone } from '../lib/formatDate'
import {
  canAccessStaffArea,
  canAdministerStaff,
  isPendingStaff,
  isRejectedStaff,
} from '../lib/permissions'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import {
  ArrowUpRightIcon,
  CheckIcon,
  ClockDecorativeIcon,
  CrownIcon,
  ShieldCheckIcon,
  ShieldIcon,
  ZapIcon,
} from '../components/NavIcons'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldLabel,
  Select,
  Skeleton,
  Switch,
} from '../components/ui'

type ExclusiveSubrole = '' | 'coordenador_ofensivo' | 'coordenador_defensivo'

const EXCLUSIVE_SUBROLE_OPTIONS = [
  { value: '', label: 'Nenhum' },
  { value: 'coordenador_ofensivo', label: 'Coordenador Ofensivo' },
  { value: 'coordenador_defensivo', label: 'Coordenador Defensivo' },
]

const HEAD_COACH_FIXED_OPTIONS = [{ value: 'head_coach', label: 'Head Coach (fixo)' }]

type StaffFetchState = {
  pending: PendingStaff[]
  members: StaffMember[]
  loading: boolean
  error: string | null
  hasLoaded: boolean
}

type FeedbackState = {
  type: 'success' | 'error'
  message: string
}

type ConfirmAction =
  | { type: 'reject'; pending: PendingStaff }
  | { type: 'transfer'; member: StaffMember }
  | { type: 'revoke'; member: StaffMember }

function getDisplayName(person: { name: string | null; email: string }): string {
  return person.name?.trim() || person.email
}

function sortStaffMembers(list: readonly StaffMember[]): StaffMember[] {
  return [...list].sort((a, b) => {
    const aIsHc = a.subRoles.includes('head_coach') ? 0 : 1
    const bIsHc = b.subRoles.includes('head_coach') ? 0 : 1
    if (aIsHc !== bIsHc) {
      return aIsHc - bIsHc
    }
    const aKey = getDisplayName(a).toLowerCase()
    const bKey = getDisplayName(b).toLowerCase()
    if (aKey !== bKey) {
      return aKey.localeCompare(bKey, 'pt')
    }
    return a.email.toLowerCase().localeCompare(b.email.toLowerCase(), 'pt')
  })
}

function getExclusiveSubrole(subRoles: readonly StaffSubrole[]): ExclusiveSubrole {
  if (subRoles.includes('coordenador_ofensivo')) {
    return 'coordenador_ofensivo'
  }
  if (subRoles.includes('coordenador_defensivo')) {
    return 'coordenador_defensivo'
  }
  return ''
}

function buildUpdatedSubRoles(
  currentSubRoles: readonly StaffSubrole[],
  nextExclusive: ExclusiveSubrole | 'head_coach',
  nextSpecialTeams: boolean,
): StaffSubrole[] {
  const result: StaffSubrole[] = []
  if (nextExclusive === 'head_coach' || currentSubRoles.includes('head_coach')) {
    result.push('head_coach')
  } else if (nextExclusive) {
    result.push(nextExclusive)
  }
  if (nextSpecialTeams) {
    result.push('coordenador_special_teams')
  }
  return result
}

function renderStaffRoleBadges(member: StaffMember) {
  const hasAnyRole = member.subRoles.length > 0 || member.isAdmin

  return (
    <div className="staff-member-card__badges">
      {member.subRoles.includes('head_coach') && (
        <Badge variant="default" className="staff-role-badge staff-role-badge--hc">
          <CrownIcon size={14} strokeWidth={1.6} />
          <span>Head Coach</span>
        </Badge>
      )}
      {member.subRoles.includes('coordenador_ofensivo') && (
        <Badge variant="offense" className="staff-role-badge staff-role-badge--oc">
          <ArrowUpRightIcon size={14} strokeWidth={1.6} />
          <span>Coordenador Ofensivo</span>
        </Badge>
      )}
      {member.subRoles.includes('coordenador_defensivo') && (
        <Badge variant="defense" className="staff-role-badge staff-role-badge--dc">
          <ShieldIcon size={14} strokeWidth={1.6} />
          <span>Coordenador Defensivo</span>
        </Badge>
      )}
      {member.subRoles.includes('coordenador_special_teams') && (
        <Badge variant="st" className="staff-role-badge staff-role-badge--st">
          <ZapIcon size={14} strokeWidth={1.6} />
          <span>Special Teams</span>
        </Badge>
      )}
      {member.isAdmin && (
        <Badge variant="warning" className="staff-role-badge staff-role-badge--admin">
          <ShieldCheckIcon size={14} strokeWidth={1.6} />
          <span>Admin</span>
        </Badge>
      )}
      {!hasAnyRole && (
        <Badge variant="secondary" className="staff-role-badge staff-role-badge--none">
          <span>Sem subpapel</span>
        </Badge>
      )}
    </div>
  )
}

function getProtectionNote(
  member: StaffMember,
  isSelf: boolean,
  isHeadCoach: boolean,
): string {
  if (isHeadCoach) {
    return 'Único Head Coach — transfira o cargo antes de revogar'
  }
  if (isSelf && member.isAdmin) {
    return 'Sua conta • Administrador geral'
  }
  if (member.isAdmin) {
    return 'Administrador geral'
  }
  return 'Sua conta'
}

function StaffSkeleton({ showPendingSection }: { showPendingSection: boolean }) {
  return (
    <section
      className="staff-page"
      aria-label="Carregando equipe de staff"
      aria-busy="true"
    >
      <div className="staff-header-bar">
        <Skeleton size="lg" className="staff-skeleton-title" />
        <div className="staff-count-pills">
          {showPendingSection && <Skeleton size="sm" className="staff-skeleton-pill" />}
          <Skeleton size="sm" className="staff-skeleton-pill" />
        </div>
      </div>

      {showPendingSection && (
        <div className="staff-section">
          <Skeleton size="sm" className="staff-skeleton-subtitle" />
          <div className="staff-list">
            {[0, 1].map((idx) => (
              <div key={idx} className="staff-pending-card staff-skeleton-card" data-slot="card">
                <div className="staff-skeleton-row">
                  <Skeleton className="staff-skeleton-avatar" />
                  <div className="staff-skeleton-lines">
                    <Skeleton size="default" />
                    <Skeleton size="sm" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="staff-section">
        <Skeleton size="sm" className="staff-skeleton-subtitle" />
        <div className="staff-list">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="staff-member-card staff-skeleton-card" data-slot="card">
              <div className="staff-skeleton-row">
                <Skeleton className="staff-skeleton-avatar" />
                <div className="staff-skeleton-lines">
                  <Skeleton size="default" />
                  <Skeleton size="sm" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Staff() {
  const { state, refresh } = useAuth()
  const currentUser = state.status === 'authenticated' ? state.user : null
  const hasStaffAccess = canAccessStaffArea(currentUser)
  const canAdmin = canAdministerStaff(currentUser)

  const [retryCount, setRetryCount] = useState(0)
  const [staffState, setStaffState] = useState<StaffFetchState>({
    pending: [],
    members: [],
    loading: true,
    error: null,
    hasLoaded: false,
  })
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)
  const [errorMemberId, setErrorMemberId] = useState<string | null>(null)
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({})
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  useEffect(() => {
    if (!hasStaffAccess) {
      return
    }

    let cancelled = false

    async function loadStaffData() {
      try {
        if (canAdmin) {
          const [pendingRes, membersRes] = await Promise.all([
            api.staff.listPending(),
            api.staff.list(),
          ])
          if (!cancelled) {
            setStaffState({
              pending: pendingRes.staff,
              members: sortStaffMembers(membersRes.staff),
              loading: false,
              error: null,
              hasLoaded: true,
            })
          }
        } else {
          const membersRes = await api.staff.list()
          if (!cancelled) {
            setStaffState({
              pending: [],
              members: sortStaffMembers(membersRes.staff),
              loading: false,
              error: null,
              hasLoaded: true,
            })
          }
        }
      } catch (err) {
        if (!cancelled) {
          setStaffState((prev) => ({
            ...prev,
            loading: false,
            error:
              err instanceof Error
                ? err.message
                : 'Não foi possível carregar a administração de staff.',
          }))
        }
      }
    }

    void loadStaffData()

    return () => {
      cancelled = true
    }
  }, [hasStaffAccess, canAdmin, retryCount])

  if (state.status === 'loading') {
    return <StaffSkeleton showPendingSection={false} />
  }

  if (state.status === 'error') {
    return <ErrorState message={state.error} onRetry={() => window.location.reload()} />
  }

  if (currentUser && !hasStaffAccess) {
    if (isPendingStaff(currentUser)) {
      return (
        <EmptyState
          title="Acesso bloqueado"
          subtitle="Seu cadastro como staff ainda está pendente de aprovação. Aguarde a liberação de um Admin ou Head Coach."
        />
      )
    }
    if (isRejectedStaff(currentUser)) {
      return (
        <EmptyState
          title="Acesso bloqueado"
          subtitle="Sua solicitação de acesso como staff foi recusada. Entre em contato com um Admin ou Head Coach."
        />
      )
    }
    return (
      <EmptyState
        title="Acesso restrito"
        subtitle="A tela Staff é exclusiva do staff aprovado."
      />
    )
  }

  const handleRetry = () => {
    setStaffState((prev) => ({ ...prev, loading: true, error: null }))
    setRetryCount((prev) => prev + 1)
  }

  if (!staffState.hasLoaded && staffState.loading) {
    return <StaffSkeleton showPendingSection={canAdmin} />
  }

  if (!staffState.hasLoaded && staffState.error) {
    return <ErrorState message={staffState.error} onRetry={handleRetry} />
  }

  const setRowBusy = (id: string, busy: boolean) => {
    setBusyIds((prev) => {
      if (busy) {
        return { ...prev, [id]: true }
      }
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const handleApprovePending = async (item: PendingStaff) => {
    const displayName = getDisplayName(item)
    setRowBusy(item.id, true)
    setFeedback(null)
    setErrorMemberId(null)

    try {
      const { member } = await api.staff.approve(item.id)
      setStaffState((prev) => ({
        ...prev,
        pending: prev.pending.filter((p) => p.id !== item.id),
        members: sortStaffMembers([...prev.members, member]),
      }))
      setFeedback({
        type: 'success',
        message: `${displayName} foi aprovado como staff ativo.`,
      })
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : `Não foi possível aprovar ${displayName}.`,
      })
    } finally {
      setRowBusy(item.id, false)
    }
  }

  const handleExclusiveSubroleChange = async (
    member: StaffMember,
    nextExclusive: ExclusiveSubrole,
  ) => {
    const displayName = getDisplayName(member)
    const hasSpecialTeams = member.subRoles.includes('coordenador_special_teams')
    const nextSubRoles = buildUpdatedSubRoles(member.subRoles, nextExclusive, hasSpecialTeams)

    setRowBusy(member.id, true)
    setFeedback(null)
    setErrorMemberId(null)

    try {
      const { member: updated } = await api.staff.updateSubRoles(member.id, nextSubRoles)
      setStaffState((prev) => ({
        ...prev,
        members: sortStaffMembers(
          prev.members.map((item) => (item.id === updated.id ? updated : item)),
        ),
      }))
      if (currentUser && updated.id === currentUser.id) {
        await refresh()
      }
      setFeedback({
        type: 'success',
        message: `Subpapéis de ${displayName} atualizados.`,
      })
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setErrorMemberId(member.id)
      }
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : `Não foi possível atualizar os subpapéis de ${displayName}.`,
      })
    } finally {
      setRowBusy(member.id, false)
    }
  }

  const handleToggleSpecialTeams = async (member: StaffMember, checked: boolean) => {
    const displayName = getDisplayName(member)
    const currentExclusive: ExclusiveSubrole | 'head_coach' = member.subRoles.includes('head_coach')
      ? 'head_coach'
      : getExclusiveSubrole(member.subRoles)
    const nextSubRoles = buildUpdatedSubRoles(member.subRoles, currentExclusive, checked)

    setRowBusy(member.id, true)
    setFeedback(null)
    setErrorMemberId(null)

    try {
      const { member: updated } = await api.staff.updateSubRoles(member.id, nextSubRoles)
      setStaffState((prev) => ({
        ...prev,
        members: sortStaffMembers(
          prev.members.map((item) => (item.id === updated.id ? updated : item)),
        ),
      }))
      if (currentUser && updated.id === currentUser.id) {
        await refresh()
      }
      setFeedback({
        type: 'success',
        message: checked
          ? `${displayName} agora acumula Coordenador de Special Teams.`
          : `Coordenador de Special Teams removido de ${displayName}.`,
      })
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : `Não foi possível atualizar Special Teams de ${displayName}.`,
      })
    } finally {
      setRowBusy(member.id, false)
    }
  }

  const handleConfirmAction = async () => {
    if (!confirmAction || confirmLoading) {
      return
    }

    setConfirmLoading(true)
    setFeedback(null)
    setErrorMemberId(null)

    try {
      if (confirmAction.type === 'reject') {
        const target = confirmAction.pending
        const displayName = getDisplayName(target)
        await api.staff.reject(target.id)
        setStaffState((prev) => ({
          ...prev,
          pending: prev.pending.filter((item) => item.id !== target.id),
        }))
        setConfirmAction(null)
        setFeedback({
          type: 'success',
          message: `Solicitação de ${displayName} recusada.`,
        })
      } else if (confirmAction.type === 'transfer') {
        const target = confirmAction.member
        const displayName = getDisplayName(target)
        const { headCoach, previousHeadCoach } = await api.staff.transferHeadCoach(target.id)
        setStaffState((prev) => ({
          ...prev,
          members: sortStaffMembers(
            prev.members.map((item) => {
              if (item.id === headCoach.id) {
                return headCoach
              }
              if (previousHeadCoach && item.id === previousHeadCoach.id) {
                return previousHeadCoach
              }
              return item
            }),
          ),
        }))
        setConfirmAction(null)
        setFeedback({
          type: 'success',
          message: `Cargo de Head Coach transferido para ${displayName}.`,
        })
        await refresh()
      } else if (confirmAction.type === 'revoke') {
        const target = confirmAction.member
        const displayName = getDisplayName(target)
        await api.staff.revoke(target.id)
        setStaffState((prev) => ({
          ...prev,
          members: sortStaffMembers(prev.members.filter((item) => item.id !== target.id)),
        }))
        setConfirmAction(null)
        setFeedback({
          type: 'success',
          message: `Acesso de staff revogado para ${displayName}. A conta voltou para jogador.`,
        })
      }
    } catch (err) {
      setConfirmAction(null)
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Não foi possível concluir a operação administrativa.',
      })
    } finally {
      setConfirmLoading(false)
    }
  }

  const { pending, members } = staffState
  const pendingCountLabel =
    pending.length === 1 ? '1 pendente' : `${pending.length} pendentes`
  const activeCountLabel =
    members.length === 1 ? '1 ativo' : `${members.length} ativos`

  return (
    <section aria-label="Administração de Staff" className="staff-page">
      <header className="staff-header-bar">
        <h1 className="staff-page-title">Staff</h1>
        <div className="staff-count-pills">
          {canAdmin && (
            <span
              className={
                pending.length > 0
                  ? 'staff-count-pill staff-count-pill--pending'
                  : 'staff-count-pill staff-count-pill--neutral'
              }
              data-testid="staff-pending-count"
            >
              {pendingCountLabel}
            </span>
          )}
          <span
            className="staff-count-pill staff-count-pill--active"
            data-testid="staff-active-count"
          >
            {activeCountLabel}
          </span>
        </div>
      </header>

      {!canAdmin && (
        <Alert variant="info">
          Modo somente leitura: apenas o Head Coach ou um Admin podem aprovar cadastros, alterar
          subpapéis, transferir o cargo de Head Coach ou revogar acessos de staff.
        </Alert>
      )}

      {feedback && (
        <Alert
          variant={feedback.type === 'success' ? 'success' : 'error'}
          role={feedback.type === 'success' ? 'status' : 'alert'}
          aria-live={feedback.type === 'success' ? 'polite' : undefined}
        >
          {feedback.message}
        </Alert>
      )}

      {canAdmin && (
        <section aria-labelledby="staff-pending-heading" className="staff-section">
          <h2 id="staff-pending-heading" className="staff-section-title">
            Cadastros de Staff Pendentes
          </h2>

          {pending.length === 0 ? (
            <div className="staff-empty-pending" data-slot="card">
              Nenhum cadastro de staff pendente no momento.
            </div>
          ) : (
            <div className="staff-list">
              {pending.map((item) => {
                const displayName = getDisplayName(item)
                const isRowBusy = Boolean(busyIds[item.id])
                const formattedDate = formatDateTimeInTeamTimezone(item.createdAt)

                return (
                  <article
                    key={item.id}
                    className="staff-pending-card"
                    data-slot="card"
                  >
                    <div className="staff-pending-card__info">
                      <Avatar alt={displayName} size="default" />
                      <div className="staff-pending-card__details">
                        <div className="staff-pending-card__title-row">
                          <span className="staff-person-name">{displayName}</span>
                          <Badge variant="unavailable" className="staff-pending-badge">
                            <ClockDecorativeIcon size={13} strokeWidth={1.75} />
                            <span>Pendente</span>
                          </Badge>
                        </div>
                        <div className="staff-pending-card__email-row">
                          <span className="staff-person-email">{item.email}</span>
                          <span className="staff-verified-tag">
                            <CheckIcon size={13} strokeWidth={2.25} />
                            <span>E-mail verificado</span>
                          </span>
                        </div>
                        <p className="staff-pending-card__date">
                          Solicitado em {formattedDate} (Europe/Lisbon)
                        </p>
                      </div>
                    </div>

                    <div className="staff-pending-card__actions">
                      <Button
                        type="button"
                        variant="secondary"
                        className="staff-btn-destructive-outline"
                        disabled={isRowBusy}
                        aria-label={`Recusar ${displayName}`}
                        onClick={() => setConfirmAction({ type: 'reject', pending: item })}
                      >
                        Recusar
                      </Button>
                      <Button
                        type="button"
                        variant="default"
                        loading={isRowBusy}
                        loadingLabel="Aprovando..."
                        disabled={isRowBusy}
                        aria-label={`Aprovar ${displayName}`}
                        onClick={() => void handleApprovePending(item)}
                      >
                        Aprovar
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="staff-active-heading" className="staff-section">
        <h2 id="staff-active-heading" className="staff-section-title">
          Membros do Staff Ativos
        </h2>

        <div className="staff-list">
          {members.map((member) => {
            const displayName = getDisplayName(member)
            const isHeadCoach = member.subRoles.includes('head_coach')
            const hasSpecialTeams = member.subRoles.includes('coordenador_special_teams')
            const exclusiveSubrole = getExclusiveSubrole(member.subRoles)
            const isSelf = Boolean(currentUser && member.id === currentUser.id)
            const canRevoke = !isSelf && !member.isAdmin && !isHeadCoach
            const isRowBusy = Boolean(busyIds[member.id])
            const selectId = `staff-subrole-${member.id}`
            const switchLabelId = `staff-st-label-${member.id}`
            const switchDescId = `staff-st-desc-${member.id}`

            return (
              <article
                key={member.id}
                className="staff-member-card"
                data-slot="card"
                data-mode={canAdmin ? 'editable' : 'readonly'}
              >
                <div className="staff-member-card__header">
                  <div className="staff-member-card__identity">
                    <Avatar alt={displayName} size="default" />
                    <div className="staff-member-card__person">
                      <span className="staff-person-name">{displayName}</span>
                      <span className="staff-person-email">{member.email}</span>
                    </div>
                  </div>
                  {renderStaffRoleBadges(member)}
                </div>

                {canAdmin && (
                  <>
                    <hr className="staff-member-card__divider" />

                    <div className="staff-member-card__controls">
                      <div className="staff-subrole-control">
                        <FieldLabel htmlFor={selectId}>Subpapel exclusivo</FieldLabel>
                        {isHeadCoach ? (
                          <Select
                            id={selectId}
                            value="head_coach"
                            options={HEAD_COACH_FIXED_OPTIONS}
                            disabled
                            className="staff-subrole-select"
                          />
                        ) : (
                          <Select
                            id={selectId}
                            value={exclusiveSubrole}
                            options={EXCLUSIVE_SUBROLE_OPTIONS}
                            error={errorMemberId === member.id}
                            disabled={isRowBusy}
                            className="staff-subrole-select"
                            onChange={(event) =>
                              void handleExclusiveSubroleChange(
                                member,
                                event.target.value as ExclusiveSubrole,
                              )
                            }
                          />
                        )}
                      </div>

                      <div className="staff-switch-field">
                        <Switch
                          checked={hasSpecialTeams}
                          disabled={isRowBusy}
                          aria-labelledby={switchLabelId}
                          aria-describedby={switchDescId}
                          onCheckedChange={(checked) =>
                            void handleToggleSpecialTeams(member, checked)
                          }
                        />
                        <div className="staff-switch-field__text">
                          <span id={switchLabelId} className="staff-switch-field__title">
                            Coordenador de Special Teams
                          </span>
                          <span id={switchDescId} className="staff-switch-field__desc">
                            Acumulável com outro subpapel
                          </span>
                        </div>
                      </div>

                      <div className="staff-member-card__actions">
                        {!isHeadCoach && (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isRowBusy}
                            onClick={() => setConfirmAction({ type: 'transfer', member })}
                          >
                            Transferir Head Coach
                          </Button>
                        )}

                        {canRevoke ? (
                          <Button
                            type="button"
                            variant="secondary"
                            className="staff-btn-destructive-outline"
                            disabled={isRowBusy}
                            onClick={() => setConfirmAction({ type: 'revoke', member })}
                          >
                            Revogar staff
                          </Button>
                        ) : (
                          <span className="staff-protection-note">
                            {getProtectionNote(member, isSelf, isHeadCoach)}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open && !confirmLoading) {
            setConfirmAction(null)
          }
        }}
      >
        <DialogContent className="staff-confirm-dialog">
          {confirmAction && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {confirmAction.type === 'reject'
                    ? 'Recusar cadastro de staff'
                    : confirmAction.type === 'transfer'
                      ? 'Transferir cargo de Head Coach'
                      : 'Revogar papel de staff'}
                </DialogTitle>
                <DialogDescription>
                  {confirmAction.type === 'reject'
                    ? `Tem certeza que deseja recusar a solicitação de ${getDisplayName(
                        confirmAction.pending,
                      )}? O solicitante não terá acesso às áreas restritas de staff.`
                    : confirmAction.type === 'transfer'
                      ? `Ao transferir o cargo de Head Coach para ${getDisplayName(
                          confirmAction.member,
                        )}, o titular atual deixará de ser Head Coach e passará o subpapel ao membro selecionado, mantendo seu vínculo de staff e eventual Coordenador de Special Teams.`
                      : `Tem certeza que deseja revogar o papel de staff de ${getDisplayName(
                          confirmAction.member,
                        )}? A conta voltará para jogador sem ser apagada, perdendo acesso às abas Staff e Elenco, à edição do playbook e às justificativas.`}
                </DialogDescription>
              </DialogHeader>

              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={confirmLoading}
                  onClick={() => setConfirmAction(null)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant={confirmAction.type === 'transfer' ? 'default' : 'destructive'}
                  loading={confirmLoading}
                  loadingLabel="Processando..."
                  onClick={() => void handleConfirmAction()}
                >
                  {confirmAction.type === 'reject'
                    ? 'Confirmar recusa'
                    : confirmAction.type === 'transfer'
                      ? 'Confirmar transferência'
                      : 'Confirmar revogação'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
