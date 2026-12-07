import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Perfil } from './Perfil'
import { renderWithAuth, server } from '../test/test-utils'
import { http, HttpResponse } from 'msw'
import { mockStaff, mockUser } from '../mocks/handlers'
import { APPEARANCE_STORAGE_KEY } from '../hooks/useAppearance'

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
  beforeEach(() => {
    window.localStorage.removeItem(APPEARANCE_STORAGE_KEY)
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.removeAttribute('data-font-size')
    document.documentElement.style.removeProperty('--club-primary')
    document.documentElement.style.removeProperty('--club-secondary')
  })

  afterEach(() => {
    window.localStorage.removeItem(APPEARANCE_STORAGE_KEY)
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.removeAttribute('data-font-size')
  })

  it('renders only Dados no elenco, Posições em campo and Guardar on default Meu Perfil view', async () => {
    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /meu perfil/i })).toBeInTheDocument()
    })

    expect(screen.getByText(/rafael costa/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /dados no elenco/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /posições em campo/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^guardar$/i })).toBeInTheDocument()
    expect(screen.queryByText(/companheiros do elenco/i)).not.toBeInTheDocument()

    // Blocos dedicados NÃO aparecem inline na visão padrão Meu Perfil
    expect(screen.queryByRole('heading', { name: /acesso rápido \(passkey\)/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /sessão e privacidade/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /zona de perigo/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /ativar passkey neste aparelho/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sair da conta/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /apagar minha conta/i })).not.toBeInTheDocument()
  })

  it('navigates to dedicated Sessão e Privacidade and Zona de Perigo sections', async () => {
    const user = userEvent.setup()
    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /meu perfil/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('tab', { name: /sessão e privacidade/i }))
    expect(screen.getByRole('heading', { name: /sessão e privacidade/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sair da conta/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /zona de perigo/i }))
    expect(screen.getByRole('heading', { name: /zona de perigo/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /apagar minha conta/i })).toBeInTheDocument()
  })

  it('logs out when logout button is clicked in Sessão e Privacidade', async () => {
    const user = userEvent.setup()
    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /sessão e privacidade/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('tab', { name: /sessão e privacidade/i }))
    await user.click(screen.getByRole('button', { name: /sair da conta/i }))
    expect(screen.getByRole('button', { name: /sair da conta/i })).toBeInTheDocument()
  })

  it('registers a Passkey from the dedicated Passkeys section', async () => {
    mockNavigatorCredentials(createMockPublicKeyCredential())
    const user = userEvent.setup()

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /passkeys/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('tab', { name: /passkeys/i }))

    expect(
      screen.getByRole('button', { name: /ativar passkey neste aparelho/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /ativar passkey neste aparelho/i }))

    await waitFor(() => {
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('data-slot', 'alert')
      expect(status).toHaveAttribute('data-variant', 'success')
      expect(status).toHaveTextContent(/passkey ativada neste aparelho/i)
    })

    const listItems = screen.getAllByRole('listitem')
    expect(listItems.some((item) => item.textContent?.includes('Passkey neste aparelho'))).toBe(
      true,
    )
  })

  it('removes a registered Passkey in the dedicated Passkeys section', async () => {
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
      expect(screen.getByRole('tab', { name: /passkeys/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('tab', { name: /passkeys/i }))

    await waitFor(() => {
      expect(screen.getByText(/meu dispositivo/i)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /remover/i }))

    await waitFor(() => {
      expect(screen.queryByText(/meu dispositivo/i)).not.toBeInTheDocument()
    })

    const passkeyStatus = screen.getByRole('status')
    expect(passkeyStatus).toHaveAttribute('data-slot', 'alert')
    expect(passkeyStatus).toHaveAttribute('data-variant', 'success')
    expect(passkeyStatus).toHaveTextContent(/passkey removida/i)
  })

  it('displays real readonly roster status with return date and note without edit controls', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            ...mockUser,
            rosterStatus: 'lesionado',
            rosterNote: 'Fisioterapia no joelho direito',
            expectedReturnAt: '2026-12-20T00:00:00.000Z',
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByText(/lesionado/i)).toBeInTheDocument()
    })

    expect(screen.getByText(/20\/12\/2026/i)).toBeInTheDocument()
    expect(screen.getByText(/fisioterapia no joelho direito/i)).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: /status do elenco/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /alterar status/i })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /informar indisponibilidade/i }),
    ).not.toBeInTheDocument()
  })

  it('hides Informar indisponibilidade when player status is reformado', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            ...mockUser,
            rosterStatus: 'reformado',
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByText('Reformado')).toBeInTheDocument()
    })

    expect(
      screen.queryByRole('button', { name: /informar indisponibilidade/i }),
    ).not.toBeInTheDocument()
  })

  it('allows player to report unavailability via dialog and transitions status to Aguardando análise', async () => {
    const user = userEvent.setup()
    let capturedReason: string | null = null

    server.use(
      http.put('/me/unavailability', async ({ request }) => {
        const body = (await request.json()) as { reason?: string }
        capturedReason = body.reason ?? null
        return HttpResponse.json({
          user: {
            ...mockUser,
            rosterStatus: 'indisponivel',
            unavailabilityType: null,
            unavailabilityReason: body.reason ?? '',
            expectedReturnAt: null,
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /informar indisponibilidade/i }),
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /informar indisponibilidade/i }))

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', { name: /informar indisponibilidade/i }),
    ).toBeInTheDocument()
    const modalNote = within(dialog).getByRole('note')
    expect(modalNote).toHaveAttribute('data-slot', 'alert')
    expect(modalNote).toHaveAttribute('data-variant', 'info')
    expect(modalNote).toHaveTextContent(/até que o staff classifique/i)
    expect(within(dialog).getByRole('img', { name: 'Aguardando análise' })).toHaveAttribute(
      'data-icon',
      'clock',
    )
    expect(within(dialog).queryByText('Indisponível (Aguardando análise)')).not.toBeInTheDocument()

    // Validação de motivo vazio
    await user.click(within(dialog).getByRole('button', { name: /enviar indisponibilidade/i }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /informe o motivo da indisponibilidade/i,
    )

    // Preenche motivo válido e envia
    await user.type(
      within(dialog).getByLabelText(/motivo da indisponibilidade/i),
      'Viagem profissional até sexta-feira',
    )
    await user.click(within(dialog).getByRole('button', { name: /enviar indisponibilidade/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    expect(capturedReason).toBe('Viagem profissional até sexta-feira')
    expect(
      screen.getByRole('img', { name: 'Aguardando análise' }).closest('[data-slot="badge"]'),
    ).toHaveTextContent(/^Indisponível$/)
    expect(screen.getByText(/viagem profissional até sexta-feira/i)).toBeInTheDocument()
    const unavailStatus = screen.getByRole('status')
    expect(unavailStatus).toHaveAttribute('data-slot', 'alert')
    expect(unavailStatus).toHaveAttribute('data-variant', 'success')
    expect(unavailStatus).toHaveTextContent(/indisponibilidade enviada/i)
  })

  it('allows updating pending unavailability reason with pre-filled textarea and dedicated copy', async () => {
    const user = userEvent.setup()
    let capturedReason: string | null = null

    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            ...mockUser,
            rosterStatus: 'indisponivel',
            unavailabilityType: null,
            unavailabilityReason: 'Prova da faculdade no domingo',
          },
        })
      }),
      http.put('/me/unavailability', async ({ request }) => {
        const body = (await request.json()) as { reason?: string }
        capturedReason = body.reason ?? null
        return HttpResponse.json({
          user: {
            ...mockUser,
            rosterStatus: 'indisponivel',
            unavailabilityType: null,
            unavailabilityReason: body.reason ?? '',
            expectedReturnAt: null,
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^atualizar motivo$/i })).toBeInTheDocument()
    })
    expect(
      screen.queryByRole('button', { name: /informar indisponibilidade/i }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^atualizar motivo$/i }))

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', { name: /atualizar motivo da indisponibilidade/i }),
    ).toBeInTheDocument()

    const textarea = within(dialog).getByLabelText(/motivo da indisponibilidade/i)
    expect(textarea).toHaveValue('Prova da faculdade no domingo')

    await user.clear(textarea)
    await user.type(textarea, 'Prova da faculdade reagendada para segunda')
    await user.click(within(dialog).getByRole('button', { name: /^atualizar motivo$/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    expect(capturedReason).toBe('Prova da faculdade reagendada para segunda')
    expect(
      screen.getByRole('img', { name: 'Aguardando análise' }).closest('[data-slot="badge"]'),
    ).toHaveTextContent(/^Indisponível$/)
    expect(screen.getByText(/prova da faculdade reagendada para segunda/i)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      /motivo da indisponibilidade atualizado\. seu status segue aguardando análise do staff\./i,
    )
  })

  it.each(['justificada', 'injustificada'] as const)(
    'hides unavailability action button after staff classifies status as %s',
    async (unavailabilityType) => {
      server.use(
        http.get('/auth/session', () => {
          return HttpResponse.json({
            user: {
              ...mockUser,
              rosterStatus: 'indisponivel',
              unavailabilityType,
              unavailabilityReason: 'Viagem a trabalho',
            },
          })
        }),
      )

      renderWithAuth(<Perfil />, { route: '/perfil' })

      const accessibleName =
        unavailabilityType === 'justificada' ? 'Justificada' : 'Injustificada'
      const mark = await screen.findByRole('img', { name: accessibleName })
      expect(mark).toHaveAttribute(
        'data-icon',
        unavailabilityType === 'justificada' ? 'circle-check' : 'circle-x',
      )
      expect(mark.closest('[data-slot="badge"]')).toHaveTextContent(/^Indisponível$/)

      expect(
        screen.queryByRole('button', { name: /informar indisponibilidade/i }),
      ).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /atualizar motivo/i })).not.toBeInTheDocument()
    },
  )

  it('shows conflict alert and refreshes session when PUT /me/unavailability returns 409', async () => {
    const user = userEvent.setup()
    let sessionCallCount = 0

    server.use(
      http.get('/auth/session', () => {
        sessionCallCount += 1
        if (sessionCallCount === 1) {
          return HttpResponse.json({
            user: {
              ...mockUser,
              rosterStatus: 'indisponivel',
              unavailabilityType: null,
              unavailabilityReason: 'Motivo inicial',
            },
          })
        }
        return HttpResponse.json({
          user: {
            ...mockUser,
            rosterStatus: 'indisponivel',
            unavailabilityType: 'justificada',
            unavailabilityReason: 'Motivo inicial',
          },
        })
      }),
      http.put('/me/unavailability', () => {
        return HttpResponse.json(
          {
            error:
              'Sua indisponibilidade já foi classificada pelo staff e não pode mais ser alterada pelo perfil.',
          },
          { status: 409 },
        )
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^atualizar motivo$/i })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /^atualizar motivo$/i }))
    const dialog = screen.getByRole('dialog')
    const textarea = within(dialog).getByLabelText(/motivo da indisponibilidade/i)
    await user.clear(textarea)
    await user.type(textarea, 'Novo motivo tardio')
    await user.click(within(dialog).getByRole('button', { name: /^atualizar motivo$/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    const conflictAlert = await screen.findByRole('alert')
    expect(conflictAlert).toHaveAttribute('data-slot', 'alert')
    expect(conflictAlert).toHaveAttribute('data-variant', 'error')
    expect(conflictAlert).toHaveTextContent(
      /sua indisponibilidade já foi classificada pelo staff/i,
    )
    expect(sessionCallCount).toBeGreaterThanOrEqual(2)
    const justifiedMark = await screen.findByRole('img', { name: 'Justificada' })
    expect(justifiedMark).toHaveAttribute('data-icon', 'circle-check')
    expect(justifiedMark.closest('[data-slot="badge"]')).toHaveTextContent(/^Indisponível$/)
    expect(screen.queryByRole('button', { name: /atualizar motivo/i })).not.toBeInTheDocument()
  })

  it('shows orientation callout when player has no positions registered', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            ...mockUser,
            positions: [],
            units: [],
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByText(/complete suas posições em campo/i)).toBeInTheDocument()
    })

    const note = screen.getByRole('note')
    expect(note).toHaveAttribute('data-slot', 'alert')
    expect(note).toHaveAttribute('data-variant', 'info')
    expect(note).toHaveTextContent(/complete suas posições em campo/i)
    expect(note).toHaveTextContent(/você ainda não tem posições cadastradas/i)
  })

  it('allows selecting positions and saving via external Guardar button to PUT /me/positions', async () => {
    const user = userEvent.setup()
    let capturedBody: { positions?: string[] } | null = null

    server.use(
      http.put('/me/positions', async ({ request }) => {
        capturedBody = (await request.json()) as { positions?: string[] }
        return HttpResponse.json({
          user: {
            ...mockUser,
            positions: [
              { unit: 'ofensiva', position: 'WR', approvalState: 'aprovada' },
              { unit: 'defesa', position: 'CB', approvalState: 'pendente' },
            ],
            units: ['ofensiva', 'defesa'],
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(
        within(screen.getByLabelText('Status de validação das posições')).getByText(/^WR$/),
      ).toBeInTheDocument()
    })
    const positionRow = screen.getByLabelText('Status de validação das posições')
    expect(positionRow).toHaveClass('badge-row')
    const approvedPosition = within(positionRow).getByText(/^WR$/)
    expect(approvedPosition).toHaveAttribute('data-slot', 'badge')
    expect(approvedPosition).toHaveAttribute('data-variant', 'available')
    expect(approvedPosition).toHaveClass('position-pill--approved')
    expect(approvedPosition.querySelector('svg')).toBeNull()
    expect(positionRow).not.toHaveTextContent(/Aprovada|✓/)

    // Verifica que ProfileExternalSaveRow está fora do ProfileMainContainer
    const mainCard = screen.getByTestId('profile-main-container')
    const saveButton = screen.getByRole('button', { name: /^guardar$/i })
    expect(mainCard.contains(saveButton)).toBe(false)

    const cbToggle = screen.getByRole('button', { name: 'CB' })
    expect(cbToggle).toHaveAttribute('aria-pressed', 'false')

    await user.click(cbToggle)
    expect(cbToggle).toHaveAttribute('aria-pressed', 'true')

    await user.click(saveButton)

    await waitFor(() => {
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('data-slot', 'alert')
      expect(status).toHaveAttribute('data-variant', 'success')
      expect(status).toHaveTextContent(/suas posições foram atualizadas/i)
    })

    expect(capturedBody).toEqual({ positions: ['WR', 'CB'] })
    const savedRow = screen.getByLabelText('Status de validação das posições')
    const approvedAfterSave = within(savedRow).getByText(/^WR$/)
    expect(approvedAfterSave).toHaveAttribute('data-slot', 'badge')
    expect(approvedAfterSave).toHaveAttribute('data-variant', 'available')
    expect(approvedAfterSave).toHaveClass('position-pill--approved')
    expect(approvedAfterSave.querySelector('svg')).toBeNull()
    await user.hover(approvedAfterSave)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    const pendingPosition = screen.getByRole('img', { name: 'Aguardando validação' })
    expect(pendingPosition).toHaveAttribute('data-icon', 'clock')
    const pendingPill = pendingPosition.closest('.position-pill--pending')
    expect(pendingPill).toHaveTextContent(/^CB$/)
    await user.hover(pendingPill!)
    expect(screen.getByRole('tooltip')).toHaveTextContent('CB — Aguardando validação')
    expect(pendingPill?.querySelector('.pending-label__text')).toHaveTextContent(/^CB$/)
    await user.unhover(pendingPill!)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(screen.getByText('DEFESA')).toBeInTheDocument()
  })

  it('shows alert if player tries to save with no positions selected', async () => {
    const user = userEvent.setup()
    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'WR' })).toHaveAttribute('aria-pressed', 'true')
    })

    // Desmarca a única posição selecionada (WR)
    await user.click(screen.getByRole('button', { name: 'WR' }))
    expect(screen.getByRole('button', { name: 'WR' })).toHaveAttribute('aria-pressed', 'false')

    await user.click(screen.getByRole('button', { name: /^guardar$/i }))

    const positionError = await screen.findByRole('alert')
    expect(positionError).toHaveAttribute('data-slot', 'alert')
    expect(positionError).toHaveAttribute('data-variant', 'error')
    expect(positionError).toHaveTextContent(
      /escolha ao menos uma posição antes de salvar/i,
    )
  })

  it('renders Aparência v2 sections in order, keeps coming-soon controls disabled, and applies changes immediately without Guardar/Restaurar padrão', async () => {
    const user = userEvent.setup()
    renderWithAuth(<Perfil />, { route: '/perfil' })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /meu perfil/i })).toBeInTheDocument()
    })

    // Abre a subvisão Aparência
    await user.click(screen.getByRole('tab', { name: /aparência/i }))

    expect(screen.getByRole('heading', { name: /^aparência$/i })).toBeInTheDocument()
    expect(
      screen.getByText(/as alterações são aplicadas e guardadas neste aparelho/i),
    ).toBeInTheDocument()

    // Sem botões externos de Guardar / Restaurar padrão na seção Aparência
    expect(screen.queryByRole('button', { name: /^guardar$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /restaurar padrão/i })).not.toBeInTheDocument()

    // Verifica ordem exata das 6 seções
    const mainCard = screen.getByTestId('appearance-main-container')
    const sectionHeadings = within(mainCard)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent?.trim())
    expect(sectionHeadings).toEqual([
      'Idioma',
      'Tema',
      'Tamanho do texto',
      'Registo de linguagem',
      'Cor do clube',
      'Pré-visualização',
    ])

    // 1. Idioma e 4. Registo de linguagem têm badge "Em breve" e controles desabilitados
    expect(within(mainCard).getAllByText('Em breve')).toHaveLength(2)

    const languageGroup = within(mainCard).getByRole('group', { name: 'Idioma' })
    expect(languageGroup).toHaveAttribute('aria-disabled', 'true')
    for (const label of ['PT', 'EN', 'ES']) {
      const btn = within(languageGroup).getByRole('button', { name: label })
      expect(btn).toBeDisabled()
      expect(btn).toHaveAttribute('aria-disabled', 'true')
    }

    const registerGroup = within(mainCard).getByRole('group', { name: 'Registo de linguagem' })
    expect(registerGroup).toHaveAttribute('aria-disabled', 'true')
    for (const label of ['Clássica', 'Simples']) {
      const btn = within(registerGroup).getByRole('button', { name: label })
      expect(btn).toBeDisabled()
      expect(btn).toHaveAttribute('aria-disabled', 'true')
    }

    // 2. Tema aplica e persiste imediatamente
    const themeGroup = within(mainCard).getByRole('radiogroup', { name: 'Tema' })
    const lightRadio = within(themeGroup).getByRole('radio', { name: 'Light' })
    const systemRadio = within(themeGroup).getByRole('radio', { name: 'Sistema' })
    const darkRadio = within(themeGroup).getByRole('radio', { name: 'Dark' })
    expect(systemRadio).toHaveAttribute('aria-checked', 'true')

    await user.click(darkRadio)
    expect(darkRadio).toHaveAttribute('aria-checked', 'true')
    expect(lightRadio).toHaveAttribute('aria-checked', 'false')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(JSON.parse(window.localStorage.getItem(APPEARANCE_STORAGE_KEY) || '{}').themeMode).toBe(
      'dark',
    )

    // 3. Tamanho do texto aplica e persiste imediatamente em html[data-font-size]
    const textSizeGroup = within(mainCard).getByRole('radiogroup', { name: 'Tamanho do texto' })
    const compactRadio = within(textSizeGroup).getByRole('radio', {
      name: 'Tamanho do texto: Compacto',
    })
    const normalRadio = within(textSizeGroup).getByRole('radio', {
      name: 'Tamanho do texto: Normal',
    })
    const largeRadio = within(textSizeGroup).getByRole('radio', {
      name: 'Tamanho do texto: Grande',
    })
    const xlargeRadio = within(textSizeGroup).getByRole('radio', {
      name: 'Tamanho do texto: Extra grande',
    })
    expect(normalRadio).toHaveAttribute('aria-checked', 'true')

    await user.click(xlargeRadio)
    expect(xlargeRadio).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement.getAttribute('data-font-size')).toBe('xlarge')
    expect(JSON.parse(window.localStorage.getItem(APPEARANCE_STORAGE_KEY) || '{}').textSize).toBe(
      'xlarge',
    )

    await user.click(compactRadio)
    expect(document.documentElement.getAttribute('data-font-size')).toBe('compact')

    await user.click(largeRadio)
    expect(document.documentElement.getAttribute('data-font-size')).toBe('large')

    await user.click(normalRadio)
    expect(document.documentElement.hasAttribute('data-font-size')).toBe(false)

    // 5. Cor do clube: HEX inválido exibe FieldError mantendo última cor válida aplicada
    const primaryHex = within(mainCard).getByLabelText(/cor primária hex/i)
    await user.clear(primaryHex)
    await user.type(primaryHex, '#ZZZZZZ')

    const hexAlert = await within(mainCard).findByRole('alert')
    expect(hexAlert).toHaveTextContent(/cor hexadecimal válida/i)
    expect(primaryHex).toHaveAttribute('aria-invalid', 'true')
    expect(document.documentElement.style.getPropertyValue('--club-primary')).toBe('#0F2D52')
    expect(
      JSON.parse(window.localStorage.getItem(APPEARANCE_STORAGE_KEY) || '{}').clubPrimary,
    ).toBe('#0F2D52')

    // Corrige via color picker / HEX válido e aplica imediatamente
    const primaryPicker = within(mainCard).getByLabelText(/selecionar cor primária/i)
    const secondaryHex = within(mainCard).getByLabelText(/cor secundária hex/i)
    fireEvent.change(primaryPicker, { target: { value: '#123456' } })
    await user.clear(secondaryHex)
    await user.type(secondaryHex, '#f59e0b')

    expect(primaryHex).toHaveValue('#123456')
    expect(within(mainCard).queryByRole('alert')).not.toBeInTheDocument()
    expect(document.documentElement.style.getPropertyValue('--club-primary')).toBe('#123456')
    expect(document.documentElement.style.getPropertyValue('--club-secondary')).toBe('#F59E0B')

    expect(JSON.parse(window.localStorage.getItem(APPEARANCE_STORAGE_KEY) || '{}')).toEqual({
      themeMode: 'dark',
      textSize: 'normal',
      clubPrimary: '#123456',
      clubSecondary: '#F59E0B',
    })

    // 6. Pré-visualização reflete imediatamente as cores escolhidas
    const preview = within(mainCard)
      .getByText('Ação principal')
      .closest('[data-slot="appearance-preview"]')
    expect(preview).toBeInTheDocument()
    expect(within(mainCard).getByText('Ação principal')).toHaveStyle({
      backgroundColor: '#123456',
    })
    expect(within(mainCard).getByText('Destaque')).toHaveStyle({
      backgroundColor: '#F59E0B',
    })

    // Botão "Guardar" continua intacto em Meu Perfil
    await user.click(screen.getByRole('tab', { name: /meu perfil/i }))
    expect(screen.getByRole('button', { name: /^guardar$/i })).toBeInTheDocument()
  })

  it('renders Telefone with +351 PT flag, empty input and Salvar contacto telefónico for jogador', async () => {
    renderWithAuth(<Perfil />, { route: '/perfil' })

    const prefixSelect = await screen.findByRole('combobox', { name: /prefixo do país/i })
    expect(prefixSelect).toHaveTextContent('+351')
    expect(prefixSelect.querySelector('[data-flag="pt"]')).toBeInTheDocument()

    const phoneInput = screen.getByLabelText(/^telefone$/i)
    expect(phoneInput).toHaveValue('')
    expect(phoneInput).toHaveAttribute('placeholder', '912 345 678')

    expect(
      screen.getByRole('button', { name: /salvar contacto telefónico/i }),
    ).toBeInTheDocument()
  })

  it('renders Telefone with +351 PT flag and Salvar contacto telefónico for staff (Head Coach)', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({ user: mockStaff })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    const prefixSelect = await screen.findByRole('combobox', { name: /prefixo do país/i })
    expect(prefixSelect).toHaveTextContent('+351')
    expect(prefixSelect.querySelector('[data-flag="pt"]')).toBeInTheDocument()

    const phoneInput = screen.getByLabelText(/^telefone$/i)
    expect(phoneInput).toHaveValue('')
    expect(
      screen.getByRole('button', { name: /salvar contacto telefónico/i }),
    ).toBeInTheDocument()
  })

  it('changes prefix to Brasil (+55), saves phone via PUT /me/phone and shows success Alert', async () => {
    const user = userEvent.setup()
    let capturedPhone: string | null | undefined

    server.use(
      http.put('/me/phone', async ({ request }) => {
        const body = (await request.json()) as { phone: string | null }
        capturedPhone = body.phone
        return HttpResponse.json({
          user: {
            ...mockUser,
            phone: body.phone,
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    const prefixSelect = await screen.findByRole('combobox', { name: /prefixo do país/i })
    await user.click(prefixSelect)
    await user.click(screen.getByRole('option', { name: /brasil \(\+55\)/i }))

    expect(prefixSelect).toHaveTextContent('+55')
    expect(prefixSelect.querySelector('[data-flag="br"]')).toBeInTheDocument()

    const phoneInput = screen.getByLabelText(/^telefone$/i)
    expect(phoneInput).toHaveAttribute('placeholder', '11 98765-4321')
    await user.type(phoneInput, '11 98765-4321')

    await user.click(screen.getByRole('button', { name: /salvar contacto telefónico/i }))

    await waitFor(() => {
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('data-slot', 'alert')
      expect(status).toHaveAttribute('data-variant', 'success')
      expect(status).toHaveTextContent(/contacto telefónico salvo com sucesso\./i)
    })

    expect(capturedPhone).toBe('+55 11 98765-4321')
    expect(phoneInput).toHaveValue('11 98765-4321')
  })

  it('preloads matching country flag and national number when user already has stored phone', async () => {
    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            ...mockUser,
            phone: '+55 11 98765-4321',
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    const prefixSelect = await screen.findByRole('combobox', { name: /prefixo do país/i })
    expect(prefixSelect).toHaveTextContent('+55')
    expect(prefixSelect.querySelector('[data-flag="br"]')).toBeInTheDocument()
    expect(screen.getByLabelText(/^telefone$/i)).toHaveValue('11 98765-4321')
  })

  it('shows validation error Alert without calling API when saving empty without stored phone', async () => {
    const user = userEvent.setup()
    let apiCalled = false

    server.use(
      http.put('/me/phone', () => {
        apiCalled = true
        return HttpResponse.json({ user: mockUser })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    await screen.findByLabelText(/^telefone$/i)
    await user.click(screen.getByRole('button', { name: /salvar contacto telefónico/i }))

    const errorAlert = await screen.findByRole('alert')
    expect(errorAlert).toHaveAttribute('data-slot', 'alert')
    expect(errorAlert).toHaveAttribute('data-variant', 'error')
    expect(errorAlert).toHaveTextContent(/informe um número de telefone válido antes de salvar\./i)
    expect(screen.getByLabelText(/^telefone$/i)).toHaveAttribute('aria-invalid', 'true')
    expect(apiCalled).toBe(false)
  })

  it('sends null and announces removal when clearing an existing saved phone', async () => {
    const user = userEvent.setup()
    let capturedPhone: string | null | undefined

    server.use(
      http.get('/auth/session', () => {
        return HttpResponse.json({
          user: {
            ...mockUser,
            phone: '+351 912 345 678',
          },
        })
      }),
      http.put('/me/phone', async ({ request }) => {
        const body = (await request.json()) as { phone: string | null }
        capturedPhone = body.phone
        return HttpResponse.json({
          user: {
            ...mockUser,
            phone: null,
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    const phoneInput = await screen.findByLabelText(/^telefone$/i)
    expect(phoneInput).toHaveValue('912 345 678')

    await user.clear(phoneInput)
    await user.click(screen.getByRole('button', { name: /salvar contacto telefónico/i }))

    await waitFor(() => {
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('data-slot', 'alert')
      expect(status).toHaveAttribute('data-variant', 'success')
      expect(status).toHaveTextContent(/contacto telefónico removido\./i)
    })

    expect(capturedPhone).toBeNull()
    expect(phoneInput).toHaveValue('')
  })

  it('shows validation error Alert without calling API when phone format is invalid', async () => {
    const user = userEvent.setup()
    let apiCalled = false

    server.use(
      http.put('/me/phone', () => {
        apiCalled = true
        return HttpResponse.json({ user: mockUser })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    const phoneInput = await screen.findByLabelText(/^telefone$/i)
    await user.type(phoneInput, '123')
    await user.click(screen.getByRole('button', { name: /salvar contacto telefónico/i }))

    const errorAlert = await screen.findByRole('alert')
    expect(errorAlert).toHaveAttribute('data-slot', 'alert')
    expect(errorAlert).toHaveAttribute('data-variant', 'error')
    expect(errorAlert).toHaveTextContent(/informe um número de telefone válido\./i)
    expect(phoneInput).toHaveAttribute('aria-invalid', 'true')
    expect(apiCalled).toBe(false)
  })

  it('auto-switches country prefix when pasting an international number', async () => {
    const user = userEvent.setup()
    renderWithAuth(<Perfil />, { route: '/perfil' })

    const prefixSelect = await screen.findByRole('combobox', { name: /prefixo do país/i })
    const phoneInput = screen.getByLabelText(/^telefone$/i)

    await user.click(phoneInput)
    await user.paste('+34 612 345 678')

    expect(prefixSelect).toHaveTextContent('+34')
    expect(prefixSelect.querySelector('[data-flag="es"]')).toBeInTheDocument()
    expect(phoneInput).toHaveValue('612 345 678')
  })

  it('searches country by name without accents (japao -> Japão +81) and saves via PUT /me/phone', async () => {
    const user = userEvent.setup()
    let capturedPhone: string | null | undefined

    server.use(
      http.put('/me/phone', async ({ request }) => {
        const body = (await request.json()) as { phone: string | null }
        capturedPhone = body.phone
        return HttpResponse.json({
          user: {
            ...mockUser,
            phone: body.phone,
          },
        })
      }),
    )

    renderWithAuth(<Perfil />, { route: '/perfil' })

    const prefixSelect = await screen.findByRole('combobox', { name: /prefixo do país/i })
    await user.click(prefixSelect)

    const searchInput = screen.getByRole('searchbox', { name: /buscar país ou prefixo/i })
    await user.type(searchInput, 'japao')
    await user.click(screen.getByRole('option', { name: /japão \(\+81\)/i }))

    expect(prefixSelect).toHaveTextContent('+81')
    expect(prefixSelect.querySelector('[data-flag="jp"]')).toBeInTheDocument()

    const phoneInput = screen.getByLabelText(/^telefone$/i)
    await user.type(phoneInput, '90 1234 5678')
    await user.click(screen.getByRole('button', { name: /salvar contacto telefónico/i }))

    await waitFor(() => {
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('data-slot', 'alert')
      expect(status).toHaveAttribute('data-variant', 'success')
      expect(status).toHaveTextContent(/contacto telefónico salvo com sucesso\./i)
    })

    expect(capturedPhone).toBe('+81 90 1234 5678')
    expect(phoneInput).toHaveValue('90 1234 5678')
  })

  it('shows InvoiceXpress tooltips with arrow on positions, closed PhoneCountrySelect, Tamanho do texto and disabled Idioma', async () => {
    const user = userEvent.setup()
    renderWithAuth(<Perfil />, { route: '/perfil' })

    // Posições em campo
    const wrButton = await screen.findByRole('button', { name: 'WR' })
    await user.hover(wrButton)
    let tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('WR — Wide Receiver')
    expect(tooltip.querySelector('[data-slot="tooltip-arrow"]')).toBeInTheDocument()
    await user.unhover(wrButton)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    // PhoneCountrySelect fechado mostra país selecionado e oculta ao abrir
    const prefixSelect = screen.getByRole('combobox', { name: /prefixo do país/i })
    await user.hover(prefixSelect)
    tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Portugal (+351)')
    expect(tooltip.querySelector('[data-slot="tooltip-arrow"]')).toBeInTheDocument()

    await user.click(prefixSelect)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    // Aparência: Tamanho do texto (sem atributo title) + Idioma desabilitado
    await user.click(screen.getByRole('tab', { name: /aparência/i }))

    const largeRadio = screen.getByRole('radio', { name: 'Tamanho do texto: Grande' })
    expect(largeRadio).not.toHaveAttribute('title')
    await user.hover(largeRadio)
    tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Tamanho do texto: Grande')
    expect(tooltip.querySelector('[data-slot="tooltip-arrow"]')).toBeInTheDocument()
    await user.unhover(largeRadio)

    const ptButton = screen.getByRole('button', { name: 'PT' })
    const ptWrapper = ptButton.closest('.ui-tooltip-trigger')
    expect(ptWrapper).toBeInTheDocument()
    await user.hover(ptWrapper!)
    tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Idioma: Português (Em breve)')
    expect(tooltip.querySelector('[data-slot="tooltip-arrow"]')).toBeInTheDocument()
    await user.unhover(ptWrapper!)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
