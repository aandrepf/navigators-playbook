import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { renderWithAuth, server } from './test/test-utils'
import { http, HttpResponse } from 'msw'
import {
  mockActiveCoordinator,
  mockAdmin,
  mockPendingStaff,
  mockRejectedStaff,
} from './mocks/handlers'

const googleErrorSearch = '?error=access_denied'

describe('App shell', () => {
  it('shows authentication screen when user is not logged in', async () => {
    server.use(
      http.get('/auth/session', () => {
        return new HttpResponse(null, { status: 401 })
      }),
    )

    renderWithAuth(<App />, { route: '/' })

    expect(await screen.findByRole('heading', { name: /snapin/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /entrar com código por e-mail/i })).toBeInTheDocument()
  })

  it('redirects authenticated player to home and shows 5 navigation items', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const nav = screen.getByRole('navigation', { name: /navegação principal mobile/i })
    expect(nav).toBeInTheDocument()
    expect(nav.children).toHaveLength(5)
    expect(screen.queryByRole('link', { name: /elenco/i })).not.toBeInTheDocument()
  })

  it('identifies the current team as Navigators in the app shell', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const sidebar = screen.getByRole('navigation', { name: /navegação principal desktop/i })
    expect(sidebar).toHaveTextContent(/Navigators/)
    expect(sidebar).not.toHaveTextContent(/Navigators FA/)
  })

  it('shows 7 navigation items for active staff including Staff above Elenco', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            id: 'usr-2',
            email: 'coach@navigators.fa',
            name: 'Carlos Eduardo',
            phone: null,
            role: 'staff',
            approvalState: 'ativo',
            isAdmin: false,
            subRoles: ['head_coach'],
            positions: [],
            units: [],
          },
        })
      }),
    )

    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const nav = screen.getByRole('navigation', { name: /navegação principal mobile/i })
    expect(nav.children).toHaveLength(7)
    const labels = Array.from(nav.children).map((el) => el.getAttribute('aria-label'))
    expect(labels).toEqual(['Home', 'Evento', 'Playbook', 'Jogo', 'Staff', 'Elenco', 'Perfil'])
  })

  it('renders icon-only mobile footer with aria-label/sr-only and icon+label desktop sidebar', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const mobileNav = screen.getByRole('navigation', { name: /navegação principal mobile/i })
    const mobileLinks = Array.from(mobileNav.children)
    expect(mobileLinks).toHaveLength(5)
    for (const link of mobileLinks) {
      expect(link.tagName).toBe('A')
      expect(link).toHaveAttribute('aria-label')
      const svg = link.querySelector('svg')
      expect(svg).toBeInTheDocument()
      expect(svg).toHaveAttribute('aria-hidden', 'true')
      expect(svg).toHaveAttribute('width', '24')
      expect(svg).toHaveAttribute('height', '24')
      expect(link.querySelector('.sr-only')).toBeInTheDocument()
    }

    const sidebar = screen.getByRole('navigation', { name: /navegação principal desktop/i })
    expect(sidebar).toHaveTextContent('CAMPO')
    expect(sidebar).toHaveTextContent('CONTA')
    expect(sidebar).not.toHaveTextContent('TIME')
    expect(sidebar.querySelector('[data-slot="brand-mark"]')).toHaveTextContent('N')

    const sidebarLinks = sidebar.querySelectorAll('a.nav-item-btn')
    expect(sidebarLinks).toHaveLength(5)
    for (const link of Array.from(sidebarLinks)) {
      const svg = link.querySelector('svg')
      expect(svg).toBeInTheDocument()
      expect(svg).toHaveAttribute('aria-hidden', 'true')
      expect(svg).toHaveAttribute('width', '20')
      expect(svg).toHaveAttribute('height', '20')
      expect(link.querySelector('.nav-item-btn__label')).toBeInTheDocument()
    }
  })

  it('renders TIME group with Staff above Elenco in desktop sidebar and mobile footer for active staff and admin', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({ user: mockAdmin })
      }),
    )

    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const sidebar = screen.getByRole('navigation', { name: /navegação principal desktop/i })
    expect(sidebar).toHaveTextContent('TIME')
    const sidebarLinks = Array.from(sidebar.querySelectorAll('a.nav-item-btn'))
    expect(sidebarLinks).toHaveLength(7)
    expect(sidebarLinks.map((el) => el.getAttribute('aria-label'))).toEqual([
      'Home',
      'Evento',
      'Playbook',
      'Jogo',
      'Staff',
      'Elenco',
      'Perfil',
    ])
    expect(sidebar.querySelector('a[aria-label="Staff"] [data-icon="staff"]')).toBeInTheDocument()

    const mobileNav = screen.getByRole('navigation', { name: /navegação principal mobile/i })
    expect(mobileNav.children).toHaveLength(7)
    expect(mobileNav.querySelector('a[aria-label="Staff"]')).toBeInTheDocument()
    expect(mobileNav.querySelector('a[aria-label="Elenco"]')).toBeInTheDocument()
  })

  it('shows 7 navigation items for active non-HC coordinator and 5 items without TIME for pending and rejected staff', async () => {
    server.use(
      http.get('/auth/session', () => HttpResponse.json({ user: mockActiveCoordinator })),
    )
    const { unmount } = renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })
    expect(
      screen.getByRole('navigation', { name: /navegação principal mobile/i }).children,
    ).toHaveLength(7)
    unmount()

    for (const restrictedUser of [mockPendingStaff, mockRejectedStaff]) {
      server.use(
        http.get('/auth/session', () => HttpResponse.json({ user: restrictedUser })),
      )
      const view = renderWithAuth(<App />, { route: '/' })

      await waitFor(() => {
        expect(screen.getByRole('navigation', { name: /navegação principal mobile/i })).toBeInTheDocument()
      })

      const sidebar = screen.getByRole('navigation', { name: /navegação principal desktop/i })
      expect(sidebar).not.toHaveTextContent('TIME')
      expect(sidebar.querySelectorAll('a.nav-item-btn')).toHaveLength(5)
      expect(screen.queryByRole('link', { name: /^staff$/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /^elenco$/i })).not.toBeInTheDocument()
      expect(
        screen.getByRole('navigation', { name: /navegação principal mobile/i }).children,
      ).toHaveLength(5)

      if (restrictedUser.approvalState === 'recusado') {
        expect(sidebar).toHaveTextContent('Recusado')
        expect(
          await screen.findByRole('heading', { name: /solicitação de staff recusada/i }),
        ).toBeInTheDocument()
      } else {
        expect(sidebar).toHaveTextContent('Pendente')
      }

      view.unmount()
    }
  })

  it('collapses desktop sidebar to icon-only rail on /perfil while preserving accessible names and expands back on exit', async () => {
    const user = userEvent.setup()
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const sidebar = screen.getByRole('navigation', { name: /navegação principal desktop/i })
    expect(sidebar).toHaveAttribute('data-collapsed', 'false')
    expect(sidebar).not.toHaveClass('app-sidebar--collapsed')
    expect(sidebar.querySelector('.sidebar-profile-card__chevron')).toHaveTextContent('▸')

    const topbar = document.querySelector('[data-slot="mobile-topbar"]')
    expect(topbar).toHaveAttribute('data-route-mode', 'operational')
    expect(topbar?.querySelector('.mobile-topbar__avatar')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /menu da conta/i })).not.toBeInTheDocument()

    await user.click(within(sidebar).getByRole('link', { name: 'Perfil' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /meu perfil/i })).toBeInTheDocument()
    })

    expect(sidebar).toHaveAttribute('data-collapsed', 'true')
    expect(sidebar).toHaveClass('app-sidebar--collapsed')
    expect(sidebar.querySelector('.sidebar-profile-card__chevron')).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="mobile-topbar"]')).toHaveAttribute(
      'data-route-mode',
      'profile',
    )
    expect(screen.getByRole('button', { name: /abrir menu da conta/i })).toBeInTheDocument()
    expect(document.querySelector('.mobile-topbar__avatar')).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: /sub-navegação de conta/i })).toBeInTheDocument()

    for (const label of ['Home', 'Evento', 'Playbook', 'Jogo', 'Perfil']) {
      const link = within(sidebar).getByRole('link', { name: label })
      expect(link).toBeInTheDocument()
      expect(link).not.toHaveAttribute('title')

      await user.hover(link)
      const tooltip = screen.getByRole('tooltip')
      expect(tooltip).toHaveTextContent(label)
      expect(tooltip.querySelector('[data-slot="tooltip-arrow"]')).toBeInTheDocument()
      await user.unhover(link)
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    }

    await user.click(within(sidebar).getByRole('link', { name: 'Home' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    expect(sidebar).toHaveAttribute('data-collapsed', 'false')
    expect(sidebar).not.toHaveClass('app-sidebar--collapsed')
  })
})

