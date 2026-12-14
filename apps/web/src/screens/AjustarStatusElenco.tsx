import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ApiClientError,
  api,
  type RosterPlayer,
  type RosterStatus,
  type UnavailabilityType,
} from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { canAccessStaffArea, isPendingStaff, isRejectedStaff } from '../lib/permissions'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { EmptyState } from '../components/EmptyState'
import { RosterStatusBadge } from '../components/RosterStatusBadge'
import {
  Alert,
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  Textarea,
} from '../components/ui'
import { todayInTeamTimezone } from '../lib/formatDate'
import {
  buildRosterStatusPayload,
  CONFLICT_ROSTER_STATUS_ERROR,
  formatStatusAnnouncement,
  NOTE_TOO_LONG_ERROR,
  PAST_RETURN_DATE_ERROR,
  ROSTER_STATUS_ANNOUNCEMENT_KEY,
  SAVE_ROSTER_STATUS_ERROR,
  UNAVAILABILITY_TYPE_ERROR,
  validateRosterStatusDraft,
} from './rosterStatusEdit'

const UNIT_LABELS: Record<RosterPlayer['units'][number], string> = {
  ofensiva: 'Ofensiva',
  defesa: 'Defesa',
  special_teams: 'Special teams',
}

const STATUS_OPTIONS = [
  { value: 'disponivel', label: 'Disponível' },
  { value: 'indisponivel', label: 'Indisponível' },
  { value: 'lesionado', label: 'Lesionado' },
  { value: 'reformado', label: 'Reformado' },
]

const UNAVAILABILITY_TYPE_OPTIONS = [
  { value: 'justificada', label: 'Justificada' },
  { value: 'injustificada', label: 'Injustificada' },
]

function formatPlayerIdentity(player: RosterPlayer): string {
  const name = player.name || player.email
  const units = player.units.map((unit) => UNIT_LABELS[unit] ?? unit).join(', ')
  const positions = player.positions
    .filter((position) => position.approvalState === 'aprovada')
    .map((position) => position.position)
  const positionText = positions.length > 0 ? ` (${positions.join(', ')})` : ''
  if (!units) {
    return positionText ? `${name}${positionText}` : name
  }
  return `${name} • ${units}${positionText}`
}

