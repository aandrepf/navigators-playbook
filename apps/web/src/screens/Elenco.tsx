import { useEffect, useState } from 'react'
import {
  ApiClientError,
  api,
  type RosterPlayer,
  type RosterStatus,
  type UnavailabilityType,
  type UnavailabilityTypeFilter,
  type UpdateRosterStatusPayload,
} from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { formatReturnDate } from '../lib/formatDate'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { EmptyState } from '../components/EmptyState'
import { RosterStatusBadge } from '../components/RosterStatusBadge'
import { InfoIcon, SearchIcon } from '../components/NavIcons'
import {
  Badge,
  Button,
  Card,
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
  Select,
  Textarea,
} from '../components/ui'

const UNIT_LABELS: Record<RosterPlayer['units'][number], string> = {
  ofensiva: 'Ofensiva',
  defesa: 'Defesa',
  special_teams: 'Special teams',
}

const UNIT_OPTIONS = [
  { value: '', label: 'Todas' },
  { value: 'ofensiva', label: 'Ofensiva' },
  { value: 'defesa', label: 'Defesa' },
  { value: 'special_teams', label: 'Special teams' },
]

const POSITION_OPTIONS = [
  { value: '', label: 'Todas' },
  { value: 'QB', label: 'QB' },
  { value: 'RB', label: 'RB' },
  { value: 'FB', label: 'FB' },
  { value: 'WR', label: 'WR' },
  { value: 'TE', label: 'TE' },
  { value: 'OL', label: 'OL' },
  { value: 'DL', label: 'DL' },
  { value: 'LB', label: 'LB' },
  { value: 'CB', label: 'CB' },
  { value: 'S', label: 'S' },
  { value: 'K', label: 'K' },
  { value: 'P', label: 'P' },
  { value: 'LS', label: 'LS' },
  { value: 'KR/PR', label: 'KR/PR' },
  { value: 'Gunner', label: 'Gunner' },
]

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'disponivel', label: 'Disponível' },
  { value: 'indisponivel', label: 'Indisponível (todos)' },
  { value: 'indisponivel:justificada', label: 'Indisponível — Justificada' },
  { value: 'indisponivel:injustificada', label: 'Indisponível — Injustificada' },
  { value: 'indisponivel:pendente', label: 'Indisponível — Aguardando análise' },
  { value: 'lesionado', label: 'Lesionado' },
  { value: 'reformado', label: 'Reformado' },
]

const MODAL_STATUS_OPTIONS = [
  { value: 'disponivel', label: 'Disponível' },
  { value: 'indisponivel', label: 'Indisponível' },
  { value: 'lesionado', label: 'Lesionado' },
  { value: 'reformado', label: 'Reformado' },
]

const UNAVAILABILITY_TYPE_OPTIONS = [
  { value: 'justificada', label: 'Justificada' },
  { value: 'injustificada', label: 'Injustificada' },
]

type RosterFetchState = {
  players: RosterPlayer[]
  loading: boolean
  error: string | null
  hasLoaded: boolean
}

function parseStatusFilter(value: string): {
  status?: RosterStatus
  unavailabilityType?: UnavailabilityTypeFilter
} {
  if (!value) {
    return {}
  }
  if (value.startsWith('indisponivel:')) {
    const type = value.slice('indisponivel:'.length) as UnavailabilityTypeFilter
    return { status: 'indisponivel', unavailabilityType: type }
  }
  return { status: value as RosterStatus }
}

