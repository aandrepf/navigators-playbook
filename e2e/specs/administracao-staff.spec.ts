import type { Locator, Page } from '@playwright/test'
import { apiAs, createAccount, type Account } from '../support/accounts'
import { expect, openAs, test } from '../support/fixtures'
import { tabUntilFocused } from '../support/keyboard'
import { navLink } from '../support/shell'
import {
  withExclusiveSubroleLock,
  withHeadCoachRead,
  withHeadCoachTransferLock,
} from '../support/staff-lock'

let tagCounter = 0

function uniqueTag(): string {
  tagCounter += 1
  return `S${Date.now().toString(36)}${tagCounter}${Math.random().toString(36).slice(2, 6)}`
}

function formatLisbonDateTime(isoDate: string): string {
  const parsed = new Date(isoDate)
  const parts = new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Europe/Lisbon',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(parsed)

  const day = parts.find((part) => part.type === 'day')!.value
  const month = parts.find((part) => part.type === 'month')!.value
  const year = parts.find((part) => part.type === 'year')!.value
  const rawHour = parts.find((part) => part.type === 'hour')!.value
  const hour = rawHour === '24' ? '00' : rawHour
  const minute = parts.find((part) => part.type === 'minute')!.value
  return `${day}/${month}/${year} às ${hour}:${minute}`
}

function rgbLuminance(color: string): number {
  const match = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/.exec(color)
  if (!match) {
    throw new Error(`Cor RGB inesperada: ${color}`)
  }
  const r = Number(match[1])
  const g = Number(match[2])
  const b = Number(match[3])
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

async function expectDarkSurface(locator: Locator, label: string): Promise<void> {
  await expect(locator, `${label} deve estar visível`).toBeVisible()
  const bg = await locator.evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(bg, `${label} não pode ter fundo branco no Dark Mode`).not.toBe('rgb(255, 255, 255)')
  expect(
    rgbLuminance(bg),
    `${label} deve ter fundo escuro no Dark Mode (recebido: ${bg})`,
  ).toBeLessThan(120)
}

async function expectDarkBadge(locator: Locator, label: string): Promise<void> {
  await expectDarkSurface(locator, label)
  const fg = await locator.evaluate((el) => getComputedStyle(el).color)
  expect(
    rgbLuminance(fg),
    `${label} deve ter texto claro legível no Dark Mode (recebido: ${fg})`,
  ).toBeGreaterThan(140)
}

async function expectTouchTarget(locator: Locator, label: string): Promise<void> {
  await expect(locator, `${label} deve estar visível`).toBeVisible()
  const box = await locator.boundingBox()
  expect(box, `${label} deve possuir boundingBox`).not.toBeNull()
  expect(box!.width, `${label} largura >= 44px`).toBeGreaterThanOrEqual(44)
  expect(box!.height, `${label} altura >= 44px`).toBeGreaterThanOrEqual(44)
}

async function expectNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(
    overflow.scrollWidth,
    `${contextLabel}: scrollWidth (${overflow.scrollWidth}) deve ser <= clientWidth (${overflow.clientWidth})`,
  ).toBeLessThanOrEqual(overflow.clientWidth)
}

function pendingSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Cadastros de Staff Pendentes' })
}

function activeSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Membros do Staff Ativos' })
}

function pendingCardByName(page: Page, name: string): Locator {
  return pendingSection(page).locator('article.staff-pending-card').filter({ hasText: name })
}

function memberCardByName(page: Page, name: string): Locator {
  return activeSection(page).locator('article.staff-member-card').filter({ hasText: name })
}

async function selectExclusiveSubrole(
  page: Page,
  card: Locator,
  optionLabel: string,
): Promise<void> {
  const combobox = card.getByRole('combobox', { name: 'Subpapel exclusivo' })
  await combobox.click()
  await expect(combobox).toHaveAttribute('aria-expanded', 'true')
  const listbox = page.getByRole('listbox')
  await expect(listbox).toBeVisible()
  await listbox.getByRole('option', { name: optionLabel, exact: true }).click()
  await expect(listbox).toHaveCount(0)
}

async function getRosterPlayerId(actor: Account, userId: string): Promise<string> {
  const api = await apiAs(actor)
  try {
    const resp = await api.get('/roster')
    expect(resp.status()).toBe(200)
    const { players } = (await resp.json()) as {
      players: Array<{ id: string; userId: string }>
    }
    const found = players.find((item) => item.userId === userId)
    expect(found, `jogador ${userId} deve existir em /roster`).toBeDefined()
    return found!.id
  } finally {
    await api.dispose()
  }
}

async function cleanupActiveStaff(admin: Account, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return
  const adminApi = await apiAs(admin)
  try {
    for (const userId of userIds) {
      await adminApi.put(`/staff/${userId}/subroles`, { data: { subRoles: [] } }).catch(() => {})
      await adminApi.post(`/staff/${userId}/revoke`).catch(() => {})
    }
  } finally {
    await adminApi.dispose()
  }
}

