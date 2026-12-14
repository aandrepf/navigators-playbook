import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { canAccessStaffArea, isPendingStaff, isRejectedStaff } from '../lib/permissions'
import { TopBar } from './TopBar'
import { NavIcon, NavigatorsMark, type NavIconName } from './NavIcons'
import { ProfileMenuContext, type ProfileMenuState } from './ProfileMenuContext'
import { Avatar, Badge, Tooltip } from './ui'

type NavItem = {
  to: string
  label: string
  icon: NavIconName
}

const SUBROLE_LABELS: Record<string, string> = {
  head_coach: 'Head Coach',
  coordenador_ofensivo: 'Coordenador Ofensivo',
  coordenador_defensivo: 'Coordenador Defensivo',
  coordenador_special_teams: 'Coordenador de Special Teams',
}

const CAMPO_NAV: readonly NavItem[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/evento', label: 'Evento', icon: 'evento' },
  { to: '/playbook', label: 'Playbook', icon: 'playbook' },
  { to: '/jogo', label: 'Jogo', icon: 'jogo' },
]

const TIME_NAV: readonly NavItem[] = [
  { to: '/staff', label: 'Staff', icon: 'staff' },
  { to: '/elenco', label: 'Elenco', icon: 'elenco' },
]

const CONTA_NAV: readonly NavItem[] = [{ to: '/perfil', label: 'Perfil', icon: 'perfil' }]

const PLAYER_NAV: readonly NavItem[] = [...CAMPO_NAV, ...CONTA_NAV]
const STAFF_NAV: readonly NavItem[] = [...CAMPO_NAV, ...TIME_NAV, ...CONTA_NAV]

const MENU_EXIT_DURATION_MS = 220

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isActive(to: string, pathname: string) {
  if (to === '/') {
    return pathname === '/'
  }
  return pathname.startsWith(to)
}