export function AjustarStatusElenco() {
  const { jogadorId = '' } = useParams()
  const navigate = useNavigate()
  const { state } = useAuth()
  const mountedRef = useRef(true)
  const [player, setPlayer] = useState<RosterPlayer | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const [draftStatus, setDraftStatus] = useState<RosterStatus>('disponivel')
  const [draftUnavailabilityType, setDraftUnavailabilityType] = useState<UnavailabilityType | ''>('')
  const [draftReturnDate, setDraftReturnDate] = useState('')
  const [draftNote, setDraftNote] = useState('')
  const draftsReadyRef = useRef(false)
  const [fieldError, setFieldError] = useState<'unavailabilityType' | 'expectedReturnAt' | 'note' | null>(
    null,
  )
  const [saveAlert, setSaveAlert] = useState<string | null>(null)
  const [saveFailure, setSaveFailure] = useState<'network' | 'conflict' | null>(null)
  const [saving, setSaving] = useState(false)

  const canLoadRoster =
    state.status === 'authenticated' && canAccessStaffArea(state.user)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    draftsReadyRef.current = false
  }, [jogadorId])

  useEffect(() => {
    if (!canLoadRoster || !jogadorId) {
      return
    }

    let cancelled = false

    async function fetchPlayer() {
      try {
        const { players } = await api.roster.list()
        if (cancelled) return
        const found = players.find((item) => item.id === jogadorId) ?? null
        setPlayer(found)
        if (found && !draftsReadyRef.current) {
          setDraftStatus(found.rosterStatus)
          setDraftUnavailabilityType(found.unavailabilityType ?? '')
          setDraftReturnDate(found.expectedReturnAt ? found.expectedReturnAt.slice(0, 10) : '')
          setDraftNote(found.note ?? '')
          draftsReadyRef.current = true
        }
        setLoadError(null)
        setLoading(false)
      } catch (err) {
        if (cancelled) return
        setLoadError(err instanceof Error ? err.message : 'Não foi possível carregar o elenco.')
        setLoading(false)
      }
    }

    void fetchPlayer()

    return () => {
      cancelled = true
    }
  }, [canLoadRoster, jogadorId, retryCount])

  if (state.status === 'authenticated' && !canLoadRoster) {
    if (isPendingStaff(state.user)) {
      return (
        <EmptyState
          title="Acesso bloqueado"
          subtitle="Seu cadastro como staff ainda está pendente de aprovação. Aguarde a liberação de um Admin ou Head Coach."
        />
      )
    }
    if (isRejectedStaff(state.user)) {
      return (
        <EmptyState
          title="Acesso bloqueado"
          subtitle="Sua solicitação de acesso como staff foi recusada. Entre em contato com um Admin ou Head Coach."
        />
      )
    }
    return (
      <EmptyState title="Acesso restrito" subtitle="A tela Elenco é exclusiva do staff." />
    )
  }

  if (state.status === 'loading') {
    return <LoadingState label="Carregando elenco" />
  }

  if (state.status === 'error') {
    return <ErrorState message={state.error} onRetry={() => window.location.reload()} />
  }

  const leaveToRoster = () => {
    navigate('/elenco')
  }

  const handleDraftStatusChange = (nextStatus: RosterStatus) => {
    setDraftStatus(nextStatus)
    setFieldError(null)
    setSaveAlert(null)
    setSaveFailure(null)
    if (nextStatus !== 'indisponivel') {
      setDraftUnavailabilityType('')
    }
    if (nextStatus !== 'lesionado') {
      setDraftReturnDate('')
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!player || saving) return

    const nextFieldError = validateRosterStatusDraft({
      draftStatus,
      draftUnavailabilityType,
      draftReturnDate,
      draftNote,
    })
    setFieldError(nextFieldError)
    if (nextFieldError) {
      setSaveAlert(null)
      setSaveFailure(null)
      return
    }

    const payload = buildRosterStatusPayload({
      player,
      draftStatus,
      draftUnavailabilityType,
      draftReturnDate,
      draftNote,
    })

    setSaving(true)
    setSaveAlert(null)
    setSaveFailure(null)

    try {
      const { player: updatedPlayer } = await api.roster.updateStatus(player.id, payload)
      if (!mountedRef.current) return
      navigate('/elenco', {
        state: {
          [ROSTER_STATUS_ANNOUNCEMENT_KEY]: formatStatusAnnouncement(updatedPlayer),
        },
      })
    } catch (err) {
      if (!mountedRef.current) return
      if (err instanceof ApiClientError && err.status === 409) {
        setSaveFailure('conflict')
        setSaveAlert(err.message || CONFLICT_ROSTER_STATUS_ERROR)
        try {
          const { players } = await api.roster.list()
          if (!mountedRef.current) return
          const refreshed = players.find((item) => item.id === player.id)
          if (refreshed) {
            setPlayer(refreshed)
          }
        } catch {
          // Mantém o alerta de conflito visível mesmo se o recarregamento falhar.
        }
      } else {
        setSaveFailure('network')
        setSaveAlert(SAVE_ROSTER_STATUS_ERROR)
      }
    } finally {
      if (mountedRef.current) {
        setSaving(false)
      }
    }
  }

  if (loading) {
    return <LoadingState label="Carregando jogador" />
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => {
          setLoading(true)
          setLoadError(null)
          setRetryCount((count) => count + 1)
        }}
      />
    )
  }

  if (!player) {
    return (
      <EmptyState
        title="Jogador não encontrado"
        subtitle="Esse jogador não está no elenco."
        actionLabel="Voltar ao elenco"
        onAction={leaveToRoster}
      />
    )
  }

  const reason = player.unavailabilityReason?.trim() || ''
  const minReturnDate = todayInTeamTimezone()
  const primaryLabel = saving
    ? 'Salvando…'
    : saveFailure === 'network'
      ? 'Tentar novamente'
      : 'Salvar alteração'

  return (
    <section aria-label="Alterar status do elenco" className="roster-status-page">
      <header className="roster-status-header">
        <Link to="/elenco" className="roster-status-back">
          ← Voltar
        </Link>
        <h1 className="roster-page-title">Alterar status do elenco</h1>
      </header>

      <form className="roster-status-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="roster-status-card">
        <div className="roster-status-player">
          <div className="roster-status-identity">
            <span className="roster-row__label">Jogador</span>
            <span className="roster-row__name">{formatPlayerIdentity(player)}</span>
          </div>
          <RosterStatusBadge
            status={player.rosterStatus}
            unavailabilityType={player.unavailabilityType}
          />
        </div>

        <Field>
          <FieldLabel htmlFor="edit-roster-status">Status do elenco</FieldLabel>
          <Select
            id="edit-roster-status"
            value={draftStatus}
            options={STATUS_OPTIONS}
            onChange={(event) => handleDraftStatusChange(event.target.value as RosterStatus)}
            disabled={saving}
          />
        </Field>

        {draftStatus === 'indisponivel' && reason && (
          <div className="roster-status-reason">
            <span className="roster-status-reason__label">Motivo informado pelo jogador</span>
            <p className="roster-status-reason__body">{reason}</p>
          </div>
        )}

        {draftStatus === 'indisponivel' && (
          <Field invalid={fieldError === 'unavailabilityType'}>
            <FieldLabel htmlFor="edit-unavailability-type">Tipo de indisponibilidade *</FieldLabel>
            <Select
              id="edit-unavailability-type"
              value={draftUnavailabilityType}
              placeholder="Selecione"
              options={UNAVAILABILITY_TYPE_OPTIONS}
              error={fieldError === 'unavailabilityType'}
              onChange={(event) => {
                setDraftUnavailabilityType(event.target.value as UnavailabilityType)
                if (fieldError === 'unavailabilityType') {
                  setFieldError(null)
                }
              }}
              disabled={saving}
            />
            {fieldError === 'unavailabilityType' && <FieldError>{UNAVAILABILITY_TYPE_ERROR}</FieldError>}
          </Field>
        )}

        {draftStatus === 'lesionado' && (
          <Field invalid={fieldError === 'expectedReturnAt'}>
            <FieldLabel htmlFor="edit-return-date">Data prevista de retorno</FieldLabel>
            <Input
              id="edit-return-date"
              type="date"
              min={minReturnDate}
              value={draftReturnDate}
              error={fieldError === 'expectedReturnAt'}
              onChange={(event) => {
                setDraftReturnDate(event.target.value)
                if (fieldError === 'expectedReturnAt') {
                  setFieldError(null)
                }
              }}
              disabled={saving}
            />
            {fieldError === 'expectedReturnAt' && <FieldError>{PAST_RETURN_DATE_ERROR}</FieldError>}
          </Field>
        )}

        <Field invalid={fieldError === 'note'}>
          <FieldLabel htmlFor="edit-roster-note">Observação</FieldLabel>
          <Textarea
            id="edit-roster-note"
            value={draftNote}
            maxLength={500}
            placeholder="Observação interna do staff, suspensão ou retorno..."
            error={fieldError === 'note'}
            onChange={(event) => {
              setDraftNote(event.target.value)
              if (fieldError === 'note') {
                setFieldError(null)
              }
            }}
            disabled={saving}
          />
          {fieldError === 'note' && <FieldError>{NOTE_TOO_LONG_ERROR}</FieldError>}
        </Field>

        <Alert variant="info" role="note">
          Alterar o status do elenco atualiza o cadastro geral do jogador e não altera a
          disponibilidade de um jogo específico.
        </Alert>

        {saveAlert && (
          <Alert variant="error" role="alert">
            {saveAlert}
          </Alert>
        )}
        </div>

        <div className="roster-status-footer">
          <Button
            type="button"
            variant="secondary"
            className="roster-status-cancel"
            onClick={leaveToRoster}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="default"
            className={
              saveFailure === 'network'
                ? 'roster-status-submit roster-status-submit--retry'
                : 'roster-status-submit'
            }
            disabled={saving}
          >
            {primaryLabel}
          </Button>
        </div>
      </form>
    </section>
  )
}
