import type { Locator, Page } from '@playwright/test'
import { apiAs, createAccount, type Account } from '../support/accounts'
import { expect, openAs, test } from '../support/fixtures'
import { openProfileSection } from '../support/shell'

let tagCounter = 0

function uniqueTag(): string {
  tagCounter += 1
  return `T${Date.now().toString(36)}${tagCounter}${Math.random().toString(36).slice(2, 6)}`
}

function futureDateInfo(daysAhead = 30): { iso: string; br: string } {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(target)
  const year = parts.find((p) => p.type === 'year')!.value
  const month = parts.find((p) => p.type === 'month')!.value
  const day = parts.find((p) => p.type === 'day')!.value
  return { iso: `${year}-${month}-${day}`, br: `${day}/${month}/${year}` }
}

function rosterSearchInput(page: Page): Locator {
  return page.getByPlaceholder('Pesquisar por nome ou posição...')
}

function visibleTotalPill(page: Page): Locator {
  const viewport = page.viewportSize()
  return viewport && viewport.width >= 1024
    ? page.getByTestId('roster-total-desktop')
    : page.getByTestId('roster-total-mobile')
}

async function selectDropdownOption(
  page: Page,
  trigger: Locator,
  optionLabel: string,
): Promise<void> {
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  const listbox = page.getByRole('listbox')
  await expect(listbox).toBeVisible()
  await listbox.getByRole('option', { name: optionLabel, exact: true }).click()
  await expect(listbox).toHaveCount(0)
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')

  const valueSlot = trigger.locator('.ui-dropdown__value')
  const unavailabilityMatch = /^Indisponível (Justificada|Injustificada|Aguardando análise)$/.exec(
    optionLabel,
  )
  if (unavailabilityMatch) {
    await expect(valueSlot).toContainText('Indisponível')
    await expect(
      valueSlot.getByRole('img', { name: unavailabilityMatch[1], exact: true }),
    ).toBeVisible()
  } else {
    await expect(valueSlot).toHaveText(optionLabel)
  }
}

async function expectIndisponivelBadge(
  container: Locator,
  subvariant: 'pendente' | 'justificada' | 'injustificada',
): Promise<Locator> {
  const expectedIcon =
    subvariant === 'justificada'
      ? { icon: 'circle-check', label: 'Justificada' }
      : subvariant === 'injustificada'
        ? { icon: 'circle-x', label: 'Injustificada' }
        : { icon: 'clock', label: 'Aguardando análise' }

  const badge = container.locator(`.roster-status-badge--${subvariant}`)
  await expect(badge).toBeVisible()
  await expect(badge).toHaveAttribute('data-subvariant', subvariant)
  await expect(badge.locator('.pending-label__text')).toHaveText('Indisponível')
  await expect(
    badge.locator(`svg[data-icon="${expectedIcon.icon}"][aria-label="${expectedIcon.label}"]`),
  ).toBeVisible()
  return badge
}

async function expectPendingPositionBadge(
  container: Locator,
  position: string,
): Promise<Locator> {
  const badge = container.locator('.position-pill--pending').filter({
    has: container.page().locator('.pending-label__text', { hasText: new RegExp(`^${position}$`) }),
  })
  await expect(badge).toBeVisible()
  await expect(
    badge.locator('svg[data-icon="clock"][aria-label="Aguardando validação"]'),
  ).toBeVisible()
  return badge
}

async function expectTooltipWithinViewport(page: Page, expectedText: string): Promise<void> {
  const tooltip = page.getByRole('tooltip')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toHaveText(expectedText)
  const box = await tooltip.boundingBox()
  const viewport = page.viewportSize()
  expect(box, 'tooltip boundingBox deve existir').not.toBeNull()
  expect(viewport, 'viewport deve existir').not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width + 1)
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height + 1)
}

const LIGHT_PASTEL_BACKGROUNDS = new Set([
  'rgb(255, 255, 255)',
  'rgb(220, 252, 231)', // #dcfce7 Disponível light
  'rgb(255, 240, 133)', // #fff085 Indisponível justificada light
  'rgb(219, 234, 254)', // #dbeafe Indisponível pendente light
  'rgb(255, 237, 213)', // #ffedd5 Indisponível injustificada light
  'rgb(254, 226, 226)', // #fee2e2 Lesionado / Defesa light
  'rgb(231, 234, 238)', // #e7eaee Reformado light
  'rgb(211, 248, 228)', // #d3f8e4 Posição aprovada light
  'rgb(254, 243, 199)', // #fef3c7 Posição pendente light
  'rgb(224, 242, 254)', // #e0f2fe Ofensiva light
  'rgb(243, 232, 255)', // #f3e8ff Special teams light
])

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
    LIGHT_PASTEL_BACKGROUNDS.has(bg),
    `${label} não pode usar fundo pastel claro (${bg}) no Dark Mode`,
  ).toBe(false)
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

async function getPlayerRosterId(headCoach: Account, userId: string): Promise<string> {
  const api = await apiAs(headCoach)
  try {
    const resp = await api.get('/roster')
    expect(resp.status()).toBe(200)
    const { players } = (await resp.json()) as {
      players: Array<{ id: string; userId: string }>
    }
    const found = players.find((item) => item.userId === userId)
    expect(found, `jogador ${userId} deve existir em GET /roster`).toBeDefined()
    return found!.id
  } finally {
    await api.dispose()
  }
}

