import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Elenco } from './Elenco'
import { renderWithAuth, server } from '../test/test-utils'
import { delay, http, HttpResponse } from 'msw'
import { mockPendingStaff, mockRosterPlayers, mockStaff, mockUser } from '../mocks/handlers'

function renderWithRouter(ui: React.ReactElement, route = '/elenco') {
  return renderWithAuth(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>, { route })
}

function mockStaffSession() {
  server.use(
    http.get('/auth/session', () => {
      return HttpResponse.json({ user: mockStaff })
    }),
  )
}

describe('Elenco', () => {
  it('renders real roster from GET /roster for active staff with counters, units, positions, status and notes', async () => {
    mockStaffSession()

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /elenco/i })).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: /registrar jogador/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/buscar jogador/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/unidade/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/posição/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/status do elenco/i)).toBeInTheDocument()

    // Contadores de status
    expect(screen.getByText('Disponíveis')).toBeInTheDocument()
    expect(screen.getByText('Indisponíveis')).toBeInTheDocument()
    expect(screen.getByText('Lesionados')).toBeInTheDocument()
    expect(screen.getByText('Reformados')).toBeInTheDocument()

    // Jogadores vindos do GET /roster
    expect(screen.getByText('Rafael Costa')).toBeInTheDocument()
    expect(screen.getByText('Diego Almeida')).toBeInTheDocument()
    expect(screen.getByText('Lucas Mendes')).toBeInTheDocument()
    expect(screen.getByText('Bruno Ferreira')).toBeInTheDocument()

    // Data de retorno formatada e observação
    expect(screen.getByText(/15\/12\/2026/i)).toBeInTheDocument()
    expect(screen.getByText(/entorse no tornozelo esquerdo/i)).toBeInTheDocument()
    expect(screen.getByText(/viagem a trabalho até sexta-feira/i)).toBeInTheDocument()
  })

  it('filters roster by search, unit and status via GET /roster query params', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByText('Rafael Costa')).toBeInTheDocument()
    })

    // Filtrar por unidade Defesa
    await user.click(screen.getByLabelText(/unidade/i))
    await user.click(screen.getByRole('option', { name: 'Defesa' }))

    await waitFor(() => {
      expect(screen.getByText('Diego Almeida')).toBeInTheDocument()
      expect(screen.queryByText('Rafael Costa')).not.toBeInTheDocument()
    })

    // Limpar unidade e filtrar por status Indisponível (todos)
    await user.click(screen.getByLabelText(/unidade/i))
    await user.click(screen.getByRole('option', { name: 'Todas' }))
    await user.click(screen.getByLabelText(/status do elenco/i))
    await user.click(screen.getByRole('option', { name: 'Indisponível (todos)' }))

    await waitFor(() => {
      expect(screen.getByText('Lucas Mendes')).toBeInTheDocument()
      expect(screen.queryByText('Diego Almeida')).not.toBeInTheDocument()
    })

    // Filtrar por posição QB e por subtipo Indisponível — Aguardando análise
    await user.click(screen.getByLabelText(/status do elenco/i))
    await user.click(screen.getByRole('option', { name: 'Indisponível — Aguardando análise' }))

    await waitFor(() => {
      expect(screen.getByText('Thiago Martins')).toBeInTheDocument()
      expect(screen.queryByText('Lucas Mendes')).not.toBeInTheDocument()
    })

    await user.click(screen.getByLabelText(/status do elenco/i))
    await user.click(screen.getByRole('option', { name: 'Todos' }))
    await user.click(screen.getByLabelText(/posição/i))
    await user.click(screen.getByRole('option', { name: 'QB' }))

    await waitFor(() => {
      expect(screen.getByText('Lucas Mendes')).toBeInTheDocument()
      expect(screen.queryByText('Rafael Costa')).not.toBeInTheDocument()
    })

    // Limpar posição e buscar por nome
    await user.click(screen.getByLabelText(/posição/i))
    await user.click(screen.getByRole('option', { name: 'Todas' }))
    await user.type(screen.getByLabelText(/buscar jogador/i), 'Bruno')

    await waitFor(() => {
      expect(screen.getByText('Bruno Ferreira')).toBeInTheDocument()
      expect(screen.queryByText('Lucas Mendes')).not.toBeInTheDocument()
    })
  })

  it('shows empty state with Limpar filtros when no players match and clears filters on click', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByText('Rafael Costa')).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/buscar jogador/i), 'Jogador Inexistente')

    await waitFor(() => {
      expect(screen.getByText(/nenhum jogador encontrado/i)).toBeInTheDocument()
    })

    const clearBtn = screen.getByRole('button', { name: /limpar filtros/i })
    expect(clearBtn).toBeInTheDocument()

    await user.click(clearBtn)

    await waitFor(() => {
      expect(screen.getByText('Rafael Costa')).toBeInTheDocument()
      expect(screen.getByText('Diego Almeida')).toBeInTheDocument()
    })
  })

  it('shows loading state while GET /roster is pending', async () => {
    mockStaffSession()
    server.use(
      http.get('/roster', async () => {
        await delay(120)
        return HttpResponse.json({ players: mockRosterPlayers })
      }),
    )

    renderWithRouter(<Elenco />)

    expect(await screen.findByLabelText(/carregando elenco/i)).toHaveAttribute('aria-busy', 'true')

    await waitFor(() => {
      expect(screen.getByText('Rafael Costa')).toBeInTheDocument()
    })
  })

  it('shows error state and retries GET /roster when Tentar novamente is clicked', async () => {
    mockStaffSession()
    let shouldFail = true
    server.use(
      http.get('/roster', () => {
        if (shouldFail) {
          return HttpResponse.json({ error: 'Falha ao carregar elenco.' }, { status: 500 })
        }
        return HttpResponse.json({ players: mockRosterPlayers })
      }),
    )

    const user = userEvent.setup()
    renderWithRouter(<Elenco />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/falha ao carregar elenco/i)

    shouldFail = false
    await user.click(screen.getByRole('button', { name: /tentar novamente/i }))

    await waitFor(() => {
      expect(screen.getByText('Rafael Costa')).toBeInTheDocument()
    })
  })

  it('shows restricted empty state for player without mentioning Perfil companion lookup', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({ user: mockUser })
      }),
    )

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /acesso restrito/i })).toBeInTheDocument()
    })

    expect(screen.getByText('A tela Elenco é exclusiva do staff.')).toBeInTheDocument()
    expect(screen.queryByText(/companheiros/i)).not.toBeInTheDocument()
  })

  it('shows blocked empty state for pending staff', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({ user: mockPendingStaff })
      }),
    )

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /acesso bloqueado/i })).toBeInTheDocument()
    })
  })

  it('allows staff to edit player status to Lesionado with future return date and updates UI immediately', async () => {
    mockStaffSession()
    const user = userEvent.setup()
    let capturedBody: Record<string, unknown> | null = null

    server.use(
      http.patch('/roster/:playerId/status', async ({ params, request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>
        const target = mockRosterPlayers.find((p) => p.id === params.playerId)!
        return HttpResponse.json({
          player: {
            ...target,
            rosterStatus: 'lesionado',
            unavailabilityType: null,
            unavailabilityReason: null,
            expectedReturnAt: '2027-01-15T00:00:00.000Z',
            note: 'Recuperação de estiramento muscular',
          },
        })
      }),
    )

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByText('Rafael Costa')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /alterar status de rafael costa/i }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: /alterar status do elenco/i })).toBeInTheDocument()

    await user.click(within(dialog).getByLabelText(/status do elenco/i))
    await user.click(within(dialog).getByRole('option', { name: 'Lesionado' }))

    const dateInput = within(dialog).getByLabelText(/data prevista de retorno/i)
    fireEvent.change(dateInput, { target: { value: '2027-01-15' } })

    const noteTextarea = within(dialog).getByLabelText(/observação/i)
    await user.type(noteTextarea, 'Recuperação de estiramento muscular')

    await user.click(within(dialog).getByRole('button', { name: /salvar alteração/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    expect(capturedBody).toEqual({
      rosterStatus: 'lesionado',
      expectedReturnAt: '2027-01-15',
      note: 'Recuperação de estiramento muscular',
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      /status do elenco de rafael costa atualizado para lesionado \(retorno previsto: 15\/01\/2027\)/i,
    )
    expect(screen.getByText(/\(retorno 15\/01\/2027\)/i)).toBeInTheDocument()
    expect(screen.getByText(/recuperação de estiramento muscular/i)).toBeInTheDocument()
  })

  it('requires unavailabilityType when staff sets status to Indisponível and classifies pending player', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByText('Thiago Martins')).toBeInTheDocument()
    })

    // Thiago Martins está como Indisponível (Aguardando análise) com motivo informado
    await user.click(screen.getByRole('button', { name: /alterar status de thiago martins/i }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/motivo informado pelo jogador/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/prova da faculdade no domingo/i)).toBeInTheDocument()

    // Tentar salvar sem classificar Justificada / Injustificada mantém o modal aberto com alerta
    await user.click(within(dialog).getByRole('button', { name: /salvar alteração/i }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/justificada ou injustificada/i)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    // Classifica como Injustificada e salva
    await user.click(within(dialog).getByLabelText(/tipo de indisponibilidade/i))
    await user.click(within(dialog).getByRole('option', { name: 'Injustificada' }))
    await user.type(within(dialog).getByLabelText(/observação/i), 'Suspensão por ausência sem aviso')
    await user.click(within(dialog).getByRole('button', { name: /salvar alteração/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    expect(screen.getByText('Indisponível (Injustificada)')).toBeInTheDocument()
    expect(screen.getByText(/suspensão por ausência sem aviso/i)).toBeInTheDocument()
  })

  it('keeps dialog open with alert when return date is in the past or API fails', async () => {
    mockStaffSession()
    const user = userEvent.setup()

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByText('Diego Almeida')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /alterar status de diego almeida/i }))

    const dialog = screen.getByRole('dialog')
    const dateInput = within(dialog).getByLabelText(/data prevista de retorno/i)
    fireEvent.change(dateInput, { target: { value: '2020-01-01' } })

    await user.click(within(dialog).getByRole('button', { name: /salvar alteração/i }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/não pode estar no passado/i)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    // Corrige a data, mas força erro 500 na API
    server.use(
      http.patch('/roster/:playerId/status', () => {
        return HttpResponse.json(
          { error: 'Não foi possível salvar a alteração de status do elenco.' },
          { status: 500 },
        )
      }),
    )

    fireEvent.change(dateInput, { target: { value: '2027-02-10' } })
    await user.click(within(dialog).getByRole('button', { name: /salvar alteração/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /não foi possível salvar a alteração de status do elenco/i,
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('sends expectedUnavailabilityReason and handles 409 conflict by keeping dialog open and refreshing player reason', async () => {
    mockStaffSession()
    const user = userEvent.setup()
    const capturedPayloads: Array<Record<string, unknown>> = []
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
        capturedPayloads.push(body)

        if (capturedPayloads.length === 1) {
          return HttpResponse.json(
            {
              error:
                'O jogador atualizou o motivo enquanto você revisava. Revise o novo texto antes de classificar.',
            },
            { status: 409 },
          )
        }

        const target = mockRosterPlayers.find((p) => p.id === params.playerId)!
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

    renderWithRouter(<Elenco />)

    await waitFor(() => {
      expect(screen.getByText('Thiago Martins')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /alterar status de thiago martins/i }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/prova da faculdade no domingo/i)).toBeInTheDocument()

    await user.click(within(dialog).getByLabelText(/tipo de indisponibilidade/i))
    await user.click(within(dialog).getByRole('option', { name: 'Justificada' }))
    await user.type(within(dialog).getByLabelText(/observação/i), 'Revisado e aprovado')
    await user.click(within(dialog).getByRole('button', { name: /salvar alteração/i }))

    // 409 mantém o modal aberto com alerta e recarrega o novo motivo informado pelo jogador
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /o jogador atualizou o motivo enquanto você revisava/i,
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      await within(dialog).findByText(/prova reagendada para segunda-feira/i),
    ).toBeInTheDocument()
    expect(capturedPayloads[0]).toMatchObject({
      rosterStatus: 'indisponivel',
      unavailabilityType: 'justificada',
      expectedUnavailabilityReason: 'Prova da faculdade no domingo',
    })

    // Após conferir o novo motivo, o staff consegue salvar normalmente com o expected atualizado
    await user.click(within(dialog).getByRole('button', { name: /salvar alteração/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    expect(capturedPayloads[1]).toMatchObject({
      rosterStatus: 'indisponivel',
      unavailabilityType: 'justificada',
      expectedUnavailabilityReason: 'Prova reagendada para segunda-feira',
      note: 'Revisado e aprovado',
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      /status do elenco de thiago martins atualizado para indisponível \(justificada\)/i,
    )
  })
})