function todayInSaoPaulo(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970'
  const month = parts.find((part) => part.type === 'month')?.value ?? '01'
  const day = parts.find((part) => part.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

function formatStatusAnnouncement(player: RosterPlayer): string {
  const playerName = player.name || player.email
  if (player.rosterStatus === 'disponivel') {
    return `Status do elenco de ${playerName} atualizado para Disponível.`
  }
  if (player.rosterStatus === 'reformado') {
    return `Status do elenco de ${playerName} atualizado para Reformado.`
  }
  if (player.rosterStatus === 'lesionado') {
    const formattedDate = formatReturnDate(player.expectedReturnAt)
    return formattedDate
      ? `Status do elenco de ${playerName} atualizado para Lesionado (retorno previsto: ${formattedDate}).`
      : `Status do elenco de ${playerName} atualizado para Lesionado.`
  }
  if (player.unavailabilityType === 'justificada') {
    return `Status do elenco de ${playerName} atualizado para Indisponível (Justificada).`
  }
  if (player.unavailabilityType === 'injustificada') {
    return `Status do elenco de ${playerName} atualizado para Indisponível (Injustificada).`
  }
  return `Status do elenco de ${playerName} atualizado para Indisponível (Aguardando análise).`
}

function countByStatus(players: RosterPlayer[], status: RosterStatus): number {
  return players.filter((player) => player.rosterStatus === status).length
}

type RosterContextBlock = {
  label: string
  value: string
  tone?: 'default' | 'injured' | 'empty'
}

function buildRosterContextBlocks(
  player: RosterPlayer,
  returnDate: string | undefined,
): RosterContextBlock[] {
  const reason = player.unavailabilityReason?.trim() || null
  const note = player.note?.trim() || null

  if (player.rosterStatus === 'lesionado') {
    if (returnDate && note) {
      return [
        {
          label: 'Observação / Retorno',
          value: `Retorno: ${returnDate} • ${note}`,
          tone: 'injured',
        },
      ]
    }
    if (returnDate) {
      return [
        {
          label: 'Observação / Retorno',
          value: `Retorno: ${returnDate}`,
          tone: 'injured',
        },
      ]
    }
    if (note) {
      return [
        {
          label: 'Observação / Retorno',
          value: note,
          tone: 'injured',
        },
      ]
    }
    return [{ label: 'Observação / Retorno', value: '—', tone: 'empty' }]
  }

  if (player.rosterStatus === 'indisponivel') {
    const isPending = player.unavailabilityType === null
    if (reason && note) {
      return [
        {
          label: 'Motivo (enviado pelo jogador)',
          value: reason,
          tone: 'default',
        },
        {
          label: 'Observação do staff',
          value: note,
          tone: 'default',
        },
      ]
    }
    if (reason) {
      return [
        {
          label: isPending ? 'Motivo (enviado pelo jogador)' : 'Motivo / Observação',
          value: reason,
          tone: 'default',
        },
      ]
    }
    if (note) {
      return [
        {
          label: 'Motivo / Observação',
          value: note,
          tone: 'default',
        },
      ]
    }
    return [{ label: 'Observação / Retorno', value: '—', tone: 'empty' }]
  }

  if (note) {
    return [{ label: 'Observação / Retorno', value: note, tone: 'default' }]
  }

  return [{ label: 'Observação / Retorno', value: '—', tone: 'empty' }]
}

export function Elenco() {
  const { state } = useAuth()
  const [search, setSearch] = useState('')
  const [unitFilter, setUnitFilter] = useState('')
  const [positionFilter, setPositionFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [statusAnnouncement, setStatusAnnouncement] = useState<string | null>(null)
  const [rosterState, setRosterState] = useState<RosterFetchState>({
    players: [],
    loading: true,
    error: null,
    hasLoaded: false,
  })

  // Edit status modal state
  const [editingPlayer, setEditingPlayer] = useState<RosterPlayer | null>(null)
  const [draftStatus, setDraftStatus] = useState<RosterStatus>('disponivel')
  const [draftUnavailabilityType, setDraftUnavailabilityType] = useState<UnavailabilityType | ''>('')
  const [draftReturnDate, setDraftReturnDate] = useState('')
  const [draftNote, setDraftNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<
    'unavailabilityType' | 'expectedReturnAt' | 'note' | null
  >(null)
  const [saving, setSaving] = useState(false)

  const canLoadRoster =
    state.status === 'authenticated' &&
    state.user.role === 'staff' &&
    state.user.approvalState === 'ativo'

  useEffect(() => {
    if (!canLoadRoster) {
      return
    }

    let cancelled = false

    async function fetchRoster() {
      try {
        const parsedStatus = parseStatusFilter(statusFilter)
        const { players } = await api.roster.list({
          search: search || undefined,
          unit: unitFilter || undefined,
          position: positionFilter || undefined,
          status: parsedStatus.status,
          unavailabilityType: parsedStatus.unavailabilityType,
        })
        if (!cancelled) {
          setRosterState({
            players,
            loading: false,
            error: null,
            hasLoaded: true,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setRosterState((prev) => ({
            ...prev,
            loading: false,
            error:
              err instanceof Error
                ? err.message
                : 'Não foi possível carregar o elenco.',
          }))
        }
      }
    }

    void fetchRoster()

    return () => {
      cancelled = true
    }
  }, [canLoadRoster, search, unitFilter, positionFilter, statusFilter, retryCount])

  if (state.status === 'authenticated' && state.user.role !== 'staff') {
    return (
      <EmptyState
        title="Acesso restrito"
        subtitle="A tela Elenco é exclusiva do staff."
      />
    )
  }

  if (state.status === 'authenticated' && state.user.approvalState === 'pendente') {
    return (
      <EmptyState
        title="Acesso bloqueado"
        subtitle="Seu cadastro como staff ainda está pendente de aprovação. Aguarde a liberação de um Head Coach."
      />
    )
  }

  if (state.status === 'loading') {
    return <LoadingState label="Carregando elenco" />
  }

  if (state.status === 'error') {
    return <ErrorState message={state.error} onRetry={() => window.location.reload()} />
  }

  const handleSearchChange = (value: string) => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setSearch(value)
  }

  const handleUnitChange = (value: string) => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setUnitFilter(value)
  }

  const handlePositionChange = (value: string) => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setPositionFilter(value)
  }

  const handleStatusChange = (value: string) => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setStatusFilter(value)
  }

  const handleClearFilters = () => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setSearch('')
    setUnitFilter('')
    setPositionFilter('')
    setStatusFilter('')
  }

  const handleRetry = () => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setRetryCount((prev) => prev + 1)
  }

  const handleOpenEditDialog = (player: RosterPlayer) => {
    setEditingPlayer(player)
    setDraftStatus(player.rosterStatus)
    setDraftUnavailabilityType(player.unavailabilityType ?? '')
    setDraftReturnDate(player.expectedReturnAt ? player.expectedReturnAt.slice(0, 10) : '')
    setDraftNote(player.note ?? '')
    setFormError(null)
    setFieldError(null)
  }

  const handleCloseEditDialog = () => {
    if (saving) return
    setEditingPlayer(null)
    setFormError(null)
    setFieldError(null)
  }

  const handleDraftStatusChange = (nextStatus: RosterStatus) => {
    setDraftStatus(nextStatus)
    setFormError(null)
    setFieldError(null)
    if (nextStatus !== 'indisponivel') {
      setDraftUnavailabilityType('')
    }
    if (nextStatus !== 'lesionado') {
      setDraftReturnDate('')
    }
  }

  const handleSubmitStatusEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingPlayer) return

    setFormError(null)
    setFieldError(null)

    if (draftStatus === 'indisponivel' && !draftUnavailabilityType) {
      setFieldError('unavailabilityType')
      setFormError('Escolha se a indisponibilidade é justificada ou injustificada antes de salvar.')
      return
    }

    if (draftStatus === 'lesionado' && draftReturnDate && draftReturnDate < todayInSaoPaulo()) {
      setFieldError('expectedReturnAt')
      setFormError('A data prevista de retorno não pode estar no passado.')
      return
    }

    const trimmedNote = draftNote.trim()
    if (trimmedNote.length > 500) {
      setFieldError('note')
      setFormError('A observação pode ter no máximo 500 caracteres.')
      return
    }

    const payload: UpdateRosterStatusPayload = {
      rosterStatus: draftStatus,
      note: trimmedNote || null,
    }

    if (draftStatus === 'indisponivel' && draftUnavailabilityType) {
      payload.unavailabilityType = draftUnavailabilityType
      payload.expectedUnavailabilityReason = editingPlayer.unavailabilityReason ?? null
    }

    if (draftStatus === 'lesionado') {
      payload.expectedReturnAt = draftReturnDate || null
    }

    setSaving(true)
    try {
      const { player: updatedPlayer } = await api.roster.updateStatus(editingPlayer.id, payload)
      setRosterState((prev) => ({
        ...prev,
        players: prev.players.map((item) =>
          item.id === updatedPlayer.id ? updatedPlayer : item,
        ),
      }))
      setStatusAnnouncement(formatStatusAnnouncement(updatedPlayer))
      setEditingPlayer(null)
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setFormError(
          err.message ||
            'O jogador atualizou o motivo enquanto você revisava. Revise o novo texto antes de classificar.',
        )
        try {
          const parsedStatus = parseStatusFilter(statusFilter)
          const { players: refreshedPlayers } = await api.roster.list({
            search: search || undefined,
            unit: unitFilter || undefined,
            position: positionFilter || undefined,
            status: parsedStatus.status,
            unavailabilityType: parsedStatus.unavailabilityType,
          })
          setRosterState((prev) => ({
            ...prev,
            players: refreshedPlayers,
            loading: false,
            error: null,
          }))
          let refreshedTarget = refreshedPlayers.find((item) => item.id === editingPlayer.id)
          if (
            !refreshedTarget &&
            (search.trim() || unitFilter || positionFilter || statusFilter)
          ) {
            const { players: allPlayers } = await api.roster.list()
            refreshedTarget = allPlayers.find((item) => item.id === editingPlayer.id)
          }
          if (refreshedTarget) {
            setEditingPlayer(refreshedTarget)
          }
        } catch {
          // Mantém o alerta de conflito visível mesmo se o recarregamento falhar.
        }
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : 'Não foi possível salvar a alteração de status do elenco.',
        )
      }
    } finally {
      setSaving(false)
    }
  }

  if (!rosterState.hasLoaded && rosterState.loading) {
    return <LoadingState label="Carregando elenco" />
  }

  if (!rosterState.hasLoaded && rosterState.error) {
    return <ErrorState message={rosterState.error} onRetry={handleRetry} />
  }

  const hasActiveFilters = Boolean(
    search.trim() || unitFilter || positionFilter || statusFilter,
  )
  const { players } = rosterState

  const summaryItems = [
    { label: 'Disponíveis', count: countByStatus(players, 'disponivel') },
    { label: 'Indisponíveis', count: countByStatus(players, 'indisponivel') },
    { label: 'Lesionados', count: countByStatus(players, 'lesionado') },
    { label: 'Reformados', count: countByStatus(players, 'reformado') },
  ]

  const minReturnDate = todayInSaoPaulo()

  return (
    <section aria-label="Elenco" className="stack-md">
      <SectionHeading
        title="Elenco"
        body="Lista completa do time com posições, unidades e status do elenco."
        justification="space-between"
      >
        <Button variant="default">Registrar jogador</Button>
      </SectionHeading>

      <div className="roster-summary-grid" aria-live="polite">
        {summaryItems.map((item) => (
          <div key={item.label} className="roster-summary-card">
            <span className="roster-summary-card__count">{item.count}</span>
            <span className="roster-summary-card__label">{item.label}</span>
          </div>
        ))}
      </div>

      {statusAnnouncement && (
        <div role="status" aria-live="polite" className="roster-status-feedback">
          {statusAnnouncement}
        </div>
      )}

      <Card className="roster-filters-card">
        <div className="roster-filters">
          <Field>
            <FieldLabel htmlFor="elenco-search">Buscar jogador</FieldLabel>
            <div className="search-input-wrap">
              <SearchIcon size={18} className="search-input-wrap__icon" />
              <Input
                type="search"
                id="elenco-search"
                placeholder="Buscar jogador"
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
              />
            </div>
          </Field>

          <Field>
            <FieldLabel htmlFor="elenco-unit">Unidade</FieldLabel>
            <Select
              id="elenco-unit"
              value={unitFilter}
              options={UNIT_OPTIONS}
              onChange={(event) => handleUnitChange(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="elenco-position">Posição</FieldLabel>
            <Select
              id="elenco-position"
              value={positionFilter}
              options={POSITION_OPTIONS}
              onChange={(event) => handlePositionChange(event.target.value)}
            />
          </Field>

          <Field className="roster-filters__status">
            <FieldLabel htmlFor="elenco-status">Status do elenco</FieldLabel>
            <Select
              id="elenco-status"
              value={statusFilter}
              options={STATUS_FILTER_OPTIONS}
              onChange={(event) => handleStatusChange(event.target.value)}
            />
          </Field>
        </div>
      </Card>

      {rosterState.loading ? (
        <LoadingState label="Carregando elenco" />
      ) : rosterState.error ? (
        <ErrorState message={rosterState.error} onRetry={handleRetry} />
      ) : players.length === 0 ? (
        <EmptyState
          title="Nenhum jogador encontrado"
          subtitle={
            hasActiveFilters
              ? 'Nenhum jogador corresponde aos filtros aplicados.'
              : 'Ainda não há jogadores cadastrados no elenco deste time.'
          }
          actionLabel={hasActiveFilters ? 'Limpar filtros' : undefined}
          onAction={hasActiveFilters ? handleClearFilters : undefined}
        />
      ) : (
        <div className="roster-list-wrapper" aria-live="polite">
          {players.map((player) => {
            const returnDate = formatReturnDate(player.expectedReturnAt)
            const displayName = player.name || player.email
            const isLongBadge = player.rosterStatus === 'indisponivel'
            const unitsText =
              player.units.length > 0
                ? player.units.map((unit) => UNIT_LABELS[unit] ?? unit).join(', ')
                : '—'
            const approvedPositions = player.positions.filter(
              (pos) => pos.approvalState === 'aprovada',
            )
            const pendingPositions = player.positions.filter(
              (pos) => pos.approvalState === 'pendente',
            )
            const approvedPositionsText = approvedPositions.map((pos) => pos.position).join(', ')
            const contextBlocks = buildRosterContextBlocks(player, returnDate)

            return (
              <article
                key={player.id}
                className="roster-row"
                data-slot="card"
                data-long-badge={isLongBadge ? 'true' : 'false'}
              >
                <div className="roster-row__status">
                  <RosterStatusBadge
                    status={player.rosterStatus}
                    unavailabilityType={player.unavailabilityType}
                  />
                </div>

                <div className="roster-row__cell roster-row__player">
                  <span className="roster-row__label">Jogador</span>
                  <span className="roster-row__name">{displayName}</span>
                </div>

                <div className="roster-row__cell roster-row__unit">
                  <span className="roster-row__label">Unidade</span>
                  <span className="roster-row__unit-value">{unitsText}</span>
                </div>

                <div className="roster-row__cell roster-row__positions">
                  <span className="roster-row__label">Posições</span>
                  <div className="roster-row__positions-value">
                    {player.positions.length === 0 ? (
                      <span className="roster-row__positions-text">Sem posição definida</span>
                    ) : (
                      <>
                        {approvedPositionsText && (
                          <span className="roster-row__positions-text">
                            {approvedPositionsText}
                          </span>
                        )}
                        {pendingPositions.map((pos) => (
                          <Badge
                            key={`${pos.unit}-${pos.position}`}
                            variant="position"
                            className="roster-pending-pos-pill"
                          >
                            {pos.position} (pendente)
                          </Badge>
                        ))}
                      </>
                    )}
                  </div>
                </div>

                <div className="roster-row__cell roster-row__context">
                  {contextBlocks.map((block, index) => (
                    <div
                      key={`${block.label}-${index}`}
                      className={
                        index > 0
                          ? 'roster-row__context-block roster-row__context-block--secondary'
                          : 'roster-row__context-block'
                      }
                    >
                      <span className="roster-row__label">{block.label}</span>
                      <p
                        className={
                          block.tone === 'injured'
                            ? 'roster-row__context-value roster-row__context-value--injured'
                            : block.tone === 'empty'
                              ? 'roster-row__context-value roster-row__context-value--empty'
                              : 'roster-row__context-value'
                        }
                      >
                        {block.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="roster-row__actions">
                  <Button
                    variant="secondary"
                    className="roster-row__action-btn"
                    aria-label={`Alterar status de ${displayName}`}
                    onClick={() => handleOpenEditDialog(player)}
                  >
                    Alterar status
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Dialog
        open={Boolean(editingPlayer)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            handleCloseEditDialog()
          }
        }}
      >
        <DialogContent className="roster-edit-dialog">
          {editingPlayer && (
            <form onSubmit={(event) => void handleSubmitStatusEdit(event)} noValidate>
              <DialogHeader>
                <DialogTitle>Alterar status do elenco</DialogTitle>
                <DialogDescription>
                  {editingPlayer.name || editingPlayer.email}
                  {editingPlayer.positions.length > 0
                    ? ` • ${editingPlayer.positions.map((p) => p.position).join(' / ')}`
                    : ''}
                </DialogDescription>
              </DialogHeader>

              <div className="stack-sm">
                <Field>
                  <FieldLabel htmlFor="edit-roster-status">Status do elenco</FieldLabel>
                  <Select
                    id="edit-roster-status"
                    value={draftStatus}
                    options={MODAL_STATUS_OPTIONS}
                    onChange={(event) =>
                      handleDraftStatusChange(event.target.value as RosterStatus)
                    }
                    disabled={saving}
                  />
                </Field>

                {draftStatus === 'indisponivel' && (
                  <>
                    {editingPlayer.unavailabilityReason && (
                      <div className="unavailability-reason-box">
                        <span className="unavailability-reason-box__label">
                          Motivo informado pelo jogador
                        </span>
                        <p className="unavailability-reason-box__body">
                          {editingPlayer.unavailabilityReason}
                        </p>
                      </div>
                    )}

                    <Field>
                      <FieldLabel htmlFor="edit-unavailability-type">
                        Tipo de indisponibilidade
                      </FieldLabel>
                      <Select
                        id="edit-unavailability-type"
                        value={draftUnavailabilityType}
                        placeholder="Selecione o tipo"
                        options={UNAVAILABILITY_TYPE_OPTIONS}
                        error={fieldError === 'unavailabilityType'}
                        onChange={(event) => {
                          setDraftUnavailabilityType(event.target.value as UnavailabilityType)
                          if (fieldError === 'unavailabilityType') {
                            setFieldError(null)
                            setFormError(null)
                          }
                        }}
                        disabled={saving}
                      />
                      {fieldError === 'unavailabilityType' && (
                        <FieldError>
                          Escolha se a indisponibilidade é justificada ou injustificada.
                        </FieldError>
                      )}
                    </Field>
                  </>
                )}

                {draftStatus === 'lesionado' && (
                  <Field>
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
                          setFormError(null)
                        }
                      }}
                      disabled={saving}
                    />
                    <FieldHint>Opcional. Informe uma data igual ou posterior a hoje.</FieldHint>
                    {fieldError === 'expectedReturnAt' && (
                      <FieldError>A data prevista de retorno não pode estar no passado.</FieldError>
                    )}
                  </Field>
                )}

                <Field>
                  <FieldLabel htmlFor="edit-roster-note">Observação</FieldLabel>
                  <Textarea
                    id="edit-roster-note"
                    value={draftNote}
                    maxLength={500}
                    placeholder="Ex.: fisioterapia em andamento, suspensão disciplinar ou previsão de liberação..."
                    error={fieldError === 'note'}
                    onChange={(event) => {
                      setDraftNote(event.target.value)
                      if (fieldError === 'note') {
                        setFieldError(null)
                        setFormError(null)
                      }
                    }}
                    disabled={saving}
                  />
                  <FieldHint>
                    Opcional (até 500 caracteres). Para suspensão disciplinar, use Indisponível
                    (Injustificada) e registre o motivo na observação.
                  </FieldHint>
                </Field>

                <div className="profile-callout" role="note">
                  <InfoIcon size={18} className="profile-callout__icon" />
                  <p className="profile-callout__body">
                    Alterar o status do elenco atualiza o cadastro geral do jogador e não altera a
                    disponibilidade de um jogo específico.
                  </p>
                </div>

                {formError && !fieldError && (
                  <div role="alert" className="roster-dialog-error">
                    {formError}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseEditDialog}
                  disabled={saving}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  loading={saving}
                  loadingLabel="Salvando..."
                >
                  Salvar alteração
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
