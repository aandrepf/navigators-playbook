import { useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { isPendingStaff, isRejectedStaff } from '../lib/permissions'
import { CloseIcon, MenuIcon, NavigatorsMark } from './NavIcons'
import { useProfileMenu } from './ProfileMenuContext'
import { Avatar, Badge, Tooltip } from './ui'

export function TopBar() {
  const { state } = useAuth()
  const location = useLocation()
  const { isOpen, toggle } = useProfileMenu()

  const user = state.status === 'authenticated' ? state.user : null
  const showProfileMenuToggle = location.pathname.startsWith('/perfil')

  return (
    <header
      className={showProfileMenuToggle ? 'mobile-topbar mobile-topbar--profile' : 'mobile-topbar'}
      data-slot="mobile-topbar"
      data-route-mode={showProfileMenuToggle ? 'profile' : 'operational'}
    >
      <div className="mobile-topbar__brand">
        <NavigatorsMark size={showProfileMenuToggle ? 'default' : 'sm'} />
        <span className="mobile-topbar__title">Navigators</span>
      </div>

      <div className="mobile-topbar__actions">
        {isPendingStaff(user) && <Badge variant="unavailable">Cadastro Pendente</Badge>}
        {isRejectedStaff(user) && <Badge variant="destructive">Recusado</Badge>}

        {showProfileMenuToggle ? (
          <Tooltip
            content={isOpen ? 'Fechar menu da conta' : 'Abrir menu da conta'}
            placement="bottom"
          >
            <button
              type="button"
              className="menu-toggle-btn"
              aria-label={isOpen ? 'Fechar menu da conta' : 'Abrir menu da conta'}
              aria-expanded={isOpen}
              onClick={toggle}
            >
              {isOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
            </button>
          </Tooltip>
        ) : (
          user && (
            <Tooltip content={`Perfil de ${user.name ?? user.email}`} placement="bottom">
              <Avatar
                alt={user.name ?? user.email}
                size="sm"
                className="mobile-topbar__avatar"
                aria-label={`Perfil de ${user.name ?? user.email}`}
              />
            </Tooltip>
          )
        )}
      </div>
    </header>
  )
}
