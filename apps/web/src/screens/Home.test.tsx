import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { Home } from './Home'
import { renderWithAuth, server } from '../test/test-utils'
import { http, HttpResponse } from 'msw'
import {
  mockActiveCoordinator,
  mockAdmin,
  mockPendingStaff,
  mockRejectedStaff,
  mockStaff,
} from '../mocks/handlers'

function renderWithRouter(ui: React.ReactElement, route = '/') {
  return renderWithAuth(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="/" element={ui} />
        <Route path="/staff" element={<h1>Tela Staff Destino</h1>} />
        <Route path="/perfil" element={<h1>Tela Perfil Destino</h1>} />
      </Routes>
    </MemoryRouter>,
    { route },
  )
}

describe('Home', () => {
  it('renders headings and event cards for authenticated player without calling /staff/pending', async () => {
    const pendingSpy = vi.fn()
    server.use(
      http.get('/staff/pending', () => {
        pendingSpy()
        return HttpResponse.json({ staff: [] })
      }),
    )

    renderWithRouter(<Home />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    expect(screen.getByRole('heading', { name: /novidades do playbook/i })).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="card"]').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('[data-slot="badge"]').length).toBeGreaterThan(0)
    expect(screen.queryByText(/aprovação de staff pendente/i)).not.toBeInTheDocument()
    expect(pendingSpy).not.toHaveBeenCalled()
  })

  it('shows dynamic pending staff alert for head_coach when pendingCount > 0 and navigates to /staff', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockStaff })),
    )

    renderWithRouter(<Home />)

    expect(
      await screen.findByText(/2 cadastros de staff pendentes de aprovação/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /revisar em staff/i }))
    expect(await screen.findByRole('heading', { name: 'Tela Staff Destino' })).toBeInTheDocument()
  })

  it('shows dynamic pending staff alert for admin and hides it when pending list is empty', async () => {
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockAdmin })),
      http.get('/staff/pending', () =>
        HttpResponse.json({
          staff: [
            {
              id: 'pend-1',
              email: 'pendente@navigators.fa',
              name: 'Marcos Viana',
              createdAt: '2026-12-14T11:30:00Z',
            },
          ],
        }),
      ),
    )

    const { unmount } = renderWithRouter(<Home />)
    expect(
      await screen.findByText(/1 cadastro de staff pendente de aprovação/i),
    ).toBeInTheDocument()
    unmount()

    const emptyPendingSpy = vi.fn()
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockAdmin })),
      http.get('/staff/pending', () => {
        emptyPendingSpy()
        return HttpResponse.json({ staff: [] })
      }),
    )
    const emptyView = renderWithRouter(<Home />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
      expect(emptyPendingSpy).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText(/cadastro.*pendente.*aprovação/i)).not.toBeInTheDocument()
    emptyView.unmount()
  })

  it('does not call /staff/pending or render pending alert for non-HC coordinator', async () => {
    const pendingSpy = vi.fn()
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockActiveCoordinator })),
      http.get('/staff/pending', () => {
        pendingSpy()
        return HttpResponse.json({ staff: [] })
      }),
    )

    renderWithRouter(<Home />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })
    expect(screen.queryByText(/aprovação de staff pendente/i)).not.toBeInTheDocument()
    expect(pendingSpy).not.toHaveBeenCalled()
  })

  it('renders pending staff state without empty sub-role parentheses and allows logout', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({ user: mockPendingStaff })
      }),
    )

    renderWithRouter(<Home />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /seu cadastro como staff está pendente/i })).toBeInTheDocument()
    })

    expect(screen.getByText(/Você solicitou acesso no papel de/i)).toBeInTheDocument()
    expect(screen.queryByText(/Staff \(\)/i)).not.toBeInTheDocument()
    expect(screen.getByText(/Admin ou Head Coach/i)).toBeInTheDocument()

    expect(screen.getByRole('button', { name: /sair da conta/i })).toBeInTheDocument()
  })

  it('renders rejected staff blocking screen (Option A) with Falar com o staff and Sair da conta', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({ user: mockRejectedStaff })
      }),
    )

    renderWithRouter(<Home />)

    expect(
      await screen.findByRole('heading', { name: /solicitação de staff recusada/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/solicitação recusada/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sair da conta/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /falar com o staff/i }))
    expect(await screen.findByRole('heading', { name: 'Tela Perfil Destino' })).toBeInTheDocument()
  })
})
