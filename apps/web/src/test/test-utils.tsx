import { render as rtlRender } from '@testing-library/react'
import { AppearanceProvider } from '../hooks/AppearanceProvider'
import { AuthProvider } from '../hooks/AuthProvider'
import { server } from './server'

export { server }

export function renderWithAuth(ui: React.ReactElement, { route = '/' } = {}) {
  window.history.pushState({}, 'Test page', route)
  return rtlRender(
    <AppearanceProvider>
      <AuthProvider>{ui}</AuthProvider>
    </AppearanceProvider>,
  )
}
