import { useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { CloseIcon, MenuIcon, NavigatorsMark } from './NavIcons'
import { useProfileMenu } from './ProfileMenuContext'
import { Badge } from './ui'

export function TopBar() {
  const { state } = useAuth()
  const location = useLocation()
  const { isOpen, toggle } = useProfileMenu()

  const user = state.status === 'authenticated' ? state.user : null
  const showProfileMenuToggle = location.pathname.startsWith('/perfil')

  return (
    <header className="mobile-topbar" data-slot="mobile-topbar">
      <div className="mobile-topbar__brand">
        <NavigatorsMark />
        <h1 className="mobile-topbar__title">Navigators</h1>
      </div>

      <div className="mobile-topbar__actions">
        {user?.approvalState === 'pendente' && (
          <Badge variant="unavailable">Cadastro Pendente</Badge>
        )}

        {showProfileMenuToggle && (
          <button
            type="button"
            className="menu-toggle-btn"
            aria-label={isOpen ? 'Fechar menu da conta' : 'Abrir menu da conta'}
            aria-expanded={isOpen}
            onClick={toggle}
          >
            {isOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        )}
      </div>
    </header>
  )
}
