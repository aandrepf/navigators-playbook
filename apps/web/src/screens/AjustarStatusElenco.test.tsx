import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Elenco } from './Elenco'
import { AjustarStatusElenco } from './AjustarStatusElenco'
import { renderWithAuth, server } from '../test/test-utils'
import {
  mockAdmin,
  mockPendingStaff,
  mockRejectedStaff,
  mockRosterPlayers,
  mockStaff,
  mockUser,
} from '../mocks/handlers'

function renderRoster(route: string) {
  return renderWithAuth(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="/elenco" element={<Elenco />} />
        <Route path="/elenco/ajustar-status/:jogadorId" element={<AjustarStatusElenco />} />
      </Routes>
    </MemoryRouter>,
    { route },
  )
}

function mockStaffSession() {
  server.use(
    http.get('/auth/session', () => {
      return HttpResponse.json({ user: mockStaff })
    }),
  )
}

describe('AjustarStatusElenco', () => {
  it('opens the status page from the roster card and keeps the saved badge when the dropdown changes', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderRoster('/elenco')

    await user.click(await screen.findByRole('link', { name: /alterar status de rafael costa/i }))

    expect(await screen.findByRole('heading', { name: 'Alterar status do elenco' })).toBeInTheDocument()
    expect(screen.getByText('Rafael Costa • Ofensiva (WR)')).toBeInTheDocument()
    expect(document.querySelector('.roster-status-badge')).toHaveTextContent('Disponível')
    expect(screen.getByLabelText('Observação')).toHaveValue('Apto para jogo')
    const infoNote = screen.getByRole('note')
    expect(infoNote).toHaveAttribute('data-slot', 'alert')
    expect(infoNote).toHaveAttribute('data-variant', 'info')
    expect(infoNote).toHaveTextContent(
      'Alterar o status do elenco atualiza o cadastro geral do jogador e não altera a disponibilidade de um jogo específico.',
    )
    expect(screen.queryByLabelText(/data prevista de retorno/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/tipo de indisponibilidade/i)).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Status do elenco'))
    await user.click(screen.getByRole('option', { name: 'Reformado' }))

    expect(screen.getByRole('combobox', { name: 'Status do elenco' })).toHaveTextContent('Reformado')
    expect(document.querySelector('.roster-status-badge')).toHaveTextContent('Disponível')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    const card = document.querySelector('.roster-status-card')
    const footer = document.querySelector('.roster-status-footer')
    expect(card?.contains(footer)).toBe(false)
    expect(card?.parentElement?.tagName).toBe('FORM')
    expect(card?.parentElement).toBe(footer?.parentElement)
    expect(screen.getByRole('button', { name: 'Salvar alteração' })).toHaveClass('roster-status-submit')
    expect(screen.getByRole('button', { name: 'Salvar alteração' })).not.toHaveClass(
      'roster-status-submit--retry',
    )
  })

  it('shows the conditional blocks for Indisponível and Lesionado and clears the return date when the status changes', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderRoster('/elenco/ajustar-status/roster-5')

    expect(await screen.findByText('Thiago Martins • Ofensiva (TE)')).toBeInTheDocument()
    const pendingClock = screen.getByRole('img', { name: 'Aguardando análise' })
    expect(pendingClock).toHaveAttribute('data-icon', 'clock')
    expect(pendingClock.closest('[data-slot="badge"]')).toHaveTextContent(/^Indisponível$/)
    expect(screen.getByText('Motivo informado pelo jogador')).toBeInTheDocument()
    expect(screen.getByText('Prova da faculdade no domingo')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /tipo de indisponibilidade/i })).toHaveTextContent(
      'Selecione',
    )
    expect(screen.queryByLabelText(/data prevista de retorno/i)).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Status do elenco'))
    await user.click(screen.getByRole('option', { name: 'Lesionado' }))

    const dateInput = screen.getByLabelText('Data prevista de retorno')
    fireEvent.change(dateInput, { target: { value: '2027-03-01' } })
    expect(screen.queryByText('Motivo informado pelo jogador')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/tipo de indisponibilidade/i)).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Status do elenco'))
    await user.click(screen.getByRole('option', { name: 'Disponível' }))

    expect(screen.queryByLabelText(/data prevista de retorno/i)).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Status do elenco'))
    await user.click(screen.getByRole('option', { name: 'Lesionado' }))
    expect(screen.getByLabelText('Data prevista de retorno')).toHaveValue('')
  })

  it('does not send Indisponível without a type and returns to the roster with an announcement after a valid save', async () => {
    mockStaffSession()
    const user = userEvent.setup()
    const captured: Array<Record<string, unknown>> = []
    let players = mockRosterPlayers.map((player) => ({ ...player }))

    server.use(
      http.get('/roster', () => HttpResponse.json({ players })),
      http.patch('/roster/:playerId/status', async ({ params, request }) => {
        const body = (await request.json()) as Record<string, unknown>
        captured.push(body)
        const target = players.find((player) => player.id === params.playerId)!
        const updated = {
          ...target,
          rosterStatus: 'indisponivel' as const,
          unavailabilityType: 'injustificada' as const,
          unavailabilityReason: target.unavailabilityReason,
          note: 'Suspensão por ausência sem aviso',
        }
        players = players.map((player) => (player.id === updated.id ? updated : player))
        return HttpResponse.json({ player: updated })
      }),
    )

    renderRoster('/elenco/ajustar-status/roster-5')

    await screen.findByText('Prova da faculdade no domingo')
    await user.click(screen.getByRole('button', { name: 'Salvar alteração' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Escolha se a indisponibilidade é justificada ou injustificada.',
    )
    expect(screen.getByRole('heading', { name: 'Alterar status do elenco' })).toBeInTheDocument()
    expect(captured).toHaveLength(0)

    await user.click(screen.getByLabelText(/tipo de indisponibilidade/i))
    await user.click(screen.getByRole('option', { name: 'Injustificada' }))
    await user.type(screen.getByLabelText('Observação'), 'Suspensão por ausência sem aviso')
    await user.click(screen.getByRole('button', { name: 'Salvar alteração' }))

    expect(await screen.findByRole('heading', { name: 'Elenco' })).toBeInTheDocument()
    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('data-slot', 'alert')
    expect(status).toHaveAttribute('data-variant', 'success')
    expect(status).toHaveTextContent(
      'Status do elenco de Thiago Martins atualizado para Indisponível (Injustificada).',
    )
    const unjustifiedMark = screen.getByRole('img', { name: 'Injustificada' })
    expect(unjustifiedMark).toHaveAttribute('data-icon', 'circle-x')
    expect(unjustifiedMark.closest('[data-slot="badge"]')).toHaveTextContent(/^Indisponível$/)
    expect(screen.getByText('Suspensão por ausência sem aviso')).toBeInTheDocument()
    expect(captured[0]).toMatchObject({
      rosterStatus: 'indisponivel',
      unavailabilityType: 'injustificada',
      expectedUnavailabilityReason: 'Prova da faculdade no domingo',
      note: 'Suspensão por ausência sem aviso',
    })
  })

  it('rejects a past return date and keeps a server failure on the page until retry succeeds', async () => {
    mockStaffSession()
    const user = userEvent.setup()
    const captured: Array<Record<string, unknown>> = []
    let fail = true

    server.use(
      http.patch('/roster/:playerId/status', async ({ params, request }) => {
        const body = (await request.json()) as Record<string, unknown>
        captured.push(body)
        if (fail) {
          return HttpResponse.json({ error: 'falha interna' }, { status: 500 })
        }
        const target = mockRosterPlayers.find((player) => player.id === params.playerId)!
        return HttpResponse.json({
          player: {
            ...target,
            rosterStatus: 'lesionado',
            unavailabilityType: null,
            expectedReturnAt: '2027-02-10',
            note: target.note,
          },
        })
      }),
    )

    renderRoster('/elenco/ajustar-status/roster-2')

    const dateInput = await screen.findByLabelText('Data prevista de retorno')
    fireEvent.change(dateInput, { target: { value: '2020-01-01' } })
    await user.click(screen.getByRole('button', { name: 'Salvar alteração' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A data prevista de retorno não pode estar no passado.',
    )
    expect(captured).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'Alterar status do elenco' })).toBeInTheDocument()

    fireEvent.change(dateInput, { target: { value: '2027-02-10' } })
    await user.click(screen.getByRole('button', { name: 'Salvar alteração' }))

    const saveErrorAlert = await screen.findByRole('alert')
    expect(saveErrorAlert).toHaveAttribute('data-slot', 'alert')
    expect(saveErrorAlert).toHaveAttribute('data-variant', 'error')
    expect(saveErrorAlert).toHaveTextContent(
      'Não foi possível salvar a alteração de status do elenco.',
    )
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toHaveClass(
      'roster-status-submit--retry',
    )
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled()
    expect(screen.getByRole('heading', { name: 'Alterar status do elenco' })).toBeInTheDocument()

    fail = false
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('heading', { name: 'Elenco' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/lesionado \(retorno previsto: 10\/02\/2027\)/i)
    expect(captured).toHaveLength(2)
    expect(captured[0]).toEqual(captured[1])
  })

  it('keeps a 409 conflict on the page, refreshes the player reason, and saves with the new expected reason', async () => {
    mockStaffSession()
    const user = userEvent.setup()
    const captured: Array<Record<string, unknown>> = []
    let rosterFetchCount = 0

    server.use(
      http.get('/roster', () => {
        rosterFetchCount += 1
        const updatedList =
          rosterFetchCount >= 2
            ? mockRosterPlayers.map((player) =>
                player.id === 'roster-5'
                  ? { ...player, unavailabilityReason: 'Prova reagendada para segunda-feira' }
                  : player,
              )
            : mockRosterPlayers
        return HttpResponse.json({ players: updatedList })
      }),
      http.patch('/roster/:playerId/status', async ({ params, request }) => {
        const body = (await request.json()) as Record<string, unknown>
        captured.push(body)
        if (captured.length === 1) {
          return HttpResponse.json(
            {
              error:
                'O jogador atualizou o motivo enquanto você revisava. Revise o novo texto antes de classificar.',
            },
            { status: 409 },
          )
        }
        const target = mockRosterPlayers.find((player) => player.id === params.playerId)!
        return HttpResponse.json({
          player: {
            ...target,
            rosterStatus: 'indisponivel',
            unavailabilityType: 'justificada',
            unavailabilityReason: 'Prova reagendada para segunda-feira',
            note: 'Revisado e aprovado',
          },
        })
      }),
    )

    renderRoster('/elenco/ajustar-status/roster-5')

    expect(await screen.findByText('Prova da faculdade no domingo')).toBeInTheDocument()
    await user.click(screen.getByLabelText(/tipo de indisponibilidade/i))
    await user.click(screen.getByRole('option', { name: 'Justificada' }))
    await user.type(screen.getByLabelText('Observação'), 'Revisado e aprovado')
    await user.click(screen.getByRole('button', { name: 'Salvar alteração' }))

    const conflictAlert = await screen.findByRole('alert')
    expect(conflictAlert).toHaveAttribute('data-slot', 'alert')
    expect(conflictAlert).toHaveAttribute('data-variant', 'error')
    expect(conflictAlert).toHaveTextContent(
      /o jogador atualizou o motivo enquanto você revisava/i,
    )
    expect(screen.getByRole('heading', { name: 'Alterar status do elenco' })).toBeInTheDocument()
    expect(await screen.findByText('Prova reagendada para segunda-feira')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Aguardando análise' })).toHaveAttribute(
      'data-icon',
      'clock',
    )
    expect(captured[0]).toMatchObject({
      rosterStatus: 'indisponivel',
      unavailabilityType: 'justificada',
      expectedUnavailabilityReason: 'Prova da faculdade no domingo',
      note: 'Revisado e aprovado',
    })

    await user.click(screen.getByRole('button', { name: 'Salvar alteração' }))

    expect(await screen.findByRole('heading', { name: 'Elenco' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      /status do elenco de thiago martins atualizado para indisponível \(justificada\)/i,
    )
    expect(captured[1]).toMatchObject({
      expectedUnavailabilityReason: 'Prova reagendada para segunda-feira',
      note: 'Revisado e aprovado',
    })
  })

  it('returns to the roster from Voltar and Cancelar while a save is in flight without aborting the request', async () => {
    mockStaffSession()
    const user = userEvent.setup()
    let releaseSave: (() => void) | undefined
    const saveStarted = new Promise<void>((resolve) => {
      releaseSave = resolve
    })
    let saveFinished = false

    server.use(
      http.patch('/roster/:playerId/status', async () => {
        await saveStarted
        saveFinished = true
        const target = mockRosterPlayers.find((player) => player.id === 'roster-1')!
        return HttpResponse.json({
          player: { ...target, rosterStatus: 'reformado', note: 'Histórico' },
        })
      }),
    )

    renderRoster('/elenco/ajustar-status/roster-1')

    await screen.findByRole('heading', { name: 'Alterar status do elenco' })
    await user.click(screen.getByLabelText('Status do elenco'))
    await user.click(screen.getByRole('option', { name: 'Reformado' }))
    await user.click(screen.getByRole('button', { name: 'Salvar alteração' }))

    expect(await screen.findByRole('button', { name: 'Salvando…' })).toBeDisabled()
    expect(screen.getByLabelText('Status do elenco')).toBeDisabled()
    expect(screen.getByLabelText('Observação')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(await screen.findByRole('heading', { name: 'Elenco' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Alterar status do elenco' })).not.toBeInTheDocument()

    releaseSave?.()
    await waitFor(() => {
      expect(saveFinished).toBe(true)
    })
    expect(screen.getByRole('heading', { name: 'Elenco' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('follows Voltar to the roster', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderRoster('/elenco/ajustar-status/roster-1')

    await user.click(await screen.findByRole('link', { name: /voltar/i }))

    expect(await screen.findByRole('heading', { name: 'Elenco' })).toBeInTheDocument()
  })

  it('hides the page from a player', async () => {
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockUser })),
    )

    renderRoster('/elenco/ajustar-status/roster-1')

    expect(await screen.findByRole('heading', { name: /acesso restrito/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Alterar status do elenco' })).not.toBeInTheDocument()
  })

  it('hides the page from pending and rejected staff and allows admin', async () => {
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockPendingStaff })),
    )

    const { unmount } = renderRoster('/elenco/ajustar-status/roster-1')

    expect(await screen.findByRole('heading', { name: /acesso bloqueado/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Alterar status do elenco' })).not.toBeInTheDocument()
    unmount()

    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockRejectedStaff })),
    )

    const view = renderRoster('/elenco/ajustar-status/roster-1')
    expect(await screen.findByRole('heading', { name: /acesso bloqueado/i })).toBeInTheDocument()
    expect(screen.queryByLabelText(/carregando elenco/i)).not.toBeInTheDocument()
    view.unmount()

    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockAdmin })),
    )
    renderRoster('/elenco/ajustar-status/roster-1')
    expect(await screen.findByRole('heading', { name: 'Alterar status do elenco' })).toBeInTheDocument()
  })

  it('shows a not-found state for an unknown player id', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderRoster('/elenco/ajustar-status/nao-existe')

    expect(await screen.findByRole('heading', { name: 'Jogador não encontrado' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /voltar ao elenco/i }))
    expect(await screen.findByRole('heading', { name: 'Elenco' })).toBeInTheDocument()
  })
})