test.describe('Tela Elenco para Staff', () => {
  test('head coach vê jogadores reais no cabeçalho enxuto com Total, filtros inline, posições e status', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    await createAccount({
      role: 'jogador',
      name: `Lucas Ataque ${tag}`,
      positions: ['QB', 'WR'],
    })
    await createAccount({
      role: 'jogador',
      name: `Mateus SemPos ${tag}`,
    })

    await openAs(page, headCoach, '/elenco')
    await expect(page.getByRole('heading', { level: 1, name: 'Elenco', exact: true })).toBeVisible()
    // Cards contadores antigos e botão "Registrar jogador" foram removidos em D1/M4
    await expect(page.locator('.roster-summary-card')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /registrar jogador/i })).toHaveCount(0)

    const searchInput = rosterSearchInput(page)
    await expect(searchInput).toBeVisible()
    await expect(searchInput).toHaveAttribute('aria-label', 'Pesquisar por nome ou posição')

    // Prefixos inline responsivos (Desktop 1440×960 vs Mobile 390×844)
    const unitCombobox = page.getByRole('combobox', { name: 'Unidade', exact: true })
    const positionCombobox = page.getByRole('combobox', { name: 'Posição', exact: true })
    const viewport = page.viewportSize()
    if (viewport && viewport.width >= 1024) {
      await expect(unitCombobox.locator('.ui-dropdown__prefix--desktop')).toBeVisible()
      await expect(unitCombobox.locator('.ui-dropdown__prefix--desktop')).toHaveText('Unidade:')
      await expect(positionCombobox.locator('.ui-dropdown__prefix--desktop')).toHaveText('Posição:')
    } else {
      await expect(unitCombobox.locator('.ui-dropdown__prefix--mobile')).toBeVisible()
      await expect(unitCombobox.locator('.ui-dropdown__prefix--mobile')).toHaveText('Unid.:')
      await expect(positionCombobox.locator('.ui-dropdown__prefix--mobile')).toHaveText('Pos.:')
    }

    await searchInput.fill(tag)
    await expect(visibleTotalPill(page)).toHaveText('2 jogadores')

    const rowWithPositions = page.locator('article.roster-row').filter({
      hasText: `Lucas Ataque ${tag}`,
    })
    await expect(rowWithPositions).toBeVisible()
    await expectPendingPositionBadge(rowWithPositions, 'QB')
    await expectPendingPositionBadge(rowWithPositions, 'WR')
    await expect(rowWithPositions.locator('.roster-row__unit-value')).toHaveText('—')
    await expect(rowWithPositions.getByText('Disponível', { exact: true })).toBeVisible()
    await expect(rowWithPositions.getByRole('link', { name: /alterar status/i })).toBeVisible()

    const rowWithoutPositions = page.locator('article.roster-row').filter({
      hasText: `Mateus SemPos ${tag}`,
    })
    await expect(rowWithoutPositions).toBeVisible()
    await expect(rowWithoutPositions.getByText('Sem posição definida', { exact: true })).toBeVisible()
    await expect(rowWithoutPositions.locator('.roster-row__unit-value')).toHaveText('—')
    await expect(rowWithoutPositions.getByText('Disponível', { exact: true })).toBeVisible()
  })

  test('busca por nome ou posição, combina filtros de Unidade/Posição/Status, valida singular/plural no Total e limpa no estado vazio', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const offenseName = `Pedro Ofensiva ${tag}`
    const defenseName = `Tiago Defesa ${tag}`

    await createAccount({ role: 'jogador', name: offenseName, positions: ['WR'] })
    await createAccount({ role: 'jogador', name: defenseName, positions: ['CB'] })

    await openAs(page, headCoach, '/elenco')
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()

    const searchInput = rosterSearchInput(page)
    const unitSelect = page.getByRole('combobox', { name: 'Unidade', exact: true })
    const positionSelect = page.getByRole('combobox', { name: 'Posição', exact: true })
    const statusSelect = page.getByRole('combobox', { name: 'Status do elenco', exact: true })

    // Busca por nome -> singular ("1 jogador")
    await searchInput.fill(offenseName)
    await expect(visibleTotalPill(page)).toHaveText('1 jogador')
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toHaveCount(0)

    // Busca por sigla de posição ("WR" e "CB")
    await searchInput.fill('WR')
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toHaveCount(0)

    await searchInput.fill('CB')
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toHaveCount(0)

    // Plural com busca pelo tag comum ("2 jogadores")
    await searchInput.fill(tag)
    await expect(visibleTotalPill(page)).toHaveText('2 jogadores')

    // Filtros combinados: busca + Unidade (Ofensiva) + Status (Disponível) -> singular
    await selectDropdownOption(page, unitSelect, 'Ofensiva')
    await selectDropdownOption(page, statusSelect, 'Disponível')
    await expect(visibleTotalPill(page)).toHaveText('1 jogador')
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toHaveCount(0)

    // Troca Unidade para Defesa mantendo busca + Status
    await selectDropdownOption(page, unitSelect, 'Defesa')
    await expect(visibleTotalPill(page)).toHaveText('1 jogador')
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toHaveCount(0)

    // Combinação sem resultados mostra "0 jogadores", estado vazio e botão "Limpar filtros"
    await selectDropdownOption(page, statusSelect, 'Lesionado')
    await expect(visibleTotalPill(page)).toHaveText('0 jogadores')
    await expect(page.getByRole('heading', { name: 'Nenhum jogador encontrado' })).toBeVisible()
    await expect(page.getByText('Nenhum jogador corresponde aos filtros aplicados.')).toBeVisible()

    const clearButton = page.getByRole('button', { name: 'Limpar filtros' })
    await expect(clearButton).toBeVisible()
    await clearButton.click()

    await expect(searchInput).toHaveValue('')
    await expect(unitSelect.locator('.ui-dropdown__value')).toHaveText('Todas')
    await expect(positionSelect.locator('.ui-dropdown__value')).toHaveText('Todas')
    await expect(statusSelect.locator('.ui-dropdown__value')).toHaveText('Todos')
    await expect(visibleTotalPill(page)).toHaveText(/^\d+ jogadores$/)
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toBeVisible()
  })

  test('fluxo jogador → staff: informar indisponibilidade (valida vazio/espaços), filtrar por Posição/Status e classificar via subpágina D6/M6', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerName = `Lucas Indisp ${tag}`
    const player = await createAccount({
      role: 'jogador',
      name: playerName,
      positions: ['TE'],
    })

    // 1. Jogador abre /perfil e informa indisponibilidade (valida vazio e espaços em branco)
    await openAs(page, player, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Informar indisponibilidade', exact: true }).click()
    const reportDialog = page.getByRole('dialog')
    await expect(reportDialog).toBeVisible()

    // Tenta enviar vazio -> exibe role="alert" e mantém diálogo aberto
    await reportDialog
      .getByRole('button', { name: 'Enviar indisponibilidade', exact: true })
      .click()
    await expect(reportDialog.getByRole('alert')).toBeVisible()
    await expect(reportDialog).toBeVisible()

    // Tenta enviar apenas espaços em branco -> exibe role="alert" e bloqueia envio
    await reportDialog.getByLabel('Motivo da indisponibilidade').fill('     ')
    await reportDialog
      .getByRole('button', { name: 'Enviar indisponibilidade', exact: true })
      .click()
    await expect(reportDialog.getByRole('alert')).toBeVisible()
    await expect(reportDialog).toBeVisible()

    // Envia motivo válido
    const reasonText = `Viagem a trabalho até sexta-feira (${tag})`
    await reportDialog.getByLabel('Motivo da indisponibilidade').fill(reasonText)
    await reportDialog
      .getByRole('button', { name: 'Enviar indisponibilidade', exact: true })
      .click()
    await expect(reportDialog).toHaveCount(0)

    // Verifica atualização imediata em leitura no Perfil com Alert success e sem controles de staff
    const mainCard = page.getByTestId('profile-main-container')
    await expectIndisponivelBadge(mainCard, 'pendente')
    await expect(mainCard).toContainText(reasonText)
    const profileSuccessAlert = mainCard.locator('[data-slot="alert"][data-variant="success"]')
    await expect(profileSuccessAlert).toBeVisible()
    await expect(profileSuccessAlert).toHaveAttribute('role', 'status')
    await expect(page.getByRole('combobox', { name: /status/i })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /alterar status/i })).toHaveCount(0)

    // 2. Staff abre /elenco, usa filtro Posição + Status (Indisponível Aguardando análise) e navega para D6/M6
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()

    await rosterSearchInput(page).fill(tag)
    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Posição', exact: true }),
      'TE',
    )
    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Indisponível Aguardando análise',
    )

    const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
    await expect(playerRow).toBeVisible()
    await expect(playerRow).toContainText(reasonText)
    await expectIndisponivelBadge(playerRow, 'pendente')

    await playerRow.getByRole('link', { name: /alterar status/i }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Alterar status do elenco', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: '← Voltar', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toBeVisible()
    await expect(page.getByText('Motivo informado pelo jogador', { exact: true })).toBeVisible()
    await expect(page.locator('.roster-status-reason__body')).toHaveText(reasonText)

    // Tenta salvar Indisponível sem selecionar Tipo de indisponibilidade -> exibe erro e bloqueia envio
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await expect(page.getByRole('alert')).toBeVisible()

    await selectDropdownOption(
      page,
      page.getByLabel(/Tipo de indisponibilidade/),
      'Justificada',
    )
    await page.getByLabel('Observação').fill('Autorizado pela comissão técnica')
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()

    await expect(page).toHaveURL(/\/elenco$/)
    const rosterSuccessAlert = page.locator('[data-slot="alert"][data-variant="success"]')
    await expect(rosterSuccessAlert).toBeVisible()
    await expect(rosterSuccessAlert).toHaveAttribute('role', 'status')
    await expect(rosterSuccessAlert).toContainText(playerName)

    await rosterSearchInput(page).fill(tag)
    await expectIndisponivelBadge(playerRow, 'justificada')
    await expect(playerRow).toContainText(reasonText)
    await expect(playerRow).toContainText('Autorizado pela comissão técnica')

    // 3. Staff altera para Injustificada com observação de suspensão disciplinar
    await playerRow.getByRole('link', { name: /alterar status/i }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await selectDropdownOption(
      page,
      page.getByLabel(/Tipo de indisponibilidade/),
      'Injustificada',
    )
    const suspensionNote = 'Suspensão disciplinar de 1 semana'
    await page.getByLabel('Observação').fill(suspensionNote)
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()

    await expect(page).toHaveURL(/\/elenco$/)
    await expect(rosterSuccessAlert).toBeVisible()

    // Confirma no filtro "Indisponível Injustificada" contra a API real
    await rosterSearchInput(page).fill(tag)
    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Indisponível Injustificada',
    )
    await expect(playerRow).toBeVisible()
    await expectIndisponivelBadge(playerRow, 'injustificada')
    await expect(playerRow).toContainText(suspensionNote)

    // 4. Jogador recarrega /perfil e vê Indisponível (Injustificada) + observação sem opção de voltar sozinho para Disponível
    await page.context().clearCookies()
    await openAs(page, player, '/perfil')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expectIndisponivelBadge(mainCard, 'injustificada')
    await expect(mainCard).toContainText(suspensionNote)
    await expect(page.getByRole('button', { name: /disponível/i })).toHaveCount(0)
    await expect(page.getByRole('combobox', { name: /status/i })).toHaveCount(0)
  })

  test('staff altera para Lesionado (valida data passada e futura), Reformado e restaura para Disponível via subpágina D6/M6', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerName = `Bruno Lesao ${tag}`
    const player = await createAccount({
      role: 'jogador',
      name: playerName,
      positions: ['RB'],
    })
    const futureDate = futureDateInfo(30)

    await openAs(page, headCoach, '/elenco')
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()
    await rosterSearchInput(page).fill(tag)

    const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
    await expect(playerRow).toBeVisible()
    await expect(visibleTotalPill(page)).toHaveText('1 jogador')

    // Verifica navegação "← Voltar" e "Cancelar" na subpágina D6/M6 sem salvar
    await playerRow.getByRole('link', { name: /alterar status/i }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await page.getByRole('link', { name: '← Voltar', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)

    await rosterSearchInput(page).fill(tag)
    await playerRow.getByRole('link', { name: /alterar status/i }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)

    // 1. Lesionado com data passada -> permanece na subpágina com alerta; corrige para data futura
    await rosterSearchInput(page).fill(tag)
    await playerRow.getByRole('link', { name: /alterar status/i }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)

    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Lesionado',
    )
    await page.getByLabel('Data prevista de retorno').fill('2020-01-15')
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()

    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await expect(page.getByRole('alert')).toBeVisible()

    await page.getByLabel('Data prevista de retorno').fill(futureDate.iso)
    await page.getByLabel('Observação').fill('Entorse no tornozelo esquerdo')
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()

    await expect(page).toHaveURL(/\/elenco$/)
    await expect(page.locator('[data-slot="alert"][data-variant="success"]')).toBeVisible()

    await rosterSearchInput(page).fill(tag)
    await expect(playerRow.getByText('Lesionado', { exact: true })).toBeVisible()
    await expect(playerRow).toContainText(`Retorno: ${futureDate.br}`)
    await expect(playerRow).toContainText('Entorse no tornozelo esquerdo')

    // Verifica no /perfil do jogador: badge Lesionado com retorno e botão Informar indisponibilidade oculto
    await page.context().clearCookies()
    await openAs(page, player, '/perfil')
    const mainCard = page.getByTestId('profile-main-container')
    await expect(mainCard).toContainText('Lesionado')
    await expect(mainCard).toContainText(`(retorno ${futureDate.br})`)
    await expect(mainCard).toContainText('Entorse no tornozelo esquerdo')
    await expect(
      page.getByRole('button', { name: 'Informar indisponibilidade', exact: true }),
    ).toHaveCount(0)

    // 2. Staff altera para Reformado -> botão Informar indisponibilidade continua oculto para jogador
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await rosterSearchInput(page).fill(tag)
    await expect(playerRow).toBeVisible()

    await playerRow.getByRole('link', { name: /alterar status/i }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Reformado',
    )
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)

    await rosterSearchInput(page).fill(tag)
    await expect(playerRow.getByText('Reformado', { exact: true })).toBeVisible()
    await expect(playerRow).not.toContainText('Retorno:')

    await page.context().clearCookies()
    await openAs(page, player, '/perfil')
    await expect(mainCard.getByText('Reformado', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Informar indisponibilidade', exact: true }),
    ).toHaveCount(0)

    // 3. Staff restaura para Disponível -> limpa retorno/motivo/subtipo e atualiza filtros/Total
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await rosterSearchInput(page).fill(tag)
    await expect(playerRow).toBeVisible()

    await playerRow.getByRole('link', { name: /alterar status/i }).click()
    await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Disponível',
    )
    await page.getByLabel('Observação').fill('')
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)

    await rosterSearchInput(page).fill(tag)
    await expect(visibleTotalPill(page)).toHaveText('1 jogador')
    await expect(playerRow.getByText('Disponível', { exact: true })).toBeVisible()
    await expect(playerRow).not.toContainText('Retorno:')
    await expect(playerRow.locator('.roster-row__context-value--empty')).toHaveText('—')

    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Lesionado',
    )
    await expect(visibleTotalPill(page)).toHaveText('0 jogadores')
  })

  test('staff acessando /elenco/ajustar-status/:jogadorId inexistente ou inválido vê estado seguro com retorno ao elenco', async ({
    page,
    headCoach,
  }) => {
    await openAs(page, headCoach, '/elenco/ajustar-status/00000000-0000-0000-0000-000000000000')
    await expect(page.getByRole('heading', { name: 'Jogador não encontrado' })).toBeVisible()
    await expect(page.getByText('Esse jogador não está no elenco.')).toBeVisible()
    await page.getByRole('button', { name: 'Voltar ao elenco', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()

    await page.goto('/elenco/ajustar-status/id-invalido-nao-uuid')
    await expect(page.getByRole('heading', { name: 'Jogador não encontrado' })).toBeVisible()
    await page.getByRole('button', { name: 'Voltar ao elenco', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)
  })

  test('jogador atualiza motivo enquanto Aguardando análise, persiste após reload e reflete em /elenco', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerName = `Carlos Atualiza ${tag}`
    const player = await createAccount({
      role: 'jogador',
      name: playerName,
      positions: ['WR'],
    })

    const initialReason = `Motivo original de viagem (${tag})`
    const updatedReason = `Motivo atualizado: compromisso familiar até terça (${tag})`

    const playerApi = await apiAs(player)
    try {
      const seedResp = await playerApi.put('/me/unavailability', {
        data: { reason: initialReason },
      })
      expect(seedResp.status()).toBe(200)
    } finally {
      await playerApi.dispose()
    }

    // Jogador em indisponivel (Aguardando análise) vê botão "Atualizar motivo"
    await openAs(page, player, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const mainCard = page.getByTestId('profile-main-container')
    await expectIndisponivelBadge(mainCard, 'pendente')
    await expect(mainCard).toContainText(initialReason)
    await expect(
      page.getByRole('button', { name: 'Informar indisponibilidade', exact: true }),
    ).toHaveCount(0)

    const updateButton = page.getByRole('button', { name: 'Atualizar motivo', exact: true })
    await expect(updateButton).toBeVisible()
    await updateButton.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByRole('heading', { name: 'Atualizar motivo da indisponibilidade', exact: true }),
    ).toBeVisible()

    const reasonField = dialog.getByLabel('Motivo da indisponibilidade')
    await expect(reasonField).toHaveValue(initialReason)

    await reasonField.fill(updatedReason)
    await dialog.getByRole('button', { name: 'Atualizar motivo', exact: true }).click()
    await expect(dialog).toHaveCount(0)

    const feedbackAlert = mainCard.locator('[data-slot="alert"][data-variant="success"]')
    await expect(feedbackAlert).toBeVisible()
    await expect(feedbackAlert).toHaveAttribute('role', 'status')
    await expect(feedbackAlert).toContainText(
      'Motivo da indisponibilidade atualizado. Seu status segue aguardando análise do staff.',
    )
    await expect(mainCard).toContainText(updatedReason)
    await expect(mainCard).not.toContainText(initialReason)

    // Persiste após reload sem duplicar registro
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expectIndisponivelBadge(mainCard, 'pendente')
    await expect(mainCard).toContainText(updatedReason)
    await expect(mainCard).not.toContainText(initialReason)
    await expect(page.getByRole('button', { name: 'Atualizar motivo', exact: true })).toBeVisible()

    // Aparece atualizado e sem duplicidade para o staff em /elenco
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await rosterSearchInput(page).fill(tag)

    const matchingRows = page.locator('article.roster-row').filter({ hasText: playerName })
    await expect(matchingRows).toHaveCount(1)
    await expectIndisponivelBadge(matchingRows, 'pendente')
    await expect(matchingRows).toContainText(updatedReason)
    await expect(matchingRows).not.toContainText(initialReason)
  })

  test('após staff classificar indisponibilidade, perfil oculta botão de edição e PUT /me/unavailability retorna 409', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerName = `Rafael Classificado ${tag}`
    const player = await createAccount({
      role: 'jogador',
      name: playerName,
      positions: ['CB'],
    })

    const reasonText = `Ausência por prova acadêmica (${tag})`
    const playerApi = await apiAs(player)
    try {
      expect(
        (await playerApi.put('/me/unavailability', { data: { reason: reasonText } })).status(),
      ).toBe(200)

      // Staff classifica como Justificada via subpágina D6/M6
      await openAs(page, headCoach, '/elenco')
      await rosterSearchInput(page).fill(tag)
      const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
      await expect(playerRow).toBeVisible()

      await playerRow.getByRole('link', { name: /alterar status/i }).click()
      await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
      await selectDropdownOption(
        page,
        page.getByLabel(/Tipo de indisponibilidade/),
        'Justificada',
      )
      await page.getByLabel('Observação').fill('Liberado pela comissão técnica')
      await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
      await expect(page).toHaveURL(/\/elenco$/)

      await rosterSearchInput(page).fill(tag)
      await expectIndisponivelBadge(playerRow, 'justificada')

      // Jogador recarrega /perfil: botão de informar/atualizar indisponibilidade não existe mais
      await page.context().clearCookies()
      await openAs(page, player, '/perfil')
      await page.reload()

      const mainCard = page.getByTestId('profile-main-container')
      await expectIndisponivelBadge(mainCard, 'justificada')
      await expect(mainCard).toContainText(reasonText)
      await expect(
        page.getByRole('button', { name: 'Informar indisponibilidade', exact: true }),
      ).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Atualizar motivo', exact: true })).toHaveCount(
        0,
      )

      // Chamada direta à API retorna 409 e preserva classificação no banco
      const conflictResp = await playerApi.put('/me/unavailability', {
        data: { reason: 'Tentativa pós-classificação' },
      })
      expect(conflictResp.status()).toBe(409)

      const sessionResp = await playerApi.get('/auth/session')
      expect(sessionResp.status()).toBe(200)
      expect(((await sessionResp.json()) as { user: unknown }).user).toMatchObject({
        rosterStatus: 'indisponivel',
        unavailabilityType: 'justificada',
        unavailabilityReason: reasonText,
      })
    } finally {
      await playerApi.dispose()
    }
  })

  test('concorrência otimista na subpágina D6/M6: PATCH retorna 409 se jogador editar motivo, exibe Alert error, atualiza motivo B e salva 200 na nova tentativa', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerName = `Diego Concorrencia ${tag}`
    const player = await createAccount({
      role: 'jogador',
      name: playerName,
      positions: ['LB'],
    })

    const motivoA = `Motivo inicial A (${tag})`
    const motivoB = `Motivo revisado B pelo jogador (${tag})`

    const playerApi = await apiAs(player)
    try {
      expect(
        (await playerApi.put('/me/unavailability', { data: { reason: motivoA } })).status(),
      ).toBe(200)

      // Staff abre /elenco e entra na subpágina vendo motivoA
      await openAs(page, headCoach, '/elenco')
      await rosterSearchInput(page).fill(tag)

      const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
      await expect(playerRow).toBeVisible()
      await expect(playerRow).toContainText(motivoA)

      await playerRow.getByRole('link', { name: /alterar status/i }).click()
      await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
      await expect(page.getByText('Motivo informado pelo jogador', { exact: true })).toBeVisible()
      await expect(page.locator('.roster-status-reason__body')).toHaveText(motivoA)

      await selectDropdownOption(
        page,
        page.getByLabel(/Tipo de indisponibilidade/),
        'Justificada',
      )
      await page.getByLabel('Observação').fill('Validado após revisão do motivo B')

      // Enquanto staff está na subpágina, jogador atualiza concorrentemente para motivoB
      const concurrentResp = await playerApi.put('/me/unavailability', {
        data: { reason: motivoB },
      })
      expect(concurrentResp.status()).toBe(200)

      // 1ª tentativa do staff: PATCH retorna 409, permanece na subpágina com Alert error e atualiza para motivoB
      const conflictResponsePromise = page.waitForResponse(
        (res) => res.request().method() === 'PATCH' && /\/roster\/[^/]+\/status$/.test(res.url()),
      )
      await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
      const conflictResponse = await conflictResponsePromise
      expect(conflictResponse.status()).toBe(409)

      await expect(page).toHaveURL(/\/elenco\/ajustar-status\/[^/]+$/)
      const errorAlert = page.locator('[data-slot="alert"][data-variant="error"]')
      await expect(errorAlert).toBeVisible()
      await expect(errorAlert).toHaveAttribute('role', 'alert')
      await expect(errorAlert).toContainText(/atualizou o motivo/i)
      await expect(page.locator('.roster-status-reason__body')).toHaveText(motivoB)
      await expect(page.locator('.roster-status-reason__body')).not.toContainText(motivoA)

      // 2ª tentativa após revisar motivoB: PATCH retorna 200 e volta ao /elenco com Alert success
      const successResponsePromise = page.waitForResponse(
        (res) => res.request().method() === 'PATCH' && /\/roster\/[^/]+\/status$/.test(res.url()),
      )
      await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
      const successResponse = await successResponsePromise
      expect(successResponse.status()).toBe(200)

      await expect(page).toHaveURL(/\/elenco$/)
      const successAlert = page.locator('[data-slot="alert"][data-variant="success"]')
      await expect(successAlert).toBeVisible()
      await expect(successAlert).toHaveAttribute('role', 'status')

      await rosterSearchInput(page).fill(tag)
      await expectIndisponivelBadge(playerRow, 'justificada')
      await expect(playerRow).toContainText(motivoB)
      await expect(playerRow).toContainText('Validado após revisão do motivo B')

      // Confirma persistência após reload de /elenco
      await page.reload()
      await rosterSearchInput(page).fill(tag)
      await expectIndisponivelBadge(playerRow, 'justificada')
      await expect(playerRow).toContainText(motivoB)
    } finally {
      await playerApi.dispose()
    }
  })

  test('motivo longo + observação do staff longa exibem ambos sem overflow horizontal (Desktop 1440×960 e Mobile 390×844)', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerName = `Fernando Textos Longos ${tag}`
    const player = await createAccount({
      role: 'jogador',
      name: playerName,
      positions: ['OL'],
    })

    const longReason = `Viagem profissional prolongada para acompanhamento de auditoria externa em outra cidade durante os próximos dez dias úteis sem possibilidade de comparecer aos treinos táticos noturnos (${tag}).`
    const longStaffNote = `Comissão técnica ciente do deslocamento corporativo e liberação alinhada com a preparação física para retorno gradual na próxima terça-feira com avaliação prévia em campo (${tag}).`

    const playerApi = await apiAs(player)
    const coachApi = await apiAs(headCoach)
    try {
      expect(
        (await playerApi.put('/me/unavailability', { data: { reason: longReason } })).status(),
      ).toBe(200)
      const playerId = await getPlayerRosterId(headCoach, player.user.id)
      expect(
        (
          await coachApi.patch(`/roster/${playerId}/status`, {
            data: {
              rosterStatus: 'indisponivel',
              unavailabilityType: 'justificada',
              expectedUnavailabilityReason: longReason,
              note: longStaffNote,
            },
          })
        ).status(),
      ).toBe(200)
    } finally {
      await playerApi.dispose()
      await coachApi.dispose()
    }

    const assertNoHorizontalOverflow = async () => {
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)
    }

    // Verifica em /elenco (Desktop 1440×960 e Mobile 390×844)
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, headCoach, '/elenco')
    await rosterSearchInput(page).fill(tag)

    const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
    await expect(playerRow).toBeVisible()
    await expect(playerRow).toContainText('Motivo (enviado pelo jogador)')
    await expect(playerRow).toContainText(longReason)
    await expect(playerRow).toContainText('Observação do staff')
    await expect(playerRow).toContainText(longStaffNote)
    await assertNoHorizontalOverflow()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(playerRow).toContainText(longReason)
    await expect(playerRow).toContainText(longStaffNote)
    await assertNoHorizontalOverflow()

    // Verifica em /perfil do jogador (Desktop 1440×960 e Mobile 390×844)
    await page.context().clearCookies()
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, player, '/perfil')
    const mainCard = page.getByTestId('profile-main-container')
    await expect(mainCard).toContainText(longReason)
    await expect(mainCard).toContainText(longStaffNote)
    await assertNoHorizontalOverflow()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(mainCard).toContainText(longReason)
    await expect(mainCard).toContainText(longStaffNote)
    await assertNoHorizontalOverflow()
  })

  test('DescribedBadge: hover e foco abrem tooltip dentro da viewport nas badges com ícone e não abrem nas badges sem ícone', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const pPendente = await createAccount({
      role: 'jogador',
      name: `Badge Pendente ${tag}`,
      positions: ['WR'],
    })
    const pJustificada = await createAccount({
      role: 'jogador',
      name: `Badge Justificada ${tag}`,
      positions: ['QB'],
    })
    const pInjustificada = await createAccount({
      role: 'jogador',
      name: `Badge Injustificada ${tag}`,
      positions: ['CB'],
    })
    const pDisponivel = await createAccount({
      role: 'jogador',
      name: `Badge Disponivel ${tag}`,
      positions: ['DL'],
    })
    const pLesionado = await createAccount({
      role: 'jogador',
      name: `Badge Lesionado ${tag}`,
      positions: ['S'],
    })
    const pReformado = await createAccount({
      role: 'jogador',
      name: `Badge Reformado ${tag}`,
      positions: ['OL'],
    })

    const coachApi = await apiAs(headCoach)
    const p1Api = await apiAs(pPendente)
    const p2Api = await apiAs(pJustificada)
    const p3Api = await apiAs(pInjustificada)
    try {
      expect((await p1Api.put('/me/unavailability', { data: { reason: `Motivo 1 ${tag}` } })).status()).toBe(200)
      expect((await p2Api.put('/me/unavailability', { data: { reason: `Motivo 2 ${tag}` } })).status()).toBe(200)
      expect((await p3Api.put('/me/unavailability', { data: { reason: `Motivo 3 ${tag}` } })).status()).toBe(200)

      const idJust = await getPlayerRosterId(headCoach, pJustificada.user.id)
      const idInjust = await getPlayerRosterId(headCoach, pInjustificada.user.id)
      const idLes = await getPlayerRosterId(headCoach, pLesionado.user.id)
      const idRef = await getPlayerRosterId(headCoach, pReformado.user.id)

      expect(
        (
          await coachApi.patch(`/roster/${idJust}/status`, {
            data: { rosterStatus: 'indisponivel', unavailabilityType: 'justificada' },
          })
        ).status(),
      ).toBe(200)
      expect(
        (
          await coachApi.patch(`/roster/${idInjust}/status`, {
            data: { rosterStatus: 'indisponivel', unavailabilityType: 'injustificada' },
          })
        ).status(),
      ).toBe(200)
      expect(
        (await coachApi.patch(`/roster/${idLes}/status`, { data: { rosterStatus: 'lesionado' } })).status(),
      ).toBe(200)
      expect(
        (await coachApi.patch(`/roster/${idRef}/status`, { data: { rosterStatus: 'reformado' } })).status(),
      ).toBe(200)
    } finally {
      await coachApi.dispose()
      await p1Api.dispose()
      await p2Api.dispose()
      await p3Api.dispose()
    }

    const assertDescribedBadgeTooltip = async (badge: Locator, expectedTooltip: string) => {
      await badge.scrollIntoViewIfNeeded()
      await badge.hover()
      await expectTooltipWithinViewport(page, expectedTooltip)
      // Sai do hover
      await page.mouse.move(0, 0)
      await expect(page.getByRole('tooltip')).toHaveCount(0)

      // Abre via foco por teclado
      await badge.focus()
      await expectTooltipWithinViewport(page, expectedTooltip)
      await badge.blur()
      await expect(page.getByRole('tooltip')).toHaveCount(0)
    }

    await openAs(page, headCoach, '/elenco')
    await rosterSearchInput(page).fill(tag)
    await expect(visibleTotalPill(page)).toHaveText('6 jogadores')

    // Badges com ícone: abrem tooltip no hover e no foco
    const rowPend = page.locator('article.roster-row').filter({ hasText: `Badge Pendente ${tag}` })
    await assertDescribedBadgeTooltip(
      await expectIndisponivelBadge(rowPend, 'pendente'),
      'Indisponível (Aguardando análise)',
    )
    await assertDescribedBadgeTooltip(
      await expectPendingPositionBadge(rowPend, 'WR'),
      'WR — Aguardando validação',
    )

    const rowJust = page
      .locator('article.roster-row')
      .filter({ hasText: `Badge Justificada ${tag}` })
    await assertDescribedBadgeTooltip(
      await expectIndisponivelBadge(rowJust, 'justificada'),
      'Indisponível (Justificada)',
    )

    const rowInjust = page
      .locator('article.roster-row')
      .filter({ hasText: `Badge Injustificada ${tag}` })
    await assertDescribedBadgeTooltip(
      await expectIndisponivelBadge(rowInjust, 'injustificada'),
      'Indisponível (Injustificada)',
    )

    // Badges sem ícone: Disponível, Lesionado e Reformado NÃO abrem tooltip
    for (const [name, statusText] of [
      [`Badge Disponivel ${tag}`, 'Disponível'],
      [`Badge Lesionado ${tag}`, 'Lesionado'],
      [`Badge Reformado ${tag}`, 'Reformado'],
    ] as const) {
      const row = page.locator('article.roster-row').filter({ hasText: name })
      const plainBadge = row.locator('.roster-status-badge').filter({ hasText: statusText })
      await expect(plainBadge).toBeVisible()
      await expect(plainBadge).not.toHaveAttribute('tabindex', '0')
      await plainBadge.hover()
      await expect(page.getByRole('tooltip')).toHaveCount(0)
    }

    // No /perfil do jogador: DescribedBadge em status e posição pendente, e Confirmado sem tooltip
    await page.context().clearCookies()
    await openAs(page, pPendente, '/perfil')
    const mainCard = page.getByTestId('profile-main-container')
    await assertDescribedBadgeTooltip(
      await expectIndisponivelBadge(mainCard, 'pendente'),
      'Indisponível (Aguardando análise)',
    )
    await assertDescribedBadgeTooltip(
      await expectPendingPositionBadge(mainCard, 'WR'),
      'WR — Aguardando validação',
    )
    const confirmedBadge = mainCard.locator('[data-slot="badge"]', { hasText: 'Confirmado' })
    await expect(confirmedBadge).toBeVisible()
    await expect(confirmedBadge).not.toHaveAttribute('tabindex', '0')
    await confirmedBadge.hover()
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    void pDisponivel
  })

  test('Alertas <Alert>, Dark mode, TopBar mobile (Avatar vs MenuToggleBtn) e AccountSubSidebar (opacity: 1)', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerNoPos = await createAccount({
      role: 'jogador',
      name: `Alertas Dark ${tag}`,
    })
    const playerId = await getPlayerRosterId(headCoach, playerNoPos.user.id)

    // 1. Desktop 1440×960 em /perfil: AccountSubSidebar termina com opacity: 1 + Alert info
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, playerNoPos, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const subSidebar = page.getByRole('complementary', { name: 'Sub-navegação de conta' })
    await expect(subSidebar).toBeVisible()
    await expect
      .poll(async () => subSidebar.evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity)))
      .toBe(1)

    const profileInfoAlert = page.locator('[data-slot="alert"][data-variant="info"]')
    await expect(profileInfoAlert).toBeVisible()
    await expect(profileInfoAlert).toHaveAttribute('role', 'note')
    await expect(profileInfoAlert).toContainText('Complete suas posições em campo')

    // Ativa Dark mode (aplicação imediata, sem botão Guardar) e valida <Alert> em /perfil
    await openProfileSection(page, 'aparencia')
    await page.getByRole('radio', { name: 'Dark', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await openProfileSection(page, 'perfil')
    await expect(profileInfoAlert).toBeVisible()

    // 2. Mobile 390×844: TopBar em /perfil exibe MenuToggleBtn (sem Avatar)
    await page.setViewportSize({ width: 390, height: 844 })
    const topBar = page.locator('[data-slot="mobile-topbar"]')
    await expect(topBar).toBeVisible()
    await expect(topBar).toHaveAttribute('data-route-mode', 'profile')
    await expect(topBar.getByRole('button', { name: 'Abrir menu da conta', exact: true })).toBeVisible()
    await expect(topBar.locator('.mobile-topbar__avatar')).toHaveCount(0)

    // 3. Staff em /elenco e /elenco/ajustar-status/:id (Dark mode preservado + TopBar operacional com Avatar)
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(topBar).toBeVisible()
    await expect(topBar).toHaveAttribute('data-route-mode', 'operational')
    await expect(topBar.locator('.mobile-topbar__avatar')).toBeVisible()
    await expect(topBar.getByRole('button', { name: 'Abrir menu da conta', exact: true })).toHaveCount(
      0,
    )

    // Subpágina D6/M6 em Dark mode: Alert info + salvar exibe Alert success em /elenco
    await page.goto(`/elenco/ajustar-status/${playerId}`)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    const subpageInfoAlert = page.locator('[data-slot="alert"][data-variant="info"]')
    await expect(subpageInfoAlert).toBeVisible()
    await expect(subpageInfoAlert).toHaveAttribute('role', 'note')
    await expect(subpageInfoAlert).toContainText('disponibilidade de um jogo específico')

    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Reformado',
    )
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    const rosterSuccessAlert = page.locator('[data-slot="alert"][data-variant="success"]')
    await expect(rosterSuccessAlert).toBeVisible()
    await expect(rosterSuccessAlert).toHaveAttribute('role', 'status')
  })

  test('Dark Mode real (via UI Aparência → Dark): cards, badges, Alert e link ← Voltar renderizam cores escuras legíveis', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerNoPos = await createAccount({
      role: 'jogador',
      name: `Dark Perfil ${tag}`,
    })
    const pDisponivel = await createAccount({
      role: 'jogador',
      name: `Dark Disponivel ${tag}`,
      positions: ['WR'],
    })
    const pPendente = await createAccount({
      role: 'jogador',
      name: `Dark Pendente ${tag}`,
      positions: ['QB'],
    })
    const pJustificada = await createAccount({
      role: 'jogador',
      name: `Dark Justificada ${tag}`,
      positions: ['CB'],
    })
    const pInjustificada = await createAccount({
      role: 'jogador',
      name: `Dark Injustificada ${tag}`,
      positions: ['LB'],
    })
    const pLesionado = await createAccount({
      role: 'jogador',
      name: `Dark Lesionado ${tag}`,
      positions: ['TE'],
    })
    const pReformado = await createAccount({
      role: 'jogador',
      name: `Dark Reformado ${tag}`,
      positions: ['OL'],
    })

    const coachApi = await apiAs(headCoach)
    const pPendApi = await apiAs(pPendente)
    const pJustApi = await apiAs(pJustificada)
    const pInjustApi = await apiAs(pInjustificada)
    let targetPlayerId: string
    try {
      expect((await pPendApi.put('/me/unavailability', { data: { reason: `Motivo Dark 1 ${tag}` } })).status()).toBe(200)
      expect((await pJustApi.put('/me/unavailability', { data: { reason: `Motivo Dark 2 ${tag}` } })).status()).toBe(200)
      expect((await pInjustApi.put('/me/unavailability', { data: { reason: `Motivo Dark 3 ${tag}` } })).status()).toBe(200)

      targetPlayerId = await getPlayerRosterId(headCoach, pDisponivel.user.id)
      const idJust = await getPlayerRosterId(headCoach, pJustificada.user.id)
      const idInjust = await getPlayerRosterId(headCoach, pInjustificada.user.id)
      const idLes = await getPlayerRosterId(headCoach, pLesionado.user.id)
      const idRef = await getPlayerRosterId(headCoach, pReformado.user.id)

      expect(
        (
          await coachApi.patch(`/roster/${idJust}/status`, {
            data: { rosterStatus: 'indisponivel', unavailabilityType: 'justificada' },
          })
        ).status(),
      ).toBe(200)
      expect(
        (
          await coachApi.patch(`/roster/${idInjust}/status`, {
            data: { rosterStatus: 'indisponivel', unavailabilityType: 'injustificada' },
          })
        ).status(),
      ).toBe(200)
      expect(
        (await coachApi.patch(`/roster/${idLes}/status`, { data: { rosterStatus: 'lesionado' } })).status(),
      ).toBe(200)
      expect(
        (await coachApi.patch(`/roster/${idRef}/status`, { data: { rosterStatus: 'reformado' } })).status(),
      ).toBe(200)
    } finally {
      await coachApi.dispose()
      await pPendApi.dispose()
      await pJustApi.dispose()
      await pInjustApi.dispose()
    }

    // 1. Ativa Dark Mode via UI (/perfil → Aparência → Dark, aplicação imediata)
    await openAs(page, playerNoPos, '/perfil')
    await openProfileSection(page, 'aparencia')
    await page.getByRole('radio', { name: 'Dark', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // 2. Valida /perfil no Dark Mode: .profile-main-container e <Alert variant="info">
    await openProfileSection(page, 'perfil')
    await expectDarkSurface(page.locator('.profile-main-container'), '.profile-main-container')
    await expectDarkSurface(
      page.locator('[data-slot="alert"][data-variant="info"]'),
      'Alert info em /perfil',
    )

    // Valida UnitBadge no Dark Mode (Home exibe UnitBadge ofensiva)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expectDarkBadge(
      page.locator('[data-slot="badge"][data-variant="offense"]').first(),
      'UnitBadge (ofensiva)',
    )

    // 3. Valida /elenco no Dark Mode: .roster-row, todas as badges de status e PositionPill
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await rosterSearchInput(page).fill(tag)
    await expect(visibleTotalPill(page)).toHaveText('7 jogadores')

    const rowDisp = page.locator('article.roster-row').filter({ hasText: `Dark Disponivel ${tag}` })
    const rowPend = page.locator('article.roster-row').filter({ hasText: `Dark Pendente ${tag}` })
    const rowJust = page
      .locator('article.roster-row')
      .filter({ hasText: `Dark Justificada ${tag}` })
    const rowInjust = page
      .locator('article.roster-row')
      .filter({ hasText: `Dark Injustificada ${tag}` })
    const rowLes = page.locator('article.roster-row').filter({ hasText: `Dark Lesionado ${tag}` })
    const rowRef = page.locator('article.roster-row').filter({ hasText: `Dark Reformado ${tag}` })

    await expectDarkSurface(rowDisp, '.roster-row')
    await expectDarkBadge(
      rowDisp.locator('.roster-status-badge', { hasText: 'Disponível' }),
      'Badge Disponível',
    )
    await expectDarkBadge(
      await expectPendingPositionBadge(rowDisp, 'WR'),
      'PositionPill pendente WR',
    )
    await expectDarkBadge(
      await expectIndisponivelBadge(rowPend, 'pendente'),
      'Badge Indisponível (pendente)',
    )
    await expectDarkBadge(
      await expectIndisponivelBadge(rowJust, 'justificada'),
      'Badge Indisponível (justificada)',
    )
    await expectDarkBadge(
      await expectIndisponivelBadge(rowInjust, 'injustificada'),
      'Badge Indisponível (injustificada)',
    )
    await expectDarkBadge(
      rowLes.locator('.roster-status-badge', { hasText: 'Lesionado' }),
      'Badge Lesionado',
    )
    await expectDarkBadge(
      rowRef.locator('.roster-status-badge', { hasText: 'Reformado' }),
      'Badge Reformado',
    )

    // 4. Valida /elenco/ajustar-status/:jogadorId no Dark Mode: .roster-status-card, link "← Voltar" e Alert
    await page.goto(`/elenco/ajustar-status/${targetPlayerId}`)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expectDarkSurface(page.locator('.roster-status-card'), '.roster-status-card')
    await expectDarkSurface(
      page.locator('[data-slot="alert"][data-variant="info"]'),
      'Alert info em D6/M6',
    )

    const backLink = page.getByRole('link', { name: '← Voltar', exact: true })
    await expect(backLink).toBeVisible()
    const backLinkColor = await backLink.evaluate((el) => getComputedStyle(el).color)
    expect(backLinkColor, 'Link ← Voltar não pode usar navy escuro #0f2d52 no Dark Mode').not.toBe(
      'rgb(15, 45, 82)',
    )
    expect(
      rgbLuminance(backLinkColor),
      `Link ← Voltar deve ter cor clara legível no Dark Mode (recebido: ${backLinkColor})`,
    ).toBeGreaterThan(140)

    // Salva e valida <Alert variant="success"> em /elenco no Dark Mode
    await selectDropdownOption(
      page,
      page.getByRole('combobox', { name: 'Status do elenco', exact: true }),
      'Lesionado',
    )
    await page.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(page).toHaveURL(/\/elenco$/)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expectDarkSurface(
      page.locator('[data-slot="alert"][data-variant="success"]'),
      'Alert success em /elenco',
    )
  })
})

