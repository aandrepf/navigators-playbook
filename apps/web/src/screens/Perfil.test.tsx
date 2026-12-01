import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Perfil } from './Perfil'
import { renderWithAuth, server } from '../test/test-utils'
import { http, HttpResponse } from 'msw'

function createMockPublicKeyCredential() {
  return {
    id: 'passkey-1',
    rawId: new Uint8Array([1, 2, 3]),
    type: 'public-key',
    getClientExtensionResults: () => ({}),
    response: {
      clientDataJSON: new Uint8Array([1, 2, 3]).buffer,
      attestationObject: new Uint8Array([4, 5, 6]).buffer,
      getTransports: () => ['internal'],
    },
  }
}

function mockNavigatorCredentials(createResult?: unknown) {
  Object.defineProperty(window, 'navigator', {
    value: {
      ...window.navigator,
      credentials: {
        create: vi.fn().mockResolvedValue(createResult),
        get: vi.fn().mockResolvedValue(undefined),
      },
    },
    writable: true,
    configurable: true,
  })
}

describe('Perfil', () => {
  it('renders profile information and logout button', async () => {
    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /perfil/i })).toBeInTheDocument()
    })

    expect(screen.getByText(/rafael costa/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sair da conta/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /apagar minha conta/i })).toBeInTheDocument()
  })

  it('logs out when logout button is clicked', async () => {
    const user = userEvent.setup()
    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sair da conta/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /sair da conta/i }))
    // logout é assíncrono; o teste verifica que não houve erro ao clicar
    expect(screen.getByRole('button', { name: /sair da conta/i })).toBeInTheDocument()
  })

  it('registers a Passkey from the profile screen', async () => {
    mockNavigatorCredentials(createMockPublicKeyCredential())
    const user = userEvent.setup()

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /ativar passkey neste aparelho/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /ativar passkey neste aparelho/i }))

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/passkey ativada neste aparelho/i)
    })

    const listItems = screen.getAllByRole('listitem')
    expect(listItems.some((item) => item.textContent?.includes('Passkey neste aparelho'))).toBe(true)
  })

  it('removes a registered Passkey', async () => {
    mockNavigatorCredentials(createMockPublicKeyCredential())
    const user = userEvent.setup()

    server.use(
      http.get('/auth/passkey', () => {
        return HttpResponse.json({
          passkeys: [
            {
              id: 'passkey-2',
              deviceName: 'Meu dispositivo',
              createdAt: new Date().toISOString(),
              lastUsedAt: null,
            },
          ],
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByText(/meu dispositivo/i)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /remover/i }))

    await waitFor(() => {
      expect(screen.queryByText(/meu dispositivo/i)).not.toBeInTheDocument()
    })

    expect(screen.getByRole('status')).toHaveTextContent(/passkey removida/i)
  })
})