test.describe('Navegação e rotas diretas em /staff', () => {
  test('Staff aparece acima de Elenco no grupo TIME apenas para staff aprovado e admin, e /staff recarrega sem JSON bruto', async ({
    page,
    headCoach,
    admin,
  }) => {
    const expectedLabels = ['Home', 'Evento', 'Playbook', 'Jogo', 'Staff', 'Elenco', 'Perfil']

    for (const [roleLabel, account] of [
      ['Head Coach', headCoach],
      ['Admin', admin],
    ] as const) {
      await page.context().clearCookies()
      await openAs(page, account, '/staff')
      await expect(page.getByRole('heading', { level: 1, name: 'Staff', exact: true })).toBeVisible()

      const viewport = page.viewportSize()
      if (viewport && viewport.width >= 1024) {
        const desktopSidebar = page.getByRole('navigation', { name: 'Navegação principal desktop' })
        await expect(desktopSidebar.getByText('TIME', { exact: true })).toBeVisible()
        const labels = await desktopSidebar
          .getByRole('link')
          .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))
        expect(labels, `ordem desktop (${roleLabel})`).toEqual(expectedLabels)

        const staffBox = await navLink(page, 'Staff').boundingBox()
        const elencoBox = await navLink(page, 'Elenco').boundingBox()
        expect(staffBox!.y).toBeLessThan(elencoBox!.y)
      } else {
        const mobileFooter = page.getByRole('navigation', { name: 'Navegação principal mobile' })
        const labels = await mobileFooter
          .getByRole('link')
          .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))
        expect(labels, `ordem mobile (${roleLabel})`).toEqual(expectedLabels)

        const staffBox = await navLink(page, 'Staff').boundingBox()
        const elencoBox = await navLink(page, 'Elenco').boundingBox()
        expect(staffBox!.x).toBeLessThan(elencoBox!.x)
      }

      // Reload direto em /staff deve carregar a SPA HTML e nunca JSON bruto da API
      const reloadResponse = await page.reload()
      expect(reloadResponse).not.toBeNull()
      expect(reloadResponse!.status()).toBe(200)
      expect(reloadResponse!.headers()['content-type']).toMatch(/text\/html/i)
      await expect(page.getByRole('heading', { level: 1, name: 'Staff', exact: true })).toBeVisible()
      const bodyText = await page.locator('body').innerText()
      expect(bodyText.trim().startsWith('{')).toBe(false)
    }
  })

  test('jogador, staff pendente e staff recusado não veem Staff/Elenco e recebem bloqueio direto em /staff', async ({
    page,
    jogador,
    staffPendente,
    admin,
  }) => {
    const tag = uniqueTag()
    const rejectedStaff = await createAccount({ role: 'staff', name: `Recusado Rota ${tag}` })
    const adminApi = await apiAs(admin)
    try {
      expect((await adminApi.post(`/staff/${rejectedStaff.user.id}/reject`)).status()).toBe(200)
    } finally {
      await adminApi.dispose()
    }

    const expectedPlayerLabels = ['Home', 'Evento', 'Playbook', 'Jogo', 'Perfil']

    for (const [label, account, expectedHeading] of [
      ['jogador', jogador, 'Acesso restrito'],
      ['staff pendente', staffPendente, 'Acesso bloqueado'],
      ['staff recusado', rejectedStaff, 'Acesso bloqueado'],
    ] as const) {
      await page.context().clearCookies()
      await openAs(page, account, '/staff')
      await expect(
        page.getByRole('heading', { name: expectedHeading }),
        `heading em /staff para ${label}`,
      ).toBeVisible()
      await expect(page.getByRole('heading', { level: 1, name: 'Staff', exact: true })).toHaveCount(
        0,
      )
      await expect(navLink(page, 'Staff')).toHaveCount(0)
      await expect(navLink(page, 'Elenco')).toHaveCount(0)

      const viewport = page.viewportSize()
      const navSelector =
        viewport && viewport.width >= 1024
          ? 'Navegação principal desktop'
          : 'Navegação principal mobile'
      const labels = await page
        .getByRole('navigation', { name: navSelector })
        .getByRole('link')
        .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))
      expect(labels, `5 destinos para ${label}`).toEqual(expectedPlayerLabels)
    }
  })
})