test.describe('Visibilidade por papel (Desktop 1440×960 e Mobile 390×844)', () => {
  test('jogador não vê Elenco na sidebar desktop nem no footer mobile (somente ícone)', async ({
    page,
    jogador,
  }) => {
    // Desktop 1440×960
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, jogador, '/')
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()

    const desktopSidebar = page.getByRole('navigation', { name: 'Navegação principal desktop' })
    const mobileFooter = page.getByRole('navigation', { name: 'Navegação principal mobile' })
    await expect(desktopSidebar).toBeVisible()
    await expect(mobileFooter).toBeHidden()
    await expect(desktopSidebar.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0)
    await expect(desktopSidebar.getByRole('link', { name: 'Elenco', exact: true })).toHaveCount(0)
    await expect(desktopSidebar.getByText('TIME', { exact: true })).toHaveCount(0)
    await expect(desktopSidebar.getByRole('link', { name: 'Playbook', exact: true })).toBeVisible()
    await expect(desktopSidebar.getByRole('link', { name: 'Perfil', exact: true })).toBeVisible()

    // Mobile 390×844
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(mobileFooter).toBeVisible()
    await expect(desktopSidebar).toBeHidden()
    await expect(mobileFooter.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0)
    await expect(mobileFooter.getByRole('link', { name: 'Elenco', exact: true })).toHaveCount(0)

    const mobileLinks = mobileFooter.getByRole('link')
    await expect(mobileLinks).toHaveCount(5)
    for (const label of ['Home', 'Evento', 'Playbook', 'Jogo', 'Perfil']) {
      const link = mobileFooter.getByRole('link', { name: label, exact: true })
      await expect(link).toBeVisible()
      await expect(link).toHaveAttribute('aria-label', label)
      await expect(link.locator('svg[aria-hidden="true"]')).toHaveCount(1)
      await expect(link.locator('.sr-only')).toHaveText(label)
    }
  })

  test('staff aprovado vê 7 destinos com Staff acima de Elenco no grupo TIME (1440×960) e no footer mobile (390×844)', async ({
    page,
    headCoach,
  }) => {
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, headCoach, '/')
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()

    const desktopSidebar = page.getByRole('navigation', { name: 'Navegação principal desktop' })
    const mobileFooter = page.getByRole('navigation', { name: 'Navegação principal mobile' })
    await expect(desktopSidebar).toBeVisible()
    await expect(desktopSidebar.getByText('TIME', { exact: true })).toBeVisible()

    const desktopLinks = desktopSidebar.getByRole('link')
    await expect(desktopLinks).toHaveCount(7)
    const expectedOrder = ['Home', 'Evento', 'Playbook', 'Jogo', 'Staff', 'Elenco', 'Perfil']
    const desktopLabels = await desktopLinks.evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label') ?? ''),
    )
    expect(desktopLabels).toEqual(expectedOrder)

    const timeGroup = desktopSidebar.locator('.sidebar-nav-group', {
      has: page.getByText('TIME', { exact: true }),
    })
    const timeLabels = await timeGroup
      .getByRole('link')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))
    expect(timeLabels).toEqual(['Staff', 'Elenco'])

    const staffDesktopBox = await desktopSidebar
      .getByRole('link', { name: 'Staff', exact: true })
      .boundingBox()
    const elencoDesktopBox = await desktopSidebar
      .getByRole('link', { name: 'Elenco', exact: true })
      .boundingBox()
    expect(staffDesktopBox).not.toBeNull()
    expect(elencoDesktopBox).not.toBeNull()
    expect(staffDesktopBox!.y).toBeLessThan(elencoDesktopBox!.y)

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(mobileFooter).toBeVisible()
    const mobileLinks = mobileFooter.getByRole('link')
    await expect(mobileLinks).toHaveCount(7)
    const mobileLabels = await mobileLinks.evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label') ?? ''),
    )
    expect(mobileLabels).toEqual(expectedOrder)

    const staffMobileLink = mobileFooter.getByRole('link', { name: 'Staff', exact: true })
    const elencoMobileLink = mobileFooter.getByRole('link', { name: 'Elenco', exact: true })
    await expect(staffMobileLink).toBeVisible()
    await expect(elencoMobileLink).toBeVisible()
    await expect(staffMobileLink).toHaveAttribute('aria-label', 'Staff')
    await expect(elencoMobileLink).toHaveAttribute('aria-label', 'Elenco')
    const staffMobileBox = await staffMobileLink.boundingBox()
    const elencoMobileBox = await elencoMobileLink.boundingBox()
    expect(staffMobileBox).not.toBeNull()
    expect(elencoMobileBox).not.toBeNull()
    expect(staffMobileBox!.x).toBeLessThan(elencoMobileBox!.x)
  })

  test('staff pendente e staff recusado veem apenas 5 destinos (sem TIME, sem Staff, sem Elenco)', async ({
    page,
    staffPendente,
    admin,
  }) => {
    const rejectedCandidate = await createAccount({
      role: 'staff',
      name: `Staff Recusado Nav ${uniqueTag()}`,
    })
    const adminApi = await apiAs(admin)
    try {
      const rejectRes = await adminApi.post(`/staff/${rejectedCandidate.user.id}/reject`)
      expect(rejectRes.status()).toBe(200)
    } finally {
      await adminApi.dispose()
    }

    const expectedPlayerLabels = ['Home', 'Evento', 'Playbook', 'Jogo', 'Perfil']

    for (const [label, account, expectedHomeHeading] of [
      ['pendente', staffPendente, 'Seu cadastro como Staff está pendente'],
      ['recusado', rejectedCandidate, 'Solicitação de staff recusada'],
    ] as const) {
      await page.context().clearCookies()
      await page.setViewportSize({ width: 1440, height: 960 })
      await openAs(page, account, '/')
      await expect(
        page.getByRole('heading', { name: expectedHomeHeading }),
        `Home para staff ${label}`,
      ).toBeVisible()

      const desktopSidebar = page.getByRole('navigation', { name: 'Navegação principal desktop' })
      const mobileFooter = page.getByRole('navigation', { name: 'Navegação principal mobile' })
      await expect(desktopSidebar.getByText('TIME', { exact: true })).toHaveCount(0)
      await expect(desktopSidebar.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0)
      await expect(desktopSidebar.getByRole('link', { name: 'Elenco', exact: true })).toHaveCount(0)
      const desktopLabels = await desktopSidebar
        .getByRole('link')
        .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))
      expect(desktopLabels).toEqual(expectedPlayerLabels)

      await page.setViewportSize({ width: 390, height: 844 })
      await expect(mobileFooter.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0)
      await expect(mobileFooter.getByRole('link', { name: 'Elenco', exact: true })).toHaveCount(0)
      const mobileLabels = await mobileFooter
        .getByRole('link')
        .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))
      expect(mobileLabels).toEqual(expectedPlayerLabels)
    }
  })

  test('acessar /elenco diretamente como jogador exibe Acesso restrito sem expor jogadores', async ({
    page,
    jogador,
  }) => {
    const tag = uniqueTag()
    const teammate = await createAccount({
      role: 'jogador',
      name: `Companheiro Restrito ${tag}`,
      positions: ['QB'],
    })

    await openAs(page, jogador, '/elenco')
    await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toBeVisible()
    await expect(page.getByText('A tela Elenco é exclusiva do staff.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toHaveCount(0)
    await expect(page.locator('article.roster-row')).toHaveCount(0)
    await expect(page.getByText(teammate.user.name!)).toHaveCount(0)
    await expect(page.getByText(teammate.email)).toHaveCount(0)
    await expect(page.getByText(/companheiros do elenco/i)).toHaveCount(0)
  })

  test('desktop 1440×960: sidebar principal colapsa (~75px) em /perfil e expande (~220px) ao sair', async ({
    page,
    headCoach,
  }) => {
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, headCoach, '/')
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()

    const desktopSidebar = page.getByRole('navigation', { name: 'Navegação principal desktop' })
    await expect(desktopSidebar).toBeVisible()
    await expect(desktopSidebar).toHaveAttribute('data-collapsed', 'false')
    await expect
      .poll(async () => Math.abs(((await desktopSidebar.boundingBox())?.width ?? 0) - 220))
      .toBeLessThanOrEqual(5)

    // Entrar em /perfil colapsa a sidebar para trilho icon-only mantendo links acessíveis
    await desktopSidebar.getByRole('link', { name: 'Perfil', exact: true }).click()
    await expect(page).toHaveURL(/\/perfil$/)
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(desktopSidebar).toHaveAttribute('data-collapsed', 'true')
    await expect
      .poll(async () => Math.abs(((await desktopSidebar.boundingBox())?.width ?? 0) - 75))
      .toBeLessThanOrEqual(5)

    for (const label of ['Home', 'Evento', 'Playbook', 'Jogo', 'Staff', 'Elenco', 'Perfil']) {
      await expect(desktopSidebar.getByRole('link', { name: label, exact: true })).toBeVisible()
    }

    // Navegar de volta para / expande a sidebar novamente (~220px)
    await desktopSidebar.getByRole('link', { name: 'Home', exact: true }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()
    await expect(desktopSidebar).toHaveAttribute('data-collapsed', 'false')
    await expect
      .poll(async () => Math.abs(((await desktopSidebar.boundingBox())?.width ?? 0) - 220))
      .toBeLessThanOrEqual(5)
  })
})

