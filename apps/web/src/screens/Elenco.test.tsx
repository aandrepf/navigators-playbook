import { screen, waitFor } from '@testing-library/react'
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

    // Limpar unidade e filtrar por status Indisponível
    await user.click(screen.getByLabelText(/unidade/i))
    await user.click(screen.getByRole('option', { name: 'Todas' }))
    await user.click(screen.getByLabelText(/status do elenco/i))
    await user.click(screen.getByRole('option', { name: 'Indisponível' }))

    await waitFor(() => {
      expect(screen.getByText('Lucas Mendes')).toBeInTheDocument()
      expect(screen.queryByText('Diego Almeida')).not.toBeInTheDocument()
    })

    // Limpar status e buscar por nome
    await user.click(screen.getByLabelText(/status do elenco/i))
    await user.click(screen.getByRole('option', { name: 'Todos' }))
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
})