test.describe('Fluxos de aprovação e recusa de staff', () => {
  test('aprovação ponta a ponta: Home alerta pendentes dinâmicos, HC aprova em /staff e candidato ganha acesso na mesma sessão', async ({
    page,
    headCoach,
    admin,
  }) => {
    await withHeadCoachRead(async () => {
      const tag = uniqueTag()
      const candidateName = `Candidato Aprovado ${tag}`
      const candidate = await createAccount({ role: 'staff', name: candidateName })
      const playerName = `Jogador Pós Aprovação ${tag}`
      const targetPlayer = await createAccount({
        role: 'jogador',
        name: playerName,
        positions: ['WR'],
      })

      const playerId = await getRosterPlayerId(headCoach, targetPlayer.user.id)
      const candidateApi = await apiAs(candidate)
      let approved = false

      try {
        // Antes da aprovação: 403 em /roster, PATCH /roster/:id/status, /staff e /staff/pending
        expect((await candidateApi.get('/roster')).status()).toBe(403)
        expect(
          (
            await candidateApi.patch(`/roster/${playerId}/status`, {
              data: { rosterStatus: 'reformado' },
            })
          ).status(),
        ).toBe(403)
        expect((await candidateApi.get('/staff')).status()).toBe(403)
        expect((await candidateApi.get('/staff/pending')).status()).toBe(403)

        // Head Coach vê alerta dinâmico na Home com a contagem real de pendentes
        const pendingResponsePromise = page.waitForResponse(
          (res) => res.url().endsWith('/staff/pending') && res.request().method() === 'GET',
        )
        await openAs(page, headCoach, '/')
        const pendingResponse = await pendingResponsePromise
        expect(pendingResponse.status()).toBe(200)
        const { staff: pendingList } = (await pendingResponse.json()) as {
          staff: Array<{ id: string }>
        }
        expect(pendingList.some((item) => item.id === candidate.user.id)).toBe(true)

        const expectedAlertTitle =
          pendingList.length === 1
            ? '1 cadastro de staff pendente de aprovação'
            : `${pendingList.length} cadastros de staff pendentes de aprovação`
        const homeAlert = page.locator('.home-pending-staff-alert')
        await expect(homeAlert).toBeVisible()
        await expect(homeAlert).toContainText(expectedAlertTitle)

        await homeAlert.getByRole('button', { name: 'Revisar em Staff', exact: true }).click()
        await expect(page).toHaveURL(/\/staff$/)
        await expect(page.getByRole('heading', { level: 1, name: 'Staff', exact: true })).toBeVisible()

        const card = pendingCardByName(page, candidateName)
        await expect(card).toBeVisible()
        await card.getByRole('button', { name: `Aprovar ${candidateName}`, exact: true }).click()
        approved = true

        await expect(page.getByRole('status')).toContainText(
          `${candidateName} foi aprovado como staff ativo.`,
        )
        await expect(pendingCardByName(page, candidateName)).toHaveCount(0)
        await expect(memberCardByName(page, candidateName)).toBeVisible()

        // Na mesma sessão (sem novo login), o candidato passa a ter acesso ativo
        const sessionResp = await candidateApi.get('/auth/session')
        expect(sessionResp.status()).toBe(200)
        expect(((await sessionResp.json()) as { user: unknown }).user).toMatchObject({
          id: candidate.user.id,
          role: 'staff',
          approvalState: 'ativo',
        })
        expect((await candidateApi.get('/roster')).status()).toBe(200)
        expect(
          (
            await candidateApi.patch(`/roster/${playerId}/status`, {
              data: { rosterStatus: 'lesionado', note: `Liberado após aprovação ${tag}` },
            })
          ).status(),
        ).toBe(200)

        // Browser com os mesmos cookies do candidato agora vê Staff/Elenco e o jogador atualizado
        await page.context().clearCookies()
        await openAs(page, candidate, '/elenco')
        await expect(navLink(page, 'Staff')).toBeVisible()
        await expect(navLink(page, 'Elenco')).toBeVisible()
        await expect(page.getByRole('heading', { level: 1, name: 'Elenco', exact: true })).toBeVisible()
        await expect(page.locator('article.roster-row').filter({ hasText: playerName })).toContainText(
          'Lesionado',
        )
      } finally {
        await candidateApi.dispose()
        if (approved) {
          await cleanupActiveStaff(admin, [candidate.user.id])
        }
      }
    })
  })

  test('recusa ponta a ponta (Opção A): Dialog de confirmação, bloqueio nas rotas e persistência após reload', async ({
    page,
    headCoach,
  }) => {
    await withHeadCoachRead(async () => {
      const tag = uniqueTag()
      const candidateName = `Candidato Recusado ${tag}`
      const candidate = await createAccount({ role: 'staff', name: candidateName })

      await openAs(page, headCoach, '/staff')
      const card = pendingCardByName(page, candidateName)
      await expect(card).toBeVisible()

      // Cancelar mantém o candidato pendente
      await card.getByRole('button', { name: `Recusar ${candidateName}`, exact: true }).click()
      const cancelDialog = page.getByRole('dialog')
      await expect(cancelDialog).toBeVisible()
      await expect(cancelDialog).toContainText('Recusar cadastro de staff')
      await cancelDialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
      await expect(cancelDialog).toHaveCount(0)
      await expect(pendingCardByName(page, candidateName)).toBeVisible()

      // Confirmar recusa remove de pendentes sem mover para ativos
      await card.getByRole('button', { name: `Recusar ${candidateName}`, exact: true }).click()
      const confirmDialog = page.getByRole('dialog')
      await expect(confirmDialog).toBeVisible()
      await confirmDialog.getByRole('button', { name: 'Confirmar recusa', exact: true }).click()
      await expect(confirmDialog).toHaveCount(0)

      await expect(page.getByRole('status')).toContainText(`Solicitação de ${candidateName} recusada.`)
      await expect(pendingCardByName(page, candidateName)).toHaveCount(0)
      await expect(memberCardByName(page, candidateName)).toHaveCount(0)

      // API do candidato recusado: 403 e sessão sem auto-conversão para jogador
      const candidateApi = await apiAs(candidate)
      try {
        expect((await candidateApi.get('/roster')).status()).toBe(403)
        expect((await candidateApi.get('/staff')).status()).toBe(403)
        expect((await candidateApi.get('/staff/pending')).status()).toBe(403)
        const sessionRes = await candidateApi.get('/auth/session')
        expect(sessionRes.status()).toBe(200)
        expect(((await sessionRes.json()) as { user: unknown }).user).toMatchObject({
          id: candidate.user.id,
          role: 'staff',
          approvalState: 'recusado',
          subRoles: [],
        })
      } finally {
        await candidateApi.dispose()
      }

      // UI do candidato recusado (Opção A)
      await page.context().clearCookies()
      await openAs(page, candidate, '/')
      await expect(
        page.getByRole('heading', { name: 'Solicitação de staff recusada', exact: true }),
      ).toBeVisible()
      await expect(page.getByRole('button', { name: 'Falar com o staff', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible()
      await expect(navLink(page, 'Staff')).toHaveCount(0)
      await expect(navLink(page, 'Elenco')).toHaveCount(0)

      await page.reload()
      await expect(
        page.getByRole('heading', { name: 'Solicitação de staff recusada', exact: true }),
      ).toBeVisible()

      for (const path of ['/staff', '/elenco', '/playbook', '/evento', '/jogo']) {
        await page.goto(path)
        await expect(
          page.getByRole('heading', { name: 'Acesso bloqueado', exact: true }),
          `bloqueio de recusado em ${path}`,
        ).toBeVisible()
      }
    })
  })
})

test.describe.serial('Subpapéis exclusivos, Transferência de Head Coach e Revogação', () => {
  test('subpapéis exclusivos (409 com Alert) e acúmulo de Coordenador de Special Teams por múltiplos membros', async ({
    page,
    headCoach,
    admin,
  }) => {
    test.setTimeout(90_000)

    await withHeadCoachRead(() =>
      withExclusiveSubroleLock(async () => {
        const tag = uniqueTag()
        const staffAName = `Ana Subpapel ${tag}`
        const staffBName = `Bruno Subpapel ${tag}`
        const staffA = await createAccount({ role: 'staff', name: staffAName })
        const staffB = await createAccount({ role: 'staff', name: staffBName })
        const adminApi = await apiAs(admin)

        try {
          expect((await adminApi.post(`/staff/${staffA.user.id}/approve`)).status()).toBe(200)
          expect((await adminApi.post(`/staff/${staffB.user.id}/approve`)).status()).toBe(200)

          await openAs(page, headCoach, '/staff')

          // Card do Head Coach exibe select desabilitado "Head Coach (fixo)"
          const hcCard = memberCardByName(page, 'Head Coach E2E')
          const hcSelect = hcCard.getByRole('combobox', { name: 'Subpapel exclusivo' })
          await expect(hcSelect).toBeDisabled()
          await expect(hcSelect).toContainText('Head Coach (fixo)')

          const cardA = memberCardByName(page, staffAName)
          const cardB = memberCardByName(page, staffBName)

          // 1. Atribuir Coordenador Ofensivo + Special Teams ao Staff A
          await selectExclusiveSubrole(page, cardA, 'Coordenador Ofensivo')
          await expect(page.getByRole('status')).toContainText(
            `Subpapéis de ${staffAName} atualizados.`,
          )
          await expect(cardA.locator('.staff-role-badge', { hasText: 'Coordenador Ofensivo' })).toBeVisible()

          const switchA = cardA.getByRole('switch')
          await switchA.click()
          await expect(switchA).toHaveAttribute('aria-checked', 'true')
          await expect(page.getByRole('status')).toContainText(
            `${staffAName} agora acumula Coordenador de Special Teams.`,
          )
          await expect(cardA.locator('.staff-role-badge', { hasText: 'Coordenador Ofensivo' })).toBeVisible()
          await expect(cardA.locator('.staff-role-badge', { hasText: 'Special Teams' })).toBeVisible()

          // 2. Tentar atribuir Coordenador Ofensivo ao Staff B enquanto ocupado -> 409 + Alert role="alert"
          const conflictPromise = page.waitForResponse(
            (res) =>
              res.url().endsWith(`/staff/${staffB.user.id}/subroles`) &&
              res.request().method() === 'PUT',
          )
          await selectExclusiveSubrole(page, cardB, 'Coordenador Ofensivo')
          const conflictRes = await conflictPromise
          expect(conflictRes.status()).toBe(409)

          const errorAlert = page.getByRole('alert')
          await expect(errorAlert).toBeVisible()
          await expect(errorAlert).toContainText(/já existe um coordenador ofensivo/i)
          const selectB = cardB.getByRole('combobox', { name: 'Subpapel exclusivo' })
          await expect(selectB).toHaveAttribute('aria-invalid', 'true')

          // 3. Atribuir Coordenador Defensivo + Special Teams ao Staff B (acúmulo simultâneo de ST)
          await selectExclusiveSubrole(page, cardB, 'Coordenador Defensivo')
          await expect(page.getByRole('status')).toContainText(
            `Subpapéis de ${staffBName} atualizados.`,
          )
          const switchB = cardB.getByRole('switch')
          await switchB.click()
          await expect(switchB).toHaveAttribute('aria-checked', 'true')
          await expect(cardB.locator('.staff-role-badge', { hasText: 'Coordenador Defensivo' })).toBeVisible()
          await expect(cardB.locator('.staff-role-badge', { hasText: 'Special Teams' })).toBeVisible()
          await expect(cardA.locator('.staff-role-badge', { hasText: 'Special Teams' })).toBeVisible()

          // 4. Remover Coordenador Ofensivo de A (preservando ST) e atribuir a B
          await selectExclusiveSubrole(page, cardA, 'Nenhum')
          await expect(page.getByRole('status')).toContainText(
            `Subpapéis de ${staffAName} atualizados.`,
          )
          await expect(cardA.locator('.staff-role-badge', { hasText: 'Coordenador Ofensivo' })).toHaveCount(0)
          await expect(cardA.locator('.staff-role-badge', { hasText: 'Special Teams' })).toBeVisible()

          await selectExclusiveSubrole(page, cardB, 'Coordenador Ofensivo')
          await expect(page.getByRole('status')).toContainText(
            `Subpapéis de ${staffBName} atualizados.`,
          )
          await expect(cardB.locator('.staff-role-badge', { hasText: 'Coordenador Ofensivo' })).toBeVisible()
          await expect(cardB.locator('.staff-role-badge', { hasText: 'Special Teams' })).toBeVisible()
        } finally {
          await adminApi.dispose()
          await cleanupActiveStaff(admin, [staffA.user.id, staffB.user.id])
        }
      }),
    )
  })

  test('transferência de Head Coach ponta a ponta: novo HC assume fila/edição e antigo HC passa a somente leitura', async ({
    browser,
    page,
    headCoach,
    admin,
  }) => {
    test.setTimeout(90_000)

    await withHeadCoachTransferLock(() =>
      withExclusiveSubroleLock(async () => {
        const tag = uniqueTag()
        const nextHcName = `Novo HC ${tag}`
        const nextHc = await createAccount({ role: 'staff', name: nextHcName })
        const adminApi = await apiAs(admin)
        const contextOptions = page.viewportSize()
          ? { viewport: page.viewportSize()! }
          : undefined
        const nextHcContext = await browser.newContext(contextOptions)

        try {
          expect((await adminApi.post(`/staff/${nextHc.user.id}/approve`)).status()).toBe(200)

          await openAs(page, headCoach, '/staff')
          const currentHcCard = memberCardByName(page, 'Head Coach E2E')
          await expect(
            currentHcCard.getByText('Único Head Coach — transfira o cargo antes de revogar'),
          ).toBeVisible()
          await expect(
            currentHcCard.getByRole('button', { name: 'Revogar staff', exact: true }),
          ).toHaveCount(0)

          const nextHcCard = memberCardByName(page, nextHcName)
          await nextHcCard.getByRole('button', { name: 'Transferir Head Coach', exact: true }).click()

          const dialog = page.getByRole('dialog')
          await expect(dialog).toBeVisible()
          await expect(dialog).toContainText('Transferir cargo de Head Coach')
          await dialog.getByRole('button', { name: 'Confirmar transferência', exact: true }).click()
          await expect(dialog).toHaveCount(0)

          await expect(page.getByRole('status')).toContainText(
            `Cargo de Head Coach transferido para ${nextHcName}.`,
          )

          // Antigo HC passa imediatamente para modo somente leitura
          await expect(page.getByText(/modo somente leitura/i)).toBeVisible()
          await expect(pendingSection(page)).toHaveCount(0)
          await expect(page.getByRole('button', { name: 'Transferir Head Coach' })).toHaveCount(0)
          await expect(page.getByRole('button', { name: 'Revogar staff' })).toHaveCount(0)

          // Novo HC assume fila de pendentes, controles de edição e pode atribuir subpapel ao antigo HC
          const nextHcPage = await nextHcContext.newPage()
          await openAs(nextHcPage, nextHc, '/staff')
          await expect(pendingSection(nextHcPage)).toBeVisible()
          const oldHcCardInNewSession = memberCardByName(nextHcPage, 'Head Coach E2E')
          await expect(
            oldHcCardInNewSession.getByRole('button', { name: 'Revogar staff', exact: true }),
          ).toBeVisible()

          await selectExclusiveSubrole(nextHcPage, oldHcCardInNewSession, 'Coordenador Defensivo')
          await expect(nextHcPage.getByRole('status')).toContainText(
            'Subpapéis de Head Coach E2E atualizados.',
          )
        } finally {
          await nextHcContext.close().catch(() => {})
          // Restaura headCoach compartilhado com Admin
          const listRes = await adminApi.get('/staff')
          if (listRes.status() === 200) {
            const { staff } = (await listRes.json()) as {
              staff: Array<{ id: string; subRoles: string[] }>
            }
            const sharedHc = staff.find((item) => item.id === headCoach.user.id)
            if (!sharedHc?.subRoles.includes('head_coach')) {
              const restoreRes = await adminApi.post(
                `/staff/${headCoach.user.id}/transfer-head-coach`,
              )
              expect(restoreRes.status()).toBe(200)
            }
            await adminApi.put(`/staff/${headCoach.user.id}/subroles`, {
              data: { subRoles: ['head_coach'] },
            })
          }
          await adminApi.dispose()
          await cleanupActiveStaff(admin, [nextHc.user.id])
        }
      }),
    )
  })

  test('revogação ponta a ponta: devolve conta a jogador disponível, mantém sessão ativa e libera subpapel exclusivo', async ({
    page,
    headCoach,
    admin,
  }) => {
    test.setTimeout(90_000)

    await withHeadCoachRead(() =>
      withExclusiveSubroleLock(async () => {
        const tag = uniqueTag()
        const staffAName = `Carlos Revogado ${tag}`
        const staffBName = `Daniel Sucessor ${tag}`
        const staffA = await createAccount({ role: 'staff', name: staffAName })
        const staffB = await createAccount({ role: 'staff', name: staffBName })
        const adminApi = await apiAs(admin)
        const staffAApi = await apiAs(staffA)

        try {
          expect((await adminApi.post(`/staff/${staffA.user.id}/approve`)).status()).toBe(200)
          expect((await adminApi.post(`/staff/${staffB.user.id}/approve`)).status()).toBe(200)
          expect(
            (
              await adminApi.put(`/staff/${staffA.user.id}/subroles`, {
                data: { subRoles: ['coordenador_ofensivo'] },
              })
            ).status(),
          ).toBe(200)

          await openAs(page, headCoach, '/staff')
          const cardA = memberCardByName(page, staffAName)
          await cardA.getByRole('button', { name: 'Revogar staff', exact: true }).click()

          // Cancelar preserva membro no staff
          const cancelDialog = page.getByRole('dialog')
          await expect(cancelDialog).toBeVisible()
          await expect(cancelDialog).toContainText('Revogar papel de staff')
          await cancelDialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
          await expect(cancelDialog).toHaveCount(0)
          await expect(memberCardByName(page, staffAName)).toBeVisible()

          // Confirmar revogação devolve a jogador
          await cardA.getByRole('button', { name: 'Revogar staff', exact: true }).click()
          const confirmDialog = page.getByRole('dialog')
          await confirmDialog.getByRole('button', { name: 'Confirmar revogação', exact: true }).click()
          await expect(confirmDialog).toHaveCount(0)

          await expect(page.getByRole('status')).toContainText(
            `Acesso de staff revogado para ${staffAName}. A conta voltou para jogador.`,
          )
          await expect(memberCardByName(page, staffAName)).toHaveCount(0)

          // Subpapel exclusivo ocupado por Staff A ficou livre para Staff B
          const cardB = memberCardByName(page, staffBName)
          await selectExclusiveSubrole(page, cardB, 'Coordenador Ofensivo')
          await expect(page.getByRole('status')).toContainText(
            `Subpapéis de ${staffBName} atualizados.`,
          )
          await expect(cardB.locator('.staff-role-badge', { hasText: 'Coordenador Ofensivo' })).toBeVisible()

          // Staff A aparece no elenco como Disponível
          await page.goto('/elenco')
          await expect(page.getByRole('heading', { level: 1, name: 'Elenco', exact: true })).toBeVisible()
          const revokedRow = page.locator('article.roster-row').filter({ hasText: staffAName })
          await expect(revokedRow).toBeVisible()
          await expect(revokedRow).toContainText('Disponível')

          // Na mesma sessão, Staff A agora é jogador ativo sem acesso a /roster ou /staff
          const sessionRes = await staffAApi.get('/auth/session')
          expect(sessionRes.status()).toBe(200)
          expect(((await sessionRes.json()) as { user: unknown }).user).toMatchObject({
            id: staffA.user.id,
            role: 'jogador',
            approvalState: 'ativo',
            subRoles: [],
            rosterStatus: 'disponivel',
          })
          expect((await staffAApi.get('/roster')).status()).toBe(403)
          expect((await staffAApi.get('/staff')).status()).toBe(403)
          expect((await staffAApi.get('/staff/pending')).status()).toBe(403)

          await page.context().clearCookies()
          await openAs(page, staffA, '/perfil')
          await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
          await expect(page.getByTestId('profile-main-container')).toContainText('Disponível')
          await expect(navLink(page, 'Staff')).toHaveCount(0)
          await expect(navLink(page, 'Elenco')).toHaveCount(0)
        } finally {
          await staffAApi.dispose()
          await adminApi.dispose()
          await cleanupActiveStaff(admin, [staffB.user.id])
        }
      }),
    )
  })
})

test.describe('Modo somente leitura e operação pelo Admin geral', () => {
  test('coordenador / staff ativo não-HC vê /staff em modo somente leitura sem chamar GET /staff/pending', async ({
    page,
    admin,
  }) => {
    const tag = uniqueTag()
    const staffName = `Coord Somente Leitura ${tag}`
    const staffAccount = await createAccount({ role: 'staff', name: staffName })
    const adminApi = await apiAs(admin)

    try {
      expect((await adminApi.post(`/staff/${staffAccount.user.id}/approve`)).status()).toBe(200)
      expect(
        (
          await adminApi.put(`/staff/${staffAccount.user.id}/subroles`, {
            data: { subRoles: ['coordenador_special_teams'] },
          })
        ).status(),
      ).toBe(200)

      let pendingEndpointCalled = false
      page.on('request', (req) => {
        if (new URL(req.url()).pathname === '/staff/pending') {
          pendingEndpointCalled = true
        }
      })

      await openAs(page, staffAccount, '/staff')
      await expect(
        page.getByRole('heading', { name: 'Membros do Staff Ativos', exact: true }),
      ).toBeVisible()
      await expect(page.getByText(/modo somente leitura/i)).toBeVisible()
      await expect(pendingSection(page)).toHaveCount(0)
      await expect(page.getByTestId('staff-pending-count')).toHaveCount(0)
      await expect(page.getByRole('combobox')).toHaveCount(0)
      await expect(page.getByRole('switch')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Transferir Head Coach' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Revogar staff' })).toHaveCount(0)
      expect(pendingEndpointCalled).toBe(false)
    } finally {
      await adminApi.dispose()
      await cleanupActiveStaff(admin, [staffAccount.user.id])
    }
  })

  test('admin geral semeado acessa /staff e /elenco, administra aprovações e subpapéis pela UI e tem própria conta protegida', async ({
    page,
    admin,
  }) => {
    const tag = uniqueTag()
    const candidateName = `Staff Via Admin ${tag}`
    const candidate = await createAccount({ role: 'staff', name: candidateName })

    try {
      await openAs(page, admin, '/staff')
      const adminCard = memberCardByName(page, 'Admin E2E')
      await expect(adminCard).toBeVisible()
      await expect(adminCard.locator('.staff-role-badge', { hasText: 'Admin' })).toBeVisible()
      await expect(adminCard.getByText('Sua conta • Administrador geral')).toBeVisible()
      await expect(adminCard.getByRole('button', { name: 'Revogar staff' })).toHaveCount(0)

      const pendingCard = pendingCardByName(page, candidateName)
      await pendingCard.getByRole('button', { name: `Aprovar ${candidateName}`, exact: true }).click()
      await expect(page.getByRole('status')).toContainText(
        `${candidateName} foi aprovado como staff ativo.`,
      )

      const activeCard = memberCardByName(page, candidateName)
      await expect(activeCard).toBeVisible()
      await activeCard.getByRole('switch').click()
      await expect(activeCard.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
      await expect(activeCard.locator('.staff-role-badge', { hasText: 'Special Teams' })).toBeVisible()

      await navLink(page, 'Elenco').click()
      await expect(page).toHaveURL(/\/elenco$/)
      await expect(page.getByRole('heading', { level: 1, name: 'Elenco', exact: true })).toBeVisible()
    } finally {
      await cleanupActiveStaff(admin, [candidate.user.id])
    }
  })
})

test.describe('Fuso Europe/Lisbon, acessibilidade por teclado, Light/Dark e responsividade', () => {
  test('datas usam Europe/Lisbon independente do fuso do navegador e sem America/Sao_Paulo na UI', async ({
    browser,
    admin,
    staffPendente,
  }) => {
    const adminApi = await apiAs(admin)
    let createdAt: string
    try {
      const res = await adminApi.get('/staff/pending')
      expect(res.status()).toBe(200)
      const { staff } = (await res.json()) as {
        staff: Array<{ id: string; createdAt: string }>
      }
      const entry = staff.find((item) => item.id === staffPendente.user.id)
      expect(entry).toBeDefined()
      createdAt = entry!.createdAt
    } finally {
      await adminApi.dispose()
    }

    const expectedTimestamp = formatLisbonDateTime(createdAt)
    const nyContext = await browser.newContext({ timezoneId: 'America/New_York' })
    const nyPage = await nyContext.newPage()

    try {
      await openAs(nyPage, admin, '/staff')
      const pendingCard = pendingCardByName(nyPage, staffPendente.email)
      await expect(pendingCard).toBeVisible()
      await expect(pendingCard).toContainText(`Solicitado em ${expectedTimestamp} (Europe/Lisbon)`)

      for (const path of ['/', '/staff', '/evento', '/jogo', '/elenco']) {
        await nyPage.goto(path)
        await expect(nyPage.getByRole('main')).toBeVisible()
        if (path === '/evento' || path === '/jogo') {
          await expect(nyPage.getByText(/\(Europe\/Lisbon\)/)).toBeVisible()
        }
        const text = await nyPage.locator('body').innerText()
        expect(text, `ausência de America/Sao_Paulo em ${path}`).not.toContain('America/Sao_Paulo')
      }
    } finally {
      await nyContext.close()
    }
  })

  test('operação completa por teclado em Select, Switch e Dialog com Escape restaurando o foco', async ({
    page,
    admin,
  }) => {
    test.setTimeout(90_000)

    await withHeadCoachRead(() =>
      withExclusiveSubroleLock(async () => {
        const tag = uniqueTag()
        const targetName = `Teclado Staff ${tag}`
        const target = await createAccount({ role: 'staff', name: targetName })
        const adminApi = await apiAs(admin)

        try {
          expect((await adminApi.post(`/staff/${target.user.id}/approve`)).status()).toBe(200)
          await openAs(page, admin, '/staff')

          const card = memberCardByName(page, targetName)
          const select = card.getByRole('combobox', { name: 'Subpapel exclusivo' })
          await tabUntilFocused(page, select, 250)

          // Select: Enter abre, Escape fecha restaurando foco no trigger
          await page.keyboard.press('Enter')
          await expect(select).toHaveAttribute('aria-expanded', 'true')
          await page.keyboard.press('Escape')
          await expect(select).toHaveAttribute('aria-expanded', 'false')
          await expect(select).toBeFocused()

          // Select: ArrowDown + ArrowDown + Enter seleciona Coordenador Defensivo
          await page.keyboard.press('Enter')
          await page.keyboard.press('ArrowDown')
          await page.keyboard.press('ArrowDown')
          await page.keyboard.press('Enter')
          await expect(page.getByRole('status')).toContainText(
            `Subpapéis de ${targetName} atualizados.`,
          )
          await expect(card.locator('.staff-role-badge', { hasText: 'Coordenador Defensivo' })).toBeVisible()

          // Volta para Nenhum por teclado (disabled={isRowBusy} durante o PUT remove o foco; re-alcança com Tab)
          await tabUntilFocused(page, select, 250)
          await page.keyboard.press('Enter')
          await page.keyboard.press('Home')
          await page.keyboard.press('Enter')
          await expect(card.locator('.staff-role-badge', { hasText: 'Coordenador Defensivo' })).toHaveCount(0)

          // Switch: Tab até o Switch e toggle com Space
          const stSwitch = card.getByRole('switch')
          await tabUntilFocused(page, stSwitch, 250)
          await page.keyboard.press('Space')
          await expect(stSwitch).toHaveAttribute('aria-checked', 'true')
          await expect(card.locator('.staff-role-badge', { hasText: 'Special Teams' })).toBeVisible()

          await tabUntilFocused(page, stSwitch, 250)
          await page.keyboard.press('Space')
          await expect(stSwitch).toHaveAttribute('aria-checked', 'false')

          // Dialog: Tab até Revogar staff, Enter abre Dialog, Escape fecha restaurando foco
          const revokeButton = card.getByRole('button', { name: 'Revogar staff', exact: true })
          await tabUntilFocused(page, revokeButton, 250)
          await page.keyboard.press('Enter')

          const dialog = page.getByRole('dialog')
          await expect(dialog).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(dialog).toHaveCount(0)
          await expect(revokeButton).toBeFocused()
        } finally {
          await adminApi.dispose()
          await cleanupActiveStaff(admin, [target.user.id])
        }
      }),
    )
  })

  test('alvos >= 44x44px, zero overflow horizontal e contraste Light/Dark Mode em Desktop e Mobile', async ({
    page,
    admin,
  }) => {
    test.setTimeout(90_000)

    await withHeadCoachRead(async () => {
      const tag = uniqueTag()
      const memberName = `Responsivo Staff ${tag}`
      const pendingName = `Responsivo Pendente ${tag}`
      const activeMember = await createAccount({ role: 'staff', name: memberName })
      await createAccount({ role: 'staff', name: pendingName })
      const adminApi = await apiAs(admin)

      try {
        expect((await adminApi.post(`/staff/${activeMember.user.id}/approve`)).status()).toBe(200)

        await openAs(page, admin, '/staff')
        const viewport = page.viewportSize()
        const isMobile = Boolean(viewport && viewport.width < 1024)
        if (isMobile) {
          await page.setViewportSize({ width: 390, height: 844 })
        }

        // Light Mode: overflow + alvos >= 44x44px
        await expectNoHorizontalOverflow(page, isMobile ? 'Mobile 390 Light' : 'Desktop 1280 Light')

        const pCard = pendingCardByName(page, pendingName)
        await expectTouchTarget(pCard.getByRole('button', { name: `Recusar ${pendingName}` }), 'Recusar')
        await expectTouchTarget(pCard.getByRole('button', { name: `Aprovar ${pendingName}` }), 'Aprovar')

        const mCard = memberCardByName(page, memberName)
        await expectTouchTarget(
          mCard.getByRole('combobox', { name: 'Subpapel exclusivo' }),
          'Subpapel select',
        )
        await expectTouchTarget(mCard.getByRole('switch'), 'Switch Special Teams')
        await expectTouchTarget(
          mCard.getByRole('button', { name: 'Transferir Head Coach', exact: true }),
          'Transferir Head Coach',
        )
        await expectTouchTarget(
          mCard.getByRole('button', { name: 'Revogar staff', exact: true }),
          'Revogar staff',
        )

        if (isMobile) {
          const bottomNav = page.getByRole('navigation', { name: 'Navegação principal mobile' })
          const navOverflow = await bottomNav.evaluate((el) => ({
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          }))
          expect(navOverflow.scrollWidth).toBeLessThanOrEqual(navOverflow.clientWidth)

          const links = bottomNav.getByRole('link')
          await expect(links).toHaveCount(7)
          const count = await links.count()
          for (let i = 0; i < count; i += 1) {
            await expectTouchTarget(links.nth(i), `BottomNav item ${i + 1}`)
          }
        }

        // Ativa Dark Mode via UI (/perfil -> Aparência -> Dark)
        await page.goto('/perfil')
        const themeRadio = page.getByRole('radio', { name: 'Dark', exact: true })
        if (!(await themeRadio.isVisible())) {
          if (isMobile) {
            await page.getByRole('button', { name: 'Abrir menu da conta', exact: true }).click()
            await page
              .getByRole('navigation', { name: 'Menu da conta' })
              .getByRole('button', { name: /^Aparência\b/ })
              .click()
          } else {
            await page
              .getByRole('complementary', { name: 'Sub-navegação de conta' })
              .getByRole('tab', { name: 'Aparência', exact: true })
              .click()
          }
        }
        await themeRadio.click()
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

        await page.goto('/staff')
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
        await expectNoHorizontalOverflow(page, isMobile ? 'Mobile 390 Dark' : 'Desktop 1280 Dark')

        await expectDarkSurface(pendingCardByName(page, pendingName), 'PendingStaffCard Dark')
        await expectDarkSurface(memberCardByName(page, memberName), 'StaffMemberCard Dark')
        await expectDarkBadge(
          memberCardByName(page, 'Head Coach E2E').locator('.staff-role-badge', {
            hasText: 'Head Coach',
          }),
          'Badge Head Coach Dark',
        )
        await expectDarkBadge(
          memberCardByName(page, 'Admin E2E').locator('.staff-role-badge', { hasText: 'Admin' }),
          'Badge Admin Dark',
        )
      } finally {
        await adminApi.dispose()
        await cleanupActiveStaff(admin, [activeMember.user.id])
      }
    })
  })
})