describe('Authentication flow', () => {
  beforeEach(() => {
    server.use(
      http.get('/auth/session', () => {
        return new HttpResponse(null, { status: 401 })
      }),
    )
  })

  it('allows player to sign in with email code and choose positions', async () => {
    const user = userEvent.setup()
    renderWithAuth(<App />, { route: '/login' })

    await user.click(screen.getByRole('button', { name: /entrar com código por e-mail/i }))

    expect(screen.getByText(/navigators/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/nome completo/i), 'Rafael Costa')
    await user.type(screen.getByLabelText(/e-mail/i), 'rafael@navigators.fa')
    await user.click(screen.getByRole('button', { name: /receber código de 6 dígitos/i }))

    expect(await screen.findByText(/verifique seu e-mail/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/dígito 1 do código de verificação/i), '123456')
    await user.click(screen.getByRole('button', { name: /continuar$/i }))

    expect(await screen.findByText(/como você participa do time/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /jogador/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /suas posições/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /wr/i }))
    await user.click(screen.getByRole('button', { name: /criar conta/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })
  })

  it('shows pending state for new staff registration', async () => {
    const user = userEvent.setup()
    renderWithAuth(<App />, { route: '/login' })

    await user.click(screen.getByRole('button', { name: /entrar com código por e-mail/i }))
    expect(screen.getByText(/navigators/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/nome completo/i), 'Marcos Viana')
    await user.type(screen.getByLabelText(/e-mail/i), 'marcos@navigators.fa')
    await user.click(screen.getByRole('button', { name: /receber código de 6 dígitos/i }))

    await user.type(screen.getByLabelText(/dígito 1 do código de verificação/i), '123456')
    await user.click(screen.getByRole('button', { name: /continuar$/i }))

    await user.click(screen.getByRole('button', { name: /staff/i }))

    expect(await screen.findByText(/cadastro pendente/i)).toBeInTheDocument()
  })
})

