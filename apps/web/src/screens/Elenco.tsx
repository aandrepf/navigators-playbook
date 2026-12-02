import { useEffect, useState } from 'react'
import { api, type RosterPlayer, type RosterStatus } from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { formatReturnDate } from '../lib/formatDate'
import { LoadingState } from '../components/LoadingState'
import { ErrorState } from '../components/ErrorState'
import { EmptyState } from '../components/EmptyState'
import { RosterStatusBadge } from '../components/RosterStatusBadge'
import { UnitBadge } from '../components/UnitBadge'
import { SearchIcon } from '../components/NavIcons'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  FieldLabel,
  Input,
  SectionHeading,
  Select,
} from '../components/ui'

const UNIT_OPTIONS = [
  { value: '', label: 'Todas' },
  { value: 'ofensiva', label: 'Ofensiva' },
  { value: 'defesa', label: 'Defesa' },
  { value: 'special_teams', label: 'Special teams' },
]

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'disponivel', label: 'Disponível' },
  { value: 'indisponivel', label: 'Indisponível' },
  { value: 'lesionado', label: 'Lesionado' },
  { value: 'reformado', label: 'Reformado' },
]

type RosterFetchState = {
  players: RosterPlayer[]
  loading: boolean
  error: string | null
  hasLoaded: boolean
}

function countByStatus(players: RosterPlayer[], status: RosterStatus): number {
  return players.filter((player) => player.rosterStatus === status).length
}

export function Elenco() {
  const { state } = useAuth()
  const [search, setSearch] = useState('')
  const [unitFilter, setUnitFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [rosterState, setRosterState] = useState<RosterFetchState>({
    players: [],
    loading: true,
    error: null,
    hasLoaded: false,
  })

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
        const { players } = await api.roster.list({
          search: search || undefined,
          unit: unitFilter || undefined,
          status: statusFilter || undefined,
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
  }, [canLoadRoster, search, unitFilter, statusFilter, retryCount])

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

  const handleStatusChange = (value: string) => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setStatusFilter(value)
  }

  const handleClearFilters = () => {
    setRosterState((prev) => ({ ...prev, loading: true, error: null }))
    setSearch('')
    setUnitFilter('')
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

  const hasActiveFilters = Boolean(search.trim() || unitFilter || statusFilter)
  const { players } = rosterState

  const summaryItems = [
    { label: 'Disponíveis', count: countByStatus(players, 'disponivel') },
    { label: 'Indisponíveis', count: countByStatus(players, 'indisponivel') },
    { label: 'Lesionados', count: countByStatus(players, 'lesionado') },
    { label: 'Reformados', count: countByStatus(players, 'reformado') },
  ]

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
            <FieldLabel htmlFor="elenco-status">Status do elenco</FieldLabel>
            <Select
              id="elenco-status"
              value={statusFilter}
              options={STATUS_OPTIONS}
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
          <div className="roster-table-header" aria-hidden="true">
            <span>Jogador</span>
            <span>Posições</span>
            <span>Unidades</span>
            <span>Status do elenco</span>
            <span>Observação</span>
          </div>

          {players.map((player) => {
            const returnDate = formatReturnDate(player.expectedReturnAt)
            return (
              <article key={player.id} className="roster-row" data-slot="card">
                <div className="roster-row__identity">
                  <Avatar alt={player.name || player.email} size="default" />
                  <div className="roster-row__identity-text">
                    <div className="roster-row__name">{player.name || player.email}</div>
                    {player.name && <div className="roster-row__email">{player.email}</div>}
                  </div>
                </div>

                <div className="roster-row__meta-group">
                  {player.positions.length > 0 ? (
                    player.positions.map((pos) => (
                      <Badge key={`${pos.unit}-${pos.position}`} variant="position">
                        {pos.position}
                      </Badge>
                    ))
                  ) : (
                    <span className="roster-row__email">Sem posição</span>
                  )}
                </div>

                <div className="roster-row__meta-group">
                  {player.units.length > 0 ? (
                    player.units.map((unit) => <UnitBadge key={unit} unit={unit} />)
                  ) : (
                    <span className="roster-row__email">Sem unidade</span>
                  )}
                </div>

                <div>
                  <RosterStatusBadge status={player.rosterStatus} returnDate={returnDate} />
                </div>

                <p
                  className={
                    player.note ? 'roster-row__note' : 'roster-row__note roster-row__note--empty'
                  }
                >
                  {player.note || 'Sem observação'}
                </p>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
