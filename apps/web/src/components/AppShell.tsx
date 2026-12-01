import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { TopBar } from './TopBar'
import { NavIcon, NavigatorsMark, type NavIconName } from './NavIcons'
import { Badge, Avatar } from './ui'

type NavItem = {
  to: string
  label: string
  icon: NavIconName
}

const CAMPO_NAV: readonly NavItem[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/evento', label: 'Evento', icon: 'evento' },
  { to: '/playbook', label: 'Playbook', icon: 'playbook' },
  { to: '/jogo', label: 'Jogo', icon: 'jogo' },
]

const TIME_NAV: readonly NavItem[] = [{ to: '/elenco', label: 'Elenco', icon: 'elenco' }]

const CONTA_NAV: readonly NavItem[] = [{ to: '/perfil', label: 'Perfil', icon: 'perfil' }]

const PLAYER_NAV: readonly NavItem[] = [...CAMPO_NAV, ...CONTA_NAV]
const STAFF_NAV: readonly NavItem[] = [...CAMPO_NAV, ...TIME_NAV, ...CONTA_NAV]

function isActive(to: string, pathname: string) {
  if (to === '/') {
    return pathname === '/'
  }
  return pathname.startsWith(to)
}

export function AppShell() {
  const { state } = useAuth()
  const location = useLocation()

  const user = state.status === 'authenticated' ? state.user : null
  const isStaff = user?.role === 'staff'
  const isPending = user?.approvalState === 'pendente'
  const navItems = isStaff ? STAFF_NAV : PLAYER_NAV

  const sidebarGroups: Array<{ label: string; items: readonly NavItem[] }> = isStaff
    ? [
        { label: 'CAMPO', items: CAMPO_NAV },
        { label: 'TIME', items: TIME_NAV },
        { label: 'CONTA', items: CONTA_NAV },
      ]
    : [
        { label: 'CAMPO', items: CAMPO_NAV },
        { label: 'CONTA', items: CONTA_NAV },
      ]

  return (
    <div className="app-shell" data-slot="app-shell">
      <a href="#conteudo-principal" className="skip-link">
        Pular para o conteúdo principal
      </a>

      <nav className="app-sidebar" data-slot="sidebar" aria-label="Navegação principal desktop">
        <div>
          <div className="sidebar-team-header">
            <div className="sidebar-team-name">
              <NavigatorsMark />
              <span>Navigators</span>
            </div>
            <div className="sidebar-user-meta">
              {user ? (
                <>
                  Papel: {user.role === 'staff' ? 'Staff' : 'Jogador'}
                  {isPending && ' • Cadastro Pendente'}
                </>
              ) : (
                'Carregando...'
              )}
            </div>
          </div>

          <div className="sidebar-nav-groups">
            {sidebarGroups.map((group) => (
              <div key={group.label} className="sidebar-nav-group">
                <p className="sidebar-nav-group-label">{group.label}</p>
                <ul className="sidebar-nav-list">
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className="nav-item-btn"
                        aria-current={isActive(item.to, location.pathname) ? 'page' : undefined}
                      >
                        <NavIcon name={item.icon} size={20} strokeWidth={1.5} />
                        <span className="nav-item-btn__label">{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {user && (
          <div className="sidebar-profile-card" data-slot="profile-card">
            <Avatar alt={user.name ?? user.email} size="default" />
            <div data-slot="profile-card-details">
              <span data-slot="profile-card-name">{user.name ?? user.email}</span>
              <span data-slot="profile-card-body">
                {user.role === 'staff' ? 'Staff' : 'Jogador'}
                {user.subRoles.length > 0 && ` • ${user.subRoles.join(', ')}`}
              </span>
            </div>
            {isPending ? (
              <Badge variant="unavailable">Pendente</Badge>
            ) : (
              <Badge variant="available">Ativo</Badge>
            )}
          </div>
        )}
      </nav>

      <div className="app-main-wrapper">
        <TopBar />
        <main id="conteudo-principal" className="app-main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <nav className="app-bottom-nav" data-slot="bottom-nav" aria-label="Navegação principal mobile">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className="bottom-nav-btn"
            aria-label={item.label}
            aria-current={isActive(item.to, location.pathname) ? 'page' : undefined}
          >
            <NavIcon name={item.icon} size={24} strokeWidth={1.8} />
            <span className="sr-only">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