describe('Screen states', () => {
  it('renders loading state while session is being checked', () => {
    renderWithAuth(<App />, { route: '/' })
    expect(screen.getByLabelText(/verificando sessão/i)).toBeInTheDocument()
  })

  it('renders error state when session request fails', async () => {
    server.use(
      http.get('/auth/session', () => {
        return new HttpResponse(null, { status: 500 })
      }),
    )

    renderWithAuth(<App />, { route: '/' })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})

describe('Google login regression', () => {
  beforeEach(() => {
    server.use(
      http.get('/auth/session', () => {
        return new HttpResponse(null, { status: 401 })
      }),
    )
  })

  it('shows accessible feedback when Google login is unavailable', async () => {
    server.use(
      http.get('/auth/google', () => {
        return HttpResponse.json({ error: 'Login com Google não configurado' }, { status: 503 })
      }),
    )

    const user = userEvent.setup()
    renderWithAuth(<App />, { route: '/login' })

    await user.click(screen.getByRole('button', { name: /entrar com o google/i }))

    const alert = await screen.findByRole('alert', {}, { timeout: 2000 })
    expect(alert).toHaveTextContent(/login com google não configurado/i)
  })

  it('shows accessible feedback when Google returns an error parameter', async () => {
    renderWithAuth(<App />, { route: `/auth/google/callback${googleErrorSearch}` })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/você cancelou o login com google/i)
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument()
  })

  it('shows accessible feedback for access_denied redirect at root', async () => {
    renderWithAuth(<App />, { route: '/?login=erro&motivo=access_denied' })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/você cancelou o login com google/i)
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument()
  })
})

