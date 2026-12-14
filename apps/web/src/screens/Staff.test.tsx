import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Staff } from './Staff'
import { renderWithAuth, server } from '../test/test-utils'
import {
  mockActiveCoordinator,
  mockAdmin,
  mockPendingStaff,
  mockPendingStaffList,
  mockRejectedStaff,
  mockStaff,
  mockStaffMembers,
  mockUser,
} from '../mocks/handlers'

function renderStaff(route = '/staff') {
  return renderWithAuth(
    <MemoryRouter initialEntries={[route]}>
      <Staff />
    </MemoryRouter>,
    { route },
  )
}

describe('Staff', () => {
  it('blocks player, pending staff and rejected staff with appropriate empty states', async () => {
    server.use(http.get('/auth/session', () => HttpResponse.json({ user: mockUser })))
    const playerView = renderStaff()
    expect(await screen.findByRole('heading', { name: 'Acesso restrito' })).toBeInTheDocument()
    expect(screen.getByText('A tela Staff é exclusiva do staff aprovado.')).toBeInTheDocument()
    playerView.unmount()

    server.use(http.get('/auth/session', () => HttpResponse.json({ user: mockPendingStaff })))
    const pendingView = renderStaff()
    expect(await screen.findByRole('heading', { name: 'Acesso bloqueado' })).toBeInTheDocument()
    expect(screen.getByText(/ainda está pendente de aprovação/i)).toBeInTheDocument()
    pendingView.unmount()

    server.use(http.get('/auth/session', () => HttpResponse.json({ user: mockRejectedStaff })))
    renderStaff()
    expect(await screen.findByRole('heading', { name: 'Acesso bloqueado' })).toBeInTheDocument()
    expect(screen.getByText(/solicitação de acesso como staff foi recusada/i)).toBeInTheDocument()
  })

  it('shows loading skeleton, empty pending state and error state with retry', async () => {
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockStaff })),
      http.get('/staff', async () => {
        await delay(100)
        return HttpResponse.json({ staff: mockStaffMembers })
      }),
      http.get('/staff/pending', async () => {
        await delay(100)
        return HttpResponse.json({ staff: [] })
      }),
    )

    const user = userEvent.setup()
    const { unmount } = renderStaff()

    expect(await screen.findByLabelText(/carregando equipe de staff/i)).toHaveAttribute(
      'aria-busy',
      'true',
    )

    expect(
      await screen.findByText('Nenhum cadastro de staff pendente no momento.'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('staff-pending-count')).toHaveTextContent('0 pendentes')
    unmount()

    let shouldFail = true
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockStaff })),
      http.get('/staff', () => {
        if (shouldFail) {
          return HttpResponse.json({ error: 'Erro ao carregar staff.' }, { status: 500 })
        }
        return HttpResponse.json({ staff: mockStaffMembers })
      }),
      http.get('/staff/pending', () => HttpResponse.json({ staff: mockPendingStaffList })),
    )

    renderStaff()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Erro ao carregar staff.')

    shouldFail = false
    await user.click(screen.getByRole('button', { name: /tentar novamente/i }))

    expect(
      await screen.findByRole('heading', { name: 'Cadastros de Staff Pendentes' }),
    ).toBeInTheDocument()
  })

  it('lists pending and active staff with Europe/Lisbon timestamps (WET and WEST) for Head Coach and Admin', async () => {
    server.use(http.get('/auth/session', () => HttpResponse.json({ user: mockAdmin })))

    renderStaff()

    expect(await screen.findByRole('heading', { name: 'Staff' })).toBeInTheDocument()
    expect(screen.getByTestId('staff-pending-count')).toHaveTextContent('2 pendentes')
    expect(screen.getByTestId('staff-active-count')).toHaveTextContent('5 ativos')

    expect(screen.getByText('Solicitado em 14/12/2026 às 11:30 (Europe/Lisbon)')).toBeInTheDocument()
    expect(screen.getByText('Solicitado em 16/07/2026 às 00:30 (Europe/Lisbon)')).toBeInTheDocument()

    expect(screen.getByText('Carlos Eduardo')).toBeInTheDocument()
    expect(screen.getByText('Ricardo Silva')).toBeInTheDocument()
    expect(screen.getByText('Admin Geral')).toBeInTheDocument()
  })

  it('approves a pending staff member and moves them to active staff with polite announcement', async () => {
    const user = userEvent.setup()
    server.use(http.get('/auth/session', () => HttpResponse.json({ user: mockStaff })))

    renderStaff()

    await screen.findByText('Marcos Viana')

    await user.click(screen.getByRole('button', { name: 'Aprovar Marcos Viana' }))

    const status = await screen.findByRole('status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveTextContent('Marcos Viana foi aprovado como staff ativo.')

    expect(screen.getByTestId('staff-pending-count')).toHaveTextContent('1 pendente')
    expect(screen.getByTestId('staff-active-count')).toHaveTextContent('6 ativos')

    const activeSection = screen.getByRole('region', { name: 'Membros do Staff Ativos' })
    expect(within(activeSection).getByText('Marcos Viana')).toBeInTheDocument()
  })

  it('rejects a pending staff member only after Dialog confirmation', async () => {
    const user = userEvent.setup()
    server.use(http.get('/auth/session', () => HttpResponse.json({ user: mockStaff })))

    renderStaff()

    await screen.findByText('Marcos Viana')

    await user.click(screen.getByRole('button', { name: 'Recusar Marcos Viana' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Recusar cadastro de staff')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Marcos Viana')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Recusar Marcos Viana' }))
    const confirmDialog = await screen.findByRole('dialog')
    await user.click(within(confirmDialog).getByRole('button', { name: 'Confirmar recusa' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Solicitação de Marcos Viana recusada.',
    )
    expect(screen.getByTestId('staff-pending-count')).toHaveTextContent('1 pendente')
    expect(screen.queryByText('Marcos Viana')).not.toBeInTheDocument()
  })

  it('updates exclusive subrole, handles 409 conflict without losing list, and toggles Special Teams accumulatively', async () => {
    const user = userEvent.setup()
    const capturedPayloads: Array<{ userId: string; subRoles: string[] }> = []

    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockStaff })),
      http.put('/staff/:userId/subroles', async ({ params, request }) => {
        const userId = String(params.userId ?? '')
        const body = (await request.json()) as { subRoles: string[] }
        capturedPayloads.push({ userId, subRoles: body.subRoles })

        const target = mockStaffMembers.find((item) => item.id === userId)!
        if (
          body.subRoles.includes('coordenador_ofensivo') &&
          mockStaffMembers.some(
            (other) => other.id !== userId && other.subRoles.includes('coordenador_ofensivo'),
          )
        ) {
          return HttpResponse.json(
            { error: 'já existe um coordenador ofensivo neste time' },
            { status: 409 },
          )
        }
        return HttpResponse.json({ member: { ...target, subRoles: body.subRoles } })
      }),
    )

    renderStaff()

    await screen.findByText('João Pereira')

    // Head Coach dropdown is disabled with "Head Coach (fixo)"
    const hcCard = screen.getByText('Carlos Eduardo').closest('article')!
    const hcCombobox = within(hcCard).getByRole('combobox', { name: 'Subpapel exclusivo' })
    expect(hcCombobox).toBeDisabled()
    expect(hcCombobox).toHaveTextContent('Head Coach (fixo)')

    // Toggle Special Teams on Head Coach -> accumulates ['head_coach', 'coordenador_special_teams']
    const hcSwitch = within(hcCard).getByRole('switch')
    await user.click(hcSwitch)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Carlos Eduardo agora acumula Coordenador de Special Teams.',
    )
    expect(capturedPayloads[0]).toEqual({
      userId: 'usr-2',
      subRoles: ['head_coach', 'coordenador_special_teams'],
    })

    // Try assigning already-occupied Coordenador Ofensivo to João Pereira -> 409 conflict
    const joaoCard = screen.getByText('João Pereira').closest('article')!
    const joaoCombobox = within(joaoCard).getByRole('combobox', { name: 'Subpapel exclusivo' })
    await user.click(joaoCombobox)
    await user.click(screen.getByRole('option', { name: 'Coordenador Ofensivo' }))

    const errorAlert = await screen.findByRole('alert')
    expect(errorAlert).toHaveTextContent('já existe um coordenador ofensivo neste time')
    expect(joaoCombobox).toHaveAttribute('data-state', 'error')
    expect(joaoCombobox).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Ricardo Silva')).toBeInTheDocument()

    // Remove Coordenador Ofensivo from Ricardo Silva preserving Special Teams
    const ricardoCard = screen.getByText('Ricardo Silva').closest('article')!
    const ricardoCombobox = within(ricardoCard).getByRole('combobox', {
      name: 'Subpapel exclusivo',
    })
    await user.click(ricardoCombobox)
    await user.click(screen.getByRole('option', { name: 'Nenhum' }))

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Subpapéis de Ricardo Silva atualizados.')
    })
    expect(capturedPayloads[2]).toEqual({
      userId: 'usr-8',
      subRoles: ['coordenador_special_teams'],
    })
  })

  it('transfers Head Coach with Dialog confirmation and switches non-admin former HC to read-only via refresh()', async () => {
    const user = userEvent.setup()
    let sessionUser = mockStaff

    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: sessionUser })),
      http.post('/staff/:userId/transfer-head-coach', () => {
        sessionUser = { ...mockStaff, subRoles: [] }
        return HttpResponse.json({
          headCoach: {
            id: 'usr-8',
            email: 'ricardo@navigators.fa',
            name: 'Ricardo Silva',
            isAdmin: false,
            subRoles: ['head_coach', 'coordenador_special_teams'],
            createdAt: '2026-02-01T11:00:00Z',
          },
          previousHeadCoach: {
            id: 'usr-2',
            email: 'coach@navigators.fa',
            name: 'Carlos Eduardo',
            isAdmin: false,
            subRoles: [],
            createdAt: '2026-01-10T10:00:00Z',
          },
        })
      }),
    )

    renderStaff()

    await screen.findByText('Ricardo Silva')
    const ricardoCard = screen.getByText('Ricardo Silva').closest('article')!
    await user.click(within(ricardoCard).getByRole('button', { name: 'Transferir Head Coach' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Transferir cargo de Head Coach')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Confirmar transferência' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cargo de Head Coach transferido para Ricardo Silva.',
    )

    // Session refreshed -> former HC is now in read-only mode
    await waitFor(() => {
      expect(screen.getByText(/modo somente leitura/i)).toBeInTheDocument()
    })
    expect(screen.queryByText('Cadastros de Staff Pendentes')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Transferir Head Coach' })).not.toBeInTheDocument()
  })

  it('revokes staff member with Dialog confirmation and hides destructive actions for self, admin and sole HC', async () => {
    const user = userEvent.setup()
    server.use(http.get('/auth/session', () => HttpResponse.json({ user: mockStaff })))

    renderStaff()

    await screen.findByText('Carlos Eduardo')

    const hcCard = screen.getByText('Carlos Eduardo').closest('article')!
    expect(within(hcCard).queryByRole('button', { name: 'Revogar staff' })).not.toBeInTheDocument()
    expect(within(hcCard).queryByRole('button', { name: 'Transferir Head Coach' })).not.toBeInTheDocument()
    expect(
      within(hcCard).getByText('Único Head Coach — transfira o cargo antes de revogar'),
    ).toBeInTheDocument()

    const adminCard = screen.getByText('Admin Geral').closest('article')!
    expect(within(adminCard).queryByRole('button', { name: 'Revogar staff' })).not.toBeInTheDocument()
    expect(within(adminCard).getByText('Administrador geral')).toBeInTheDocument()

    const joaoCard = screen.getByText('João Pereira').closest('article')!
    await user.click(within(joaoCard).getByRole('button', { name: 'Revogar staff' }))

    const cancelDialog = await screen.findByRole('dialog')
    await user.click(within(cancelDialog).getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('João Pereira')).toBeInTheDocument()

    await user.click(within(joaoCard).getByRole('button', { name: 'Revogar staff' }))
    const confirmDialog = await screen.findByRole('dialog')
    await user.click(within(confirmDialog).getByRole('button', { name: 'Confirmar revogação' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Acesso de staff revogado para João Pereira. A conta voltou para jogador.',
    )
    expect(screen.queryByText('João Pereira')).not.toBeInTheDocument()
    expect(screen.getByTestId('staff-active-count')).toHaveTextContent('4 ativos')
  })

  it('renders read-only mode for active non-HC staff without calling /staff/pending', async () => {
    const pendingSpy = vi.fn()
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockActiveCoordinator })),
      http.get('/staff/pending', () => {
        pendingSpy()
        return HttpResponse.json({ staff: mockPendingStaffList })
      }),
    )

    renderStaff()

    expect(await screen.findByRole('heading', { name: 'Membros do Staff Ativos' })).toBeInTheDocument()
    expect(screen.getByText(/modo somente leitura/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Cadastros de Staff Pendentes' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('staff-pending-count')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Transferir Head Coach' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Revogar staff' })).not.toBeInTheDocument()
    expect(pendingSpy).not.toHaveBeenCalled()
  })
})
