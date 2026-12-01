import { useAuth } from '../hooks/useAuth'
import { NavigatorsMark } from './NavIcons'
import { Badge } from './ui'

const SUBROLE_LABELS: Record<string, string> = {
  head_coach: 'Head Coach',
  coordenador_ofensivo: 'Coordenador Ofensivo',
  coordenador_defensivo: 'Coordenador Defensivo',
  coordenador_special_teams: 'Coordenador de Special Teams',
}

export function TopBar() {
  const { state } = useAuth()

  const user = state.status === 'authenticated' ? state.user : null
  const subRolesLabel = user?.subRoles.map((role) => SUBROLE_LABELS[role] ?? role).join(', ')

  return (
    <header className="mobile-topbar">
      <div className="mobile-topbar__brand">
        <NavigatorsMark size="sm" />
        <div>
          <h1 className="mobile-topbar__title">Navigators</h1>
          <div className="mobile-topbar__subtitle">
            {user ? (
              <>
                {user.role === 'staff' ? 'Staff' : 'Jogador'}
                {subRolesLabel && ` • ${subRolesLabel}`}
              </>
            ) : (
              'Carregando...'
            )}
          </div>
        </div>
      </div>
      <div className="badge-row">
        {user?.approvalState === 'pendente' && (
          <Badge variant="unavailable">Cadastro Pendente</Badge>
        )}
      </div>
    </header>
  )
}