describe('Design system data-slot', () => {
  it('renders app shell with data-slot and responsive navigation', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    expect(document.querySelector('[data-slot="app-shell"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="sidebar"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="bottom-nav"]')).toBeInTheDocument()
  })

  it('renders cards and badges with data-slot on Home', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    expect(document.querySelectorAll('[data-slot="card"]').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('[data-slot="badge"]').length).toBeGreaterThan(0)
    expect(document.querySelector('[data-slot="section-heading"]')).toBeInTheDocument()
  })

  it('renders UnitBadge and RosterStatusBadge with data-variant', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            id: 'usr-2',
            email: 'coach@navigators.fa',
            name: 'Carlos Eduardo',
            phone: null,
            role: 'staff',
            approvalState: 'ativo',
            isAdmin: false,
            subRoles: ['head_coach'],
            positions: [],
            units: [],
          },
        })
      }),
    )

    renderWithAuth(<App />, { route: '/elenco' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /elenco/i })).toBeInTheDocument()
    })

    const badges = document.querySelectorAll('[data-slot="badge"]')
    expect(badges.length).toBeGreaterThan(0)
    expect(Array.from(badges).some((b) => b.classList.contains('position-pill--pending'))).toBe(true)
    const pendingPill = document.querySelector('.position-pill--pending')
    expect(pendingPill).toHaveTextContent(/^CB$/)
    expect(pendingPill?.querySelector('[data-icon="clock"]')).toHaveAttribute(
      'aria-label',
      'Aguardando validação',
    )
    expect(Array.from(badges).some((b) => b.getAttribute('data-variant') === 'available')).toBe(true)
  })

  it('requires data-slot and data-variant on every badge', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const allBadges = document.querySelectorAll('[data-slot="badge"]')
    expect(allBadges.length).toBeGreaterThan(0)
    for (const badge of Array.from(allBadges)) {
      expect(badge).toHaveAttribute('data-slot', 'badge')
      expect(badge).toHaveAttribute('data-variant')
    }
  })

  it('does not render icons inside badges', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            id: 'usr-2',
            email: 'coach@navigators.fa',
            name: 'Carlos Eduardo',
            phone: null,
            role: 'staff',
            approvalState: 'ativo',
            isAdmin: false,
            subRoles: ['head_coach'],
            positions: [],
            units: [],
          },
        })
      }),
    )

    renderWithAuth(<App />, { route: '/elenco' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /elenco/i })).toBeInTheDocument()
    })

    const iconGlyphs = /[\u2713\u2715\u0021\u2605\u23F3\u{1F4F2}\u2694\u{1F6E1}\u{1F9B6}\u002B]/u
    const allBadges = document.querySelectorAll('[data-slot="badge"]')
    expect(allBadges.length).toBeGreaterThan(0)
    for (const badge of Array.from(allBadges)) {
      expect(badge.textContent).not.toMatch(iconGlyphs)
      if (!badge.classList.contains('position-pill--pending') && !badge.classList.contains('position-pill--approved')) {
        expect(badge.textContent).not.toMatch(/\u2014/u)
      }
    }
  })

  it('does not render icons inside any button', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            id: 'usr-2',
            email: 'coach@navigators.fa',
            name: 'Carlos Eduardo',
            phone: null,
            role: 'staff',
            approvalState: 'ativo',
            isAdmin: false,
            subRoles: ['head_coach'],
            positions: [],
            units: [],
          },
        })
      }),
    )

    renderWithAuth(<App />, { route: '/elenco' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /elenco/i })).toBeInTheDocument()
    })

    const iconGlyphs = /[\u2713\u2715\u002B\u271A\u2795\u26A0\u21BB\u2191\u2193\u2190\u2192\u1F514]/u
    const controls = [
      ...screen.queryAllByRole('button'),
      ...screen.getAllByRole('link', { name: /alterar status/i }),
    ]
    expect(controls.length).toBeGreaterThan(0)
    for (const control of controls) {
      expect(control.textContent).not.toMatch(iconGlyphs)
    }
  })

  it('renders highlighted cards with flat surfaces instead of gradients', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    const highlighted = document.querySelector('[data-variant="highlight"]')
    expect(highlighted).toBeInTheDocument()
    const bgImage = window.getComputedStyle(highlighted!).backgroundImage
    expect(bgImage === 'none' || bgImage === '').toBe(true)
  })

  it('does not use mono font-family anywhere in the rendered app', async () => {
    renderWithAuth(<App />, { route: '/' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument()
    })

    expect(document.querySelector('.mono')).not.toBeInTheDocument()

    const allElements = document.querySelectorAll('*')
    for (const element of Array.from(allElements)) {
      const fontFamily = window.getComputedStyle(element).fontFamily
      expect(fontFamily).not.toMatch(
        /JetBrains Mono|SFMono-Regular|SFMono|Menlo|Monaco|Consolas/i,
      )
    }
  })
})