export function AppShell() {
  const { state } = useAuth()
  const location = useLocation()
  const [menuOpenedOnPath, setMenuOpenedOnPath] = useState<string | null>(null)
  const [isClosing, setIsClosing] = useState(false)
  const closeTimerRef = useRef<number | null>(null)

  const isProfileRoute = location.pathname.startsWith('/perfil')
  const isElencoRoute = location.pathname.startsWith('/elenco')
  const isStaffRoute = location.pathname.startsWith('/staff')
  const isMenuMounted = isProfileRoute && menuOpenedOnPath === location.pathname
  const menuState: ProfileMenuState = !isMenuMounted
    ? 'closed'
    : isClosing
      ? 'closing'
      : 'open'
  const isProfileMenuOpen = menuState === 'open'

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const setOpen = useCallback(
    (open: boolean) => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }

      if (open) {
        setIsClosing(false)
        setMenuOpenedOnPath(location.pathname)
        return
      }

      if (menuOpenedOnPath !== location.pathname) {
        setIsClosing(false)
        setMenuOpenedOnPath(null)
        return
      }

      if (prefersReducedMotion()) {
        setIsClosing(false)
        setMenuOpenedOnPath(null)
        return
      }

      setIsClosing(true)
      closeTimerRef.current = window.setTimeout(() => {
        setMenuOpenedOnPath(null)
        setIsClosing(false)
        closeTimerRef.current = null
      }, MENU_EXIT_DURATION_MS)
    },
    [location.pathname, menuOpenedOnPath],
  )

  const toggle = useCallback(() => {
    setOpen(!isProfileMenuOpen)
  }, [isProfileMenuOpen, setOpen])

  const profileMenuValue = useMemo(
    () => ({
      isOpen: isProfileMenuOpen,
      menuState,
      setOpen,
      toggle,
    }),
    [isProfileMenuOpen, menuState, setOpen, toggle],
  )

  const user = state.status === 'authenticated' ? state.user : null
  const hasStaffAccess = canAccessStaffArea(user)
  const isPending = isPendingStaff(user)
  const isRejected = isRejectedStaff(user)
  const navItems = hasStaffAccess ? STAFF_NAV : PLAYER_NAV

  const roleSummary = (() => {
    if (!user) return 'Carregando...'
    if (user.role === 'staff') {
      const roles = user.subRoles.map((role) => SUBROLE_LABELS[role] ?? role)
      if (user.isAdmin) {
        roles.push('Admin')
      }
      return roles.length > 0 ? roles.join(', ') : 'Staff'
    }
    return user.isAdmin ? 'Admin' : 'Jogador'
  })()

  const sidebarGroups: Array<{ label: string; items: readonly NavItem[] }> = hasStaffAccess
    ? [
        { label: 'CAMPO', items: CAMPO_NAV },
        { label: 'TIME', items: TIME_NAV },
        { label: 'CONTA', items: CONTA_NAV },
      ]
    : [
        { label: 'CAMPO', items: CAMPO_NAV },
        { label: 'CONTA', items: CONTA_NAV },
      ]

  const shellClassName = isProfileMenuOpen ? 'app-shell app-shell--menu-open' : 'app-shell'
  const sidebarClassName = isProfileRoute ? 'app-sidebar app-sidebar--collapsed' : 'app-sidebar'

  return (
    <ProfileMenuContext.Provider value={profileMenuValue}>
      <div className={shellClassName} data-slot="app-shell">
        <a href="#conteudo-principal" className="skip-link">
          Pular para o conteúdo principal
        </a>

        <nav
          className={sidebarClassName}
          data-slot="sidebar"
          data-collapsed={isProfileRoute ? 'true' : 'false'}
          aria-label="Navegação principal desktop"
        >
          <div className="sidebar-top">
            <div className="sidebar-team-header">
              <div className="sidebar-team-name">
                <Tooltip content="Navigators" placement="right" disabled={!isProfileRoute}>
                  <NavigatorsMark />
                </Tooltip>
                <span className="sidebar-team-name__label">Navigators</span>
              </div>
            </div>

            <div className="sidebar-nav-groups">
              {sidebarGroups.map((group) => (
                <div key={group.label} className="sidebar-nav-group">
                  <div className="sidebar-nav-group-header">
                    <p className="sidebar-nav-group-label">{group.label}</p>
                    <span className="sidebar-nav-group-divider" aria-hidden="true" />
                  </div>
                  <ul className="sidebar-nav-list">
                    {group.items.map((item) => (
                      <li key={item.to}>
                        <Tooltip content={item.label} placement="right" disabled={!isProfileRoute}>
                          <NavLink
                            to={item.to}
                            className="nav-item-btn"
                            aria-label={item.label}
                            aria-current={isActive(item.to, location.pathname) ? 'page' : undefined}
                          >
                            <NavIcon name={item.icon} size={20} strokeWidth={1.5} />
                            <span className="nav-item-btn__label">{item.label}</span>
                          </NavLink>
                        </Tooltip>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {user && (
            <Tooltip
              content={`${user.name ?? user.email} — ${roleSummary}`}
              placement="right"
              disabled={!isProfileRoute}
            >
              <div className="sidebar-profile-card" data-slot="profile-card">
                <Avatar alt={user.name ?? user.email} size="sm" />
                <div data-slot="profile-card-details">
                  <span data-slot="profile-card-name">{user.name ?? user.email}</span>
                  <span data-slot="profile-card-body">{roleSummary}</span>
                </div>
                {isPending ? (
                  <span className="sidebar-profile-card__badge">
                    <Badge variant="unavailable">Pendente</Badge>
                  </span>
                ) : isRejected ? (
                  <span className="sidebar-profile-card__badge">
                    <Badge variant="destructive">Recusado</Badge>
                  </span>
                ) : (
                  !isProfileRoute && (
                    <span className="sidebar-profile-card__chevron" aria-hidden="true">
                      ▸
                    </span>
                  )
                )}
              </div>
            </Tooltip>
          )}
        </nav>

        <div className="app-main-wrapper">
          <TopBar />
          <main
            id="conteudo-principal"
            className={
              isProfileRoute
                ? 'app-main app-main--flush'
                : isElencoRoute
                  ? 'app-main app-main--elenco'
                  : isStaffRoute
                    ? 'app-main app-main--staff'
                    : 'app-main'
            }
            tabIndex={-1}
          >
            <Outlet />
          </main>
        </div>

        <nav
          className="app-bottom-nav"
          data-slot="bottom-nav"
          aria-label="Navegação principal mobile"
        >
          {navItems.map((item) => (
            <Tooltip key={item.to} content={item.label} placement="top">
              <NavLink
                to={item.to}
                className="bottom-nav-btn"
                aria-label={item.label}
                aria-current={isActive(item.to, location.pathname) ? 'page' : undefined}
              >
                <NavIcon name={item.icon} size={24} strokeWidth={1.8} />
                <span className="sr-only">{item.label}</span>
              </NavLink>
            </Tooltip>
          ))}
        </nav>
      </div>
    </ProfileMenuContext.Provider>
  )
}