test.describe('Perfil próprio do jogador', () => {
  test('jogador com posições vê posições, unidades e status em modo somente leitura', async ({
    page,
  }) => {
    const tag = uniqueTag()
    const player = await createAccount({
      role: 'jogador',
      name: `Gabriel Perfil ${tag}`,
      positions: ['QB', 'LB'],
    })

    await openAs(page, player, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const mainCard = page.getByTestId('profile-main-container')
    await expect(mainCard).toContainText(`Gabriel Perfil ${tag}`)
    await expect(mainCard).toContainText(player.email)
    await expect(mainCard.getByText('Confirmado', { exact: true })).toBeVisible()
    await expect(mainCard.getByText('Disponível', { exact: true })).toBeVisible()
    await expect(
      mainCard.getByText(
        'Seu status do elenco é atualizado pelo staff e exibido em modo somente leitura.',
      ),
    ).toBeVisible()
    await expect(mainCard.getByText('Nenhuma unidade liberada ainda.')).toBeVisible()

    // Posições cadastradas (nascem pendentes com ícone relógio e descritivo via popover)
    await expectPendingPositionBadge(mainCard, 'QB')
    await expectPendingPositionBadge(mainCard, 'LB')
    await expect(mainCard.getByRole('button', { name: 'QB', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(mainCard.getByRole('button', { name: 'LB', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // Sem controles de edição de status e sem modal/botão de Companheiros do elenco
    await expect(page.getByRole('combobox', { name: /status/i })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /alterar status/i })).toHaveCount(0)
    await expect(page.locator('select')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /companheiros/i })).toHaveCount(0)
    await expect(page.getByText(/companheiros do elenco/i)).toHaveCount(0)
  })

  test('jogador sem posição vê orientação, seleciona WR e CB, guarda no botão externo e persiste após reload', async ({
    page,
  }) => {
    const tag = uniqueTag()
    const player = await createAccount({
      role: 'jogador',
      name: `Daniel Novo ${tag}`,
    })

    await openAs(page, player, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const callout = page.locator('[data-slot="alert"][data-variant="info"]')
    await expect(callout).toBeVisible()
    await expect(callout).toHaveAttribute('role', 'note')
    await expect(callout).toContainText('Complete suas posições em campo')
    await expect(callout).toContainText('Você ainda não tem posições cadastradas.')

    const mainCard = page.getByTestId('profile-main-container')
    const wrButton = mainCard.getByRole('button', { name: 'WR', exact: true })
    const cbButton = mainCard.getByRole('button', { name: 'CB', exact: true })
    await expect(wrButton).toHaveAttribute('aria-pressed', 'false')
    await expect(cbButton).toHaveAttribute('aria-pressed', 'false')

    await wrButton.click()
    await cbButton.click()
    await expect(wrButton).toHaveAttribute('aria-pressed', 'true')
    await expect(cbButton).toHaveAttribute('aria-pressed', 'true')

    // Botão Guardar externo ao card principal
    await expect(mainCard.getByRole('button', { name: 'Guardar', exact: true })).toHaveCount(0)
    const externalSaveRow = page.locator('[data-slot="profile-external-save-row"]')
    const saveButton = externalSaveRow.getByRole('button', { name: 'Guardar', exact: true })
    await expect(saveButton).toBeVisible()
    await saveButton.click()

    await expect(
      page.getByRole('status').filter({ hasText: 'Suas posições foram atualizadas.' }),
    ).toBeVisible()
    await expect(page.locator('[data-slot="alert"][data-variant="info"]')).toHaveCount(0)
    await expectPendingPositionBadge(mainCard, 'WR')
    await expectPendingPositionBadge(mainCard, 'CB')

    // Persistência após reload
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(page.locator('[data-slot="alert"][data-variant="info"]')).toHaveCount(0)
    await expectPendingPositionBadge(mainCard, 'WR')
    await expectPendingPositionBadge(mainCard, 'CB')
    await expect(mainCard.getByRole('button', { name: 'WR', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(mainCard.getByRole('button', { name: 'CB', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('seções de Passkeys, Sessão e Zona de Perigo não aparecem inline em Meu Perfil e abrem em espaços dedicados (desktop e mobile)', async ({
    page,
    jogador,
  }) => {
    const expectDefaultProfileClean = async () => {
      await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
      await expect(page.getByTestId('profile-main-container')).toBeVisible()
      await expect(
        page.getByRole('heading', { name: 'Acesso rápido (Passkey)', exact: true }),
      ).toHaveCount(0)
      await expect(
        page.getByRole('heading', { name: 'Sessão e Privacidade', exact: true }),
      ).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Zona de Perigo', exact: true })).toHaveCount(
        0,
      )
      await expect(
        page.getByRole('button', { name: 'Ativar Passkey neste aparelho', exact: true }),
      ).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toHaveCount(0)
      await expect(
        page.getByRole('button', { name: 'Apagar minha conta', exact: true }),
      ).toHaveCount(0)
    }

    // Desktop 1440×960 via AccountSubSidebar
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, jogador, '/perfil')
    await expectDefaultProfileClean()

    await openProfileSection(page, 'passkeys')
    await expect(page.getByTestId('passkeys-main-container')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Ativar Passkey neste aparelho', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toHaveCount(0)

    await openProfileSection(page, 'sessao')
    await expect(page.getByTestId('session-main-container')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Acesso rápido (Passkey)', exact: true }),
    ).toHaveCount(0)

    await openProfileSection(page, 'zona-de-perigo')
    await expect(page.getByTestId('danger-zone-main-container')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Apagar minha conta', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Sessão e Privacidade', exact: true }),
    ).toHaveCount(0)

    await openProfileSection(page, 'perfil')
    await expectDefaultProfileClean()

    // Mobile 390×844 via M2-Menu drill-down
    await page.setViewportSize({ width: 390, height: 844 })
    await expectDefaultProfileClean()

    await openProfileSection(page, 'passkeys')
    await expect(page.getByTestId('passkeys-main-container')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Ativar Passkey neste aparelho', exact: true }),
    ).toBeVisible()

    await openProfileSection(page, 'sessao')
    await expect(page.getByTestId('session-main-container')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sair da conta', exact: true })).toBeVisible()

    await openProfileSection(page, 'zona-de-perigo')
    await expect(page.getByTestId('danger-zone-main-container')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Apagar minha conta', exact: true }),
    ).toBeVisible()

    await openProfileSection(page, 'perfil')
    await expectDefaultProfileClean()
  })
})

test.describe('Aparência no menu do Perfil', () => {
  test('acessa Aparência no desktop (1440×960) e no mobile (390×844), sem Guardar/Restaurar padrão e com seções Em breve desabilitadas', async ({
    page,
    jogador,
  }) => {
    const assertAppearanceStructure = async () => {
      const themeGroup = page.getByRole('radiogroup', { name: 'Tema' })
      await expect(themeGroup.getByRole('radio')).toHaveCount(3)
      await expect(themeGroup.getByRole('radio')).toHaveText(['Light', 'Sistema', 'Dark'])

      const textSizeGroup = page.getByRole('radiogroup', { name: 'Tamanho do texto' })
      await expect(textSizeGroup.getByRole('radio')).toHaveCount(4)

      // Sem botões de rodapé "Guardar" nem "Restaurar padrão" na aba Aparência
      await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Restaurar padrão', exact: true })).toHaveCount(
        0,
      )

      // Seções "Em breve" (Idioma e Registo de linguagem) com selo e controles desabilitados
      const comingSoonBadges = page.locator('.coming-soon-badge')
      await expect(comingSoonBadges).toHaveCount(2)
      await expect(comingSoonBadges).toHaveText(['Em breve', 'Em breve'])

      const languageGroup = page.getByRole('group', { name: 'Idioma' })
      await expect(languageGroup).toHaveAttribute('aria-disabled', 'true')
      await expect(languageGroup.getByRole('button')).toHaveText(['PT', 'EN', 'ES'])
      for (const code of ['PT', 'EN', 'ES']) {
        const btn = languageGroup.getByRole('button', { name: code, exact: true })
        await expect(btn).toBeDisabled()
        await expect(btn).toHaveAttribute('aria-disabled', 'true')
      }

      const registerGroup = page.getByRole('group', { name: 'Registo de linguagem' })
      await expect(registerGroup).toHaveAttribute('aria-disabled', 'true')
      await expect(registerGroup.getByRole('button')).toHaveText(['Clássica', 'Simples'])
      for (const label of ['Clássica', 'Simples']) {
        const btn = registerGroup.getByRole('button', { name: label, exact: true })
        await expect(btn).toBeDisabled()
        await expect(btn).toHaveAttribute('aria-disabled', 'true')
      }
    }

    // Desktop 1440×960: AccountSubSidebar com tablist Seções do Perfil
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    // Botão "Guardar" preservado em Meu Perfil (Posições em campo)
    await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeVisible()

    const desktopSubNav = page.getByRole('complementary', { name: 'Sub-navegação de conta' })
    const openMenuButton = page.getByRole('button', { name: 'Abrir menu da conta', exact: true })
    await expect(desktopSubNav).toBeVisible()
    await expect(openMenuButton).toBeHidden()

    await desktopSubNav.getByRole('tab', { name: 'Aparência', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Aparência', exact: true })).toBeVisible()
    await assertAppearanceStructure()

    // Mobile 390×844: M2-Menu drill-down acionado pelo botão na TopBar (oculta bottom nav)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(desktopSubNav).toBeHidden()
    await expect(openMenuButton).toBeVisible()

    const mobileMenuSlot = page.locator('[data-slot="profile-mobile-menu"]')
    await openMenuButton.click()
    const mobileMenu = page.getByRole('navigation', { name: 'Menu da conta' })
    await expect(mobileMenu).toBeVisible()
    await expect(mobileMenu).toHaveAttribute('data-state', 'open')
    await expect(
      page.getByRole('navigation', { name: 'Navegação principal mobile' }),
    ).toBeHidden()

    await mobileMenu.getByRole('button', { name: 'Meu Perfil', exact: true }).click()
    await expect(mobileMenuSlot).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeVisible()

    await openMenuButton.click()
    await expect(mobileMenu).toBeVisible()
    await expect(mobileMenu).toHaveAttribute('data-state', 'open')
    await mobileMenu.getByRole('button', { name: /^Aparência\b/ }).click()
    await expect(mobileMenuSlot).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Aparência', exact: true })).toBeVisible()
    await assertAppearanceStructure()
  })

  test('aplica Tema, Tamanho do texto e Cor do clube imediatamente (sem salvar), valida HEX inválido e persiste após reload', async ({
    page,
    jogador,
  }) => {
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    await openProfileSection(page, 'aparencia')

    // 1. Tema: aplicação imediata sem clicar em salvar
    const themeGroup = page.getByRole('radiogroup', { name: 'Tema' })
    const lightRadio = themeGroup.getByRole('radio', { name: 'Light', exact: true })
    const systemRadio = themeGroup.getByRole('radio', { name: 'Sistema', exact: true })
    const darkRadio = themeGroup.getByRole('radio', { name: 'Dark', exact: true })
    await expect(systemRadio).toHaveAttribute('aria-checked', 'true')

    await darkRadio.click()
    await expect(darkRadio).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await lightRadio.click()
    await expect(lightRadio).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    await systemRadio.click()
    await expect(systemRadio).toHaveAttribute('aria-checked', 'true')

    await darkRadio.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // 2. Tamanho do texto: Compacto (14.5px), Normal (16px), Grande (17.5px), Extra grande (19px)
    const sizeGroup = page.getByRole('radiogroup', { name: 'Tamanho do texto' })
    const sizeCases = [
      { label: 'Compacto', attr: 'compact', fontSize: '14.5px' },
      { label: 'Normal', attr: null, fontSize: '16px' },
      { label: 'Grande', attr: 'large', fontSize: '17.5px' },
      { label: 'Extra grande', attr: 'xlarge', fontSize: '19px' },
    ] as const

    for (const item of sizeCases) {
      const radio = sizeGroup.getByRole('radio', {
        name: `Tamanho do texto: ${item.label}`,
        exact: true,
      })
      await radio.click()
      await expect(radio).toHaveAttribute('aria-checked', 'true')

      const docState = await page.evaluate(() => ({
        attr: document.documentElement.getAttribute('data-font-size'),
        fontSize: getComputedStyle(document.documentElement).fontSize,
      }))
      expect(docState).toEqual({
        attr: item.attr,
        fontSize: item.fontSize,
      })
    }

    // 3. Cor do clube: aplicação imediata para HEX válido + erro sem sobrescrever para HEX inválido
    const primaryPicker = page.getByLabel('Selecionar Cor Primária')
    const primaryHex = page.getByLabel('Cor Primária HEX')
    const secondaryPicker = page.getByLabel('Selecionar Cor Secundária')
    const secondaryHex = page.getByLabel('Cor Secundária HEX')

    await primaryPicker.fill('#123456')
    await expect(primaryHex).toHaveValue('#123456')

    await secondaryHex.fill('#F59E0B')
    await expect(secondaryPicker).toHaveValue('#f59e0b')

    const appliedImmediately = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      fontSizeAttr: document.documentElement.getAttribute('data-font-size'),
      fontSize: getComputedStyle(document.documentElement).fontSize,
      primary: document.documentElement.style.getPropertyValue('--club-primary').trim(),
      secondary: document.documentElement.style.getPropertyValue('--club-secondary').trim(),
    }))
    expect(appliedImmediately).toEqual({
      theme: 'dark',
      fontSizeAttr: 'xlarge',
      fontSize: '19px',
      primary: '#123456',
      secondary: '#F59E0B',
    })

    // HEX inválido exibe <FieldError> (role="alert") sem sobrescrever a cor salva
    await primaryHex.fill('#ZZZZZZ')
    await expect(
      page.getByRole('alert').filter({ hasText: 'Informe uma cor hexadecimal válida no formato #RRGGBB.' }),
    ).toBeVisible()
    const primaryAfterInvalid = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--club-primary').trim(),
    )
    expect(primaryAfterInvalid).toBe('#123456')

    // 4. Reload confirma persistência de Tema, Tamanho do texto e Cores válidas salvas
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const afterReload = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      fontSizeAttr: document.documentElement.getAttribute('data-font-size'),
      fontSize: getComputedStyle(document.documentElement).fontSize,
      primary: document.documentElement.style.getPropertyValue('--club-primary').trim(),
      secondary: document.documentElement.style.getPropertyValue('--club-secondary').trim(),
    }))
    expect(afterReload).toEqual({
      theme: 'dark',
      fontSizeAttr: 'xlarge',
      fontSize: '19px',
      primary: '#123456',
      secondary: '#F59E0B',
    })

    await openProfileSection(page, 'aparencia')
    await expect(darkRadio).toHaveAttribute('aria-checked', 'true')
    await expect(
      sizeGroup.getByRole('radio', { name: 'Tamanho do texto: Extra grande', exact: true }),
    ).toHaveAttribute('aria-checked', 'true')
    await expect(primaryHex).toHaveValue('#123456')
    await expect(secondaryHex).toHaveValue('#F59E0B')
  })

  test('Tamanho do texto Extra grande (19px) em /elenco não causa overflow horizontal em Desktop (1440×960) e Mobile (390×844)', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const playerName = `Extra Grande Elenco ${tag}`
    await createAccount({
      role: 'jogador',
      name: playerName,
      positions: ['WR', 'CB'],
    })

    await openAs(page, headCoach, '/perfil')
    await openProfileSection(page, 'aparencia')
    await page
      .getByRole('radiogroup', { name: 'Tamanho do texto' })
      .getByRole('radio', { name: 'Tamanho do texto: Extra grande', exact: true })
      .click()
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'xlarge')

    const assertNoOverflowAt = async (width: number, height: number) => {
      await page.setViewportSize({ width, height })
      const metrics = await page.evaluate(() => ({
        fontSize: getComputedStyle(document.documentElement).fontSize,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(metrics.fontSize).toBe('19px')
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)
    }

    await page.goto('/elenco')
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()
    await rosterSearchInput(page).fill(tag)
    await expect(page.locator('article.roster-row').filter({ hasText: playerName })).toBeVisible()

    await assertNoOverflowAt(1440, 960)
    await assertNoOverflowAt(390, 844)
  })
})
