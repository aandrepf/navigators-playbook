import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api, type RosterPlayer, type RosterStatus, type UnavailabilityTypeFilter } from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { formatReturnDate } from '../lib/formatDate'
import { canAccessStaffArea, isPendingStaff, isRejectedStaff } from '../lib/permissions'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { EmptyState } from '../components/EmptyState'
import { DescribedBadge } from '../components/DescribedBadge'
import { RosterStatusBadge } from '../components/RosterStatusBadge'
import { PendingClockLabel, SearchIcon, UnavailabilityMarkLabel } from '../components/NavIcons'
import { Alert, Input, Select } from '../components/ui'
import { ROSTER_STATUS_ANNOUNCEMENT_KEY } from './rosterStatusEdit'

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
  {
    value: 'indisponivel:justificada',
    label: (
      <UnavailabilityMarkLabel kind="justificada">Indisponível</UnavailabilityMarkLabel>
    ),
  },
  {
    value: 'indisponivel:injustificada',
    label: (
      <UnavailabilityMarkLabel kind="injustificada">Indisponível</UnavailabilityMarkLabel>
    ),
  },
  {
    value: 'indisponivel:pendente',
    label: (
      <PendingClockLabel tone="status" label="Aguardando análise">
        Indisponível
      </PendingClockLabel>
    ),
  },
  { value: 'lesionado', label: 'Lesionado' },
  { value: 'reformado', label: 'Reformado' },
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

function readRosterStatusAnnouncement(state: unknown): string | null {
  if (!state || typeof state !== 'object' || !(ROSTER_STATUS_ANNOUNCEMENT_KEY in state)) {
    return null
  }
  const value = (state as Record<string, unknown>)[ROSTER_STATUS_ANNOUNCEMENT_KEY]
  return typeof value === 'string' && value.trim() ? value : null
}

export function Elenco() {
  const { state } = useAuth()
  const location = useLocation()
  const statusAnnouncement = readRosterStatusAnnouncement(location.state)
  const [search, setSearch] = useState('')
  const [unitFilter, setUnitFilter] = useState('')
  const [positionFilter, setPositionFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [rosterState, setRosterState] = useState<RosterFetchState>({
    players: [],
    loading: true,
    error: null,
    hasLoaded: false,
  })

  const canLoadRoster =
    state.status === 'authenticated' && canAccessStaffArea(state.user)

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
      <EmptyState
        title="Acesso restrito"
        subtitle="A tela Elenco é exclusiva do staff."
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
  const totalPlayersLabel =
    players.length === 1 ? '1 jogador' : `${players.length} jogadores`

  return (
    <section aria-label="Elenco" className="roster-page">
      <div className="roster-header-bar">
        <h1 className="roster-page-title">Elenco</h1>
        <span
          className="roster-total-pill roster-total-pill--mobile"
          aria-live="polite"
          data-testid="roster-total-mobile"
        >
          {totalPlayersLabel}
        </span>
      </div>

      {statusAnnouncement && (
        <Alert variant="success" role="status" aria-live="polite">
          {statusAnnouncement}
        </Alert>
      )}

      <div className="roster-controls-bar">
        <div className="roster-search-wrap">
          <Input
            type="search"
            id="elenco-search"
            aria-label="Pesquisar por nome ou posição"
            placeholder="Pesquisar por nome ou posição..."
            className="roster-search-input"
            value={search}
            onChange={(event) => handleSearchChange(event.target.value)}
          />
          <SearchIcon size={16} strokeWidth={1.75} className="roster-search-wrap__icon" />
        </div>

        <div className="roster-inline-filters-group">
          <div className="roster-inline-filters">
            <Select
              id="elenco-unit"
              aria-label="Unidade"
              prefix="Unidade:"
              mobilePrefix="Unid.:"
              value={unitFilter}
              options={UNIT_OPTIONS}
              className="roster-filter-trigger"
              onChange={(event) => handleUnitChange(event.target.value)}
            />

            <Select
              id="elenco-position"
              aria-label="Posição"
              prefix="Posição:"
              mobilePrefix="Pos.:"
              value={positionFilter}
              options={POSITION_OPTIONS}
              className="roster-filter-trigger"
              onChange={(event) => handlePositionChange(event.target.value)}
            />

            <Select
              id="elenco-status"
              aria-label="Status do elenco"
              prefix="Status:"
              menuAlign="end"
              value={statusFilter}
              options={STATUS_FILTER_OPTIONS}
              className="roster-filter-trigger"
              onChange={(event) => handleStatusChange(event.target.value)}
            />
          </div>

          <div className="roster-total-desktop" aria-live="polite">
            <span className="roster-total-label">Total</span>
            <span className="roster-total-pill" data-testid="roster-total-desktop">
              {totalPlayersLabel}
            </span>
          </div>
        </div>
      </div>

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
                data-pending-positions={pendingPositions.length > 0 ? 'true' : 'false'}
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
                        {pendingPositions.map((pos) => (
                          <DescribedBadge
                            key={`${pos.unit}-${pos.position}`}
                            variant="unavailable"
                            className="position-pill--pending"
                            description={`${pos.position} — Aguardando validação`}
                          >
                            <PendingClockLabel tone="position" label="Aguardando validação">
                              {pos.position}
                            </PendingClockLabel>
                          </DescribedBadge>
                        ))}
                        {approvedPositionsText && (
                          <span className="roster-row__positions-text">
                            {approvedPositionsText}
                          </span>
                        )}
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
                  <Link
                    to={`/elenco/ajustar-status/${encodeURIComponent(player.id)}`}
                    className="ui-btn roster-row__action-btn"
                    data-variant="secondary"
                    data-size="default"
                    aria-label={`Alterar status de ${displayName}`}
                  >
                    Alterar status
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}

    </section>
  )
}
