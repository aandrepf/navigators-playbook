import type { Locator, Page } from '@playwright/test'
import { apiAs, createAccount } from '../support/accounts'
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
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(target)
  const year = parts.find((p) => p.type === 'year')!.value
  const month = parts.find((p) => p.type === 'month')!.value
  const day = parts.find((p) => p.type === 'day')!.value
  return { iso: `${year}-${month}-${day}`, br: `${day}/${month}/${year}` }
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
  await expect(trigger).toHaveText(optionLabel)
}

test.describe('Tela Elenco para Staff', () => {
  test('head coach vê jogadores reais com nome, posições, unidades e status do elenco', async ({
    page,
    headCoach,
  }) => {
    const tag = uniqueTag()
    const withPositions = await createAccount({
      role: 'jogador',
      name: `Lucas Ataque ${tag}`,
      positions: ['QB', 'WR'],
    })
    const withoutPositions = await createAccount({
      role: 'jogador',
      name: `Mateus SemPos ${tag}`,
    })

    await openAs(page, headCoach, '/elenco')
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()
    await expect(page.getByText('Disponíveis', { exact: true })).toBeVisible()
    await expect(page.getByText('Indisponíveis', { exact: true })).toBeVisible()
    await expect(page.getByText('Lesionados', { exact: true })).toBeVisible()
    await expect(page.getByText('Reformados', { exact: true })).toBeVisible()

    await page.getByLabel('Buscar jogador').fill(tag)

    const rowWithPositions = page.locator('article.roster-row').filter({
      hasText: `Lucas Ataque ${tag}`,
    })
    await expect(rowWithPositions).toBeVisible()
    await expect(rowWithPositions).toContainText(withPositions.email)
    await expect(rowWithPositions.getByText('QB', { exact: true })).toBeVisible()
    await expect(rowWithPositions.getByText('WR', { exact: true })).toBeVisible()
    await expect(rowWithPositions.getByText('Sem unidade', { exact: true })).toBeVisible()
    await expect(rowWithPositions.getByText('Disponível', { exact: true })).toBeVisible()

    const rowWithoutPositions = page.locator('article.roster-row').filter({
      hasText: `Mateus SemPos ${tag}`,
    })
    await expect(rowWithoutPositions).toBeVisible()
    await expect(rowWithoutPositions).toContainText(withoutPositions.email)
    await expect(rowWithoutPositions.getByText('Sem posição', { exact: true })).toBeVisible()
    await expect(rowWithoutPositions.getByText('Sem unidade', { exact: true })).toBeVisible()
    await expect(rowWithoutPositions.getByText('Disponível', { exact: true })).toBeVisible()
  })

  test('busca por nome ou posição, combina filtros de Unidade e Status e limpa no estado vazio', async ({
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

    const searchInput = page.getByLabel('Buscar jogador')
    const unitSelect = page.getByLabel('Unidade')
    const statusSelect = page.getByLabel('Status do elenco')

    // Busca por nome
    await searchInput.fill(offenseName)
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toHaveCount(0)

    // Busca por posição
    await searchInput.fill('CB')
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toHaveCount(0)

    // Filtros combinados: busca + Unidade (Ofensiva) + Status (Disponível)
    await searchInput.fill(tag)
    await selectDropdownOption(page, unitSelect, 'Ofensiva')
    await selectDropdownOption(page, statusSelect, 'Disponível')
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toHaveCount(0)

    // Troca Unidade para Defesa mantendo busca + Status
    await selectDropdownOption(page, unitSelect, 'Defesa')
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toHaveCount(0)

    // Combinação sem resultados mostra estado vazio + botão Limpar filtros
    await selectDropdownOption(page, statusSelect, 'Lesionado')
    await expect(page.getByRole('heading', { name: 'Nenhum jogador encontrado' })).toBeVisible()
    await expect(page.getByText('Nenhum jogador corresponde aos filtros aplicados.')).toBeVisible()

    const clearButton = page.getByRole('button', { name: 'Limpar filtros' })
    await expect(clearButton).toBeVisible()
    await clearButton.click()

    await expect(searchInput).toHaveValue('')
    await expect(unitSelect).toHaveText('Todas')
    await expect(page.getByLabel('Posição')).toHaveText('Todas')
    await expect(statusSelect).toHaveText('Todos')
    await expect(page.locator('article.roster-row').filter({ hasText: offenseName })).toBeVisible()
    await expect(page.locator('article.roster-row').filter({ hasText: defenseName })).toBeVisible()
  })

  test('fluxo jogador → staff: informar indisponibilidade, filtrar por Posição/Status e classificar Justificada e Injustificada', async ({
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

    // 1. Jogador abre /perfil e informa indisponibilidade (valida erro vazio → envia motivo)
    await openAs(page, player, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Informar indisponibilidade', exact: true }).click()
    const reportDialog = page.getByRole('dialog')
    await expect(reportDialog).toBeVisible()

    // Tenta enviar vazio -> exibe role="alert"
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

    // Verifica atualização imediata em leitura no Perfil, sem controles de staff
    const mainCard = page.getByTestId('profile-main-container')
    await expect(mainCard.getByText('Indisponível (Aguardando análise)', { exact: true })).toBeVisible()
    await expect(mainCard).toContainText(reasonText)
    await expect(page.getByRole('combobox')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /alterar status/i })).toHaveCount(0)

    // 2. Staff abre /elenco, usa filtro Posição + Status (Aguardando análise) e classifica Justificada
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()

    await page.getByLabel('Buscar jogador').fill(tag)
    await selectDropdownOption(page, page.getByLabel('Posição'), 'TE')
    await selectDropdownOption(
      page,
      page.getByLabel('Status do elenco'),
      'Indisponível — Aguardando análise',
    )

    const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
    await expect(playerRow).toBeVisible()
    await expect(playerRow).toContainText(reasonText)
    await expect(
      playerRow.getByText('Indisponível (Aguardando análise)', { exact: true }),
    ).toBeVisible()

    await playerRow.getByRole('button', { name: /alterar status/i }).click()
    const editDialog = page.getByRole('dialog')
    await expect(editDialog).toBeVisible()
    await expect(editDialog).toContainText('Motivo informado pelo jogador')
    await expect(editDialog).toContainText(reasonText)

    await selectDropdownOption(
      page,
      editDialog.getByLabel('Tipo de indisponibilidade'),
      'Justificada',
    )
    await editDialog.getByLabel('Observação').fill('Autorizado pela comissão técnica')
    await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(editDialog).toHaveCount(0)

    await expect(playerRow.getByText('Indisponível (Justificada)', { exact: true })).toBeVisible()
    await expect(playerRow).toContainText('Autorizado pela comissão técnica')

    // 3. Staff altera para Injustificada com observação de suspensão disciplinar
    await playerRow.getByRole('button', { name: /alterar status/i }).click()
    await expect(editDialog).toBeVisible()
    await selectDropdownOption(
      page,
      editDialog.getByLabel('Tipo de indisponibilidade'),
      'Injustificada',
    )
    const suspensionNote = 'Suspensão disciplinar de 1 semana'
    await editDialog.getByLabel('Observação').fill(suspensionNote)
    await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(editDialog).toHaveCount(0)

    await expect(
      playerRow.getByText('Indisponível (Injustificada)', { exact: true }),
    ).toBeVisible()

    // Confirma no filtro "Indisponível — Injustificada" contra a API real
    await selectDropdownOption(
      page,
      page.getByLabel('Status do elenco'),
      'Indisponível — Injustificada',
    )
    await expect(playerRow).toBeVisible()
    await expect(
      playerRow.getByText('Indisponível (Injustificada)', { exact: true }),
    ).toBeVisible()
    await expect(playerRow).toContainText(suspensionNote)

    // 4. Jogador recarrega /perfil e vê Indisponível (Injustificada) + observação sem opção de voltar sozinho para Disponível
    await page.context().clearCookies()
    await openAs(page, player, '/perfil')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(
      mainCard.getByText('Indisponível (Injustificada)', { exact: true }),
    ).toBeVisible()
    await expect(mainCard).toContainText(suspensionNote)
    await expect(page.getByRole('button', { name: /disponível/i })).toHaveCount(0)
    await expect(page.getByRole('combobox')).toHaveCount(0)
  })

  test('staff altera para Lesionado (valida data passada e futura), Reformado e restaura para Disponível', async ({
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

    const summaryCount = (label: string) =>
      page
        .locator('.roster-summary-card')
        .filter({ has: page.getByText(label, { exact: true }) })
        .locator('.roster-summary-card__count')

    await openAs(page, headCoach, '/elenco')
    await expect(page.getByRole('heading', { name: 'Elenco', exact: true })).toBeVisible()
    await page.getByLabel('Buscar jogador').fill(tag)

    const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
    await expect(playerRow).toBeVisible()
    await expect(summaryCount('Disponíveis')).toHaveText('1')
    await expect(summaryCount('Lesionados')).toHaveText('0')
    await expect(summaryCount('Reformados')).toHaveText('0')

    // 1. Lesionado com data passada -> modal permanece aberto com alerta; corrige para data futura
    await playerRow.getByRole('button', { name: /alterar status/i }).click()
    const editDialog = page.getByRole('dialog')
    await expect(editDialog).toBeVisible()

    await selectDropdownOption(page, editDialog.getByLabel('Status do elenco'), 'Lesionado')
    await editDialog.getByLabel('Data prevista de retorno').fill('2020-01-15')
    await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()

    await expect(editDialog).toBeVisible()
    await expect(editDialog.getByRole('alert')).toBeVisible()

    await editDialog.getByLabel('Data prevista de retorno').fill(futureDate.iso)
    await editDialog.getByLabel('Observação').fill('Entorse no tornozelo esquerdo')
    await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(editDialog).toHaveCount(0)

    await expect(playerRow).toContainText('Lesionado')
    await expect(playerRow).toContainText(`(retorno ${futureDate.br})`)
    await expect(summaryCount('Disponíveis')).toHaveText('0')
    await expect(summaryCount('Lesionados')).toHaveText('1')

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
    await page.getByLabel('Buscar jogador').fill(tag)
    await expect(playerRow).toBeVisible()

    await playerRow.getByRole('button', { name: /alterar status/i }).click()
    await expect(editDialog).toBeVisible()
    await selectDropdownOption(page, editDialog.getByLabel('Status do elenco'), 'Reformado')
    await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(editDialog).toHaveCount(0)

    await expect(playerRow.getByText('Reformado', { exact: true })).toBeVisible()
    await expect(playerRow).not.toContainText('(retorno')
    await expect(summaryCount('Lesionados')).toHaveText('0')
    await expect(summaryCount('Reformados')).toHaveText('1')

    await page.context().clearCookies()
    await openAs(page, player, '/perfil')
    await expect(mainCard.getByText('Reformado', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Informar indisponibilidade', exact: true }),
    ).toHaveCount(0)

    // 3. Staff restaura para Disponível -> limpa retorno/motivo/subtipo e atualiza contadores
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await page.getByLabel('Buscar jogador').fill(tag)
    await expect(playerRow).toBeVisible()

    await playerRow.getByRole('button', { name: /alterar status/i }).click()
    await expect(editDialog).toBeVisible()
    await selectDropdownOption(page, editDialog.getByLabel('Status do elenco'), 'Disponível')
    await editDialog.getByLabel('Observação').fill('')
    await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
    await expect(editDialog).toHaveCount(0)

    await expect(playerRow.getByText('Disponível', { exact: true })).toBeVisible()
    await expect(playerRow).not.toContainText('(retorno')
    await expect(playerRow).not.toContainText('Motivo do jogador:')
    await expect(playerRow).toContainText('Sem observação')
    await expect(summaryCount('Disponíveis')).toHaveText('1')
    await expect(summaryCount('Indisponíveis')).toHaveText('0')
    await expect(summaryCount('Lesionados')).toHaveText('0')
    await expect(summaryCount('Reformados')).toHaveText('0')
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
    await expect(
      mainCard.getByText('Indisponível (Aguardando análise)', { exact: true }),
    ).toBeVisible()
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

    await expect(
      page
        .getByRole('status')
        .filter({
          hasText:
            'Motivo da indisponibilidade atualizado. Seu status segue aguardando análise do staff.',
        }),
    ).toBeVisible()
    await expect(mainCard).toContainText(updatedReason)
    await expect(mainCard).not.toContainText(initialReason)

    // Persiste após reload sem duplicar registro
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(
      mainCard.getByText('Indisponível (Aguardando análise)', { exact: true }),
    ).toBeVisible()
    await expect(mainCard).toContainText(updatedReason)
    await expect(mainCard).not.toContainText(initialReason)
    await expect(page.getByRole('button', { name: 'Atualizar motivo', exact: true })).toBeVisible()

    // Aparece atualizado e sem duplicidade para o staff em /elenco
    await page.context().clearCookies()
    await openAs(page, headCoach, '/elenco')
    await page.getByLabel('Buscar jogador').fill(tag)

    const matchingRows = page.locator('article.roster-row').filter({ hasText: playerName })
    await expect(matchingRows).toHaveCount(1)
    await expect(
      matchingRows.getByText('Indisponível (Aguardando análise)', { exact: true }),
    ).toBeVisible()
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

      // Staff classifica como Justificada em /elenco
      await openAs(page, headCoach, '/elenco')
      await page.getByLabel('Buscar jogador').fill(tag)
      const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
      await expect(playerRow).toBeVisible()

      await playerRow.getByRole('button', { name: /alterar status/i }).click()
      const editDialog = page.getByRole('dialog')
      await expect(editDialog).toBeVisible()
      await selectDropdownOption(
        page,
        editDialog.getByLabel('Tipo de indisponibilidade'),
        'Justificada',
      )
      await editDialog.getByLabel('Observação').fill('Liberado pela comissão técnica')
      await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
      await expect(editDialog).toHaveCount(0)
      await expect(
        playerRow.getByText('Indisponível (Justificada)', { exact: true }),
      ).toBeVisible()

      // Jogador recarrega /perfil: botão de informar/atualizar indisponibilidade não existe mais
      await page.context().clearCookies()
      await openAs(page, player, '/perfil')
      await page.reload()

      const mainCard = page.getByTestId('profile-main-container')
      await expect(
        mainCard.getByText('Indisponível (Justificada)', { exact: true }),
      ).toBeVisible()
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

  test('concorrência otimista: PATCH retorna 409 se jogador editar motivo com modal aberto, atualiza motivo no modal e salva 200 na nova tentativa', async ({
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

      // Staff abre /elenco e abre modal vendo motivoA
      await openAs(page, headCoach, '/elenco')
      await page.getByLabel('Buscar jogador').fill(tag)

      const playerRow = page.locator('article.roster-row').filter({ hasText: playerName })
      await expect(playerRow).toBeVisible()
      await expect(playerRow).toContainText(motivoA)

      await playerRow.getByRole('button', { name: /alterar status/i }).click()
      const editDialog = page.getByRole('dialog')
      await expect(editDialog).toBeVisible()
      await expect(editDialog).toContainText('Motivo informado pelo jogador')
      await expect(editDialog).toContainText(motivoA)

      await selectDropdownOption(
        page,
        editDialog.getByLabel('Tipo de indisponibilidade'),
        'Justificada',
      )
      await editDialog.getByLabel('Observação').fill('Validado após revisão do motivo B')

      // Enquanto modal está aberto, jogador atualiza concorrentemente para motivoB
      const concurrentResp = await playerApi.put('/me/unavailability', {
        data: { reason: motivoB },
      })
      expect(concurrentResp.status()).toBe(200)

      // 1ª tentativa do staff: PATCH retorna 409, modal permanece aberto com alerta e atualiza para motivoB
      const conflictResponsePromise = page.waitForResponse(
        (res) => res.request().method() === 'PATCH' && /\/roster\/[^/]+\/status$/.test(res.url()),
      )
      await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
      const conflictResponse = await conflictResponsePromise
      expect(conflictResponse.status()).toBe(409)

      await expect(editDialog).toBeVisible()
      await expect(editDialog.getByRole('alert')).toContainText(/atualizou o motivo/i)
      await expect(editDialog).toContainText(motivoB)
      await expect(editDialog).not.toContainText(motivoA)

      // 2ª tentativa após revisar motivoB: PATCH retorna 200 e persiste no /elenco
      const successResponsePromise = page.waitForResponse(
        (res) => res.request().method() === 'PATCH' && /\/roster\/[^/]+\/status$/.test(res.url()),
      )
      await editDialog.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
      const successResponse = await successResponsePromise
      expect(successResponse.status()).toBe(200)

      await expect(editDialog).toHaveCount(0)
      await expect(
        playerRow.getByText('Indisponível (Justificada)', { exact: true }),
      ).toBeVisible()
      await expect(playerRow).toContainText(motivoB)
      await expect(playerRow).toContainText('Validado após revisão do motivo B')

      // Confirma persistência após reload de /elenco
      await page.reload()
      await page.getByLabel('Buscar jogador').fill(tag)
      await expect(
        playerRow.getByText('Indisponível (Justificada)', { exact: true }),
      ).toBeVisible()
      await expect(playerRow).toContainText(motivoB)
    } finally {
      await playerApi.dispose()
    }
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
    await expect(desktopSidebar.getByRole('link', { name: 'Elenco', exact: true })).toHaveCount(0)
    await expect(desktopSidebar.getByText('TIME', { exact: true })).toHaveCount(0)
    await expect(desktopSidebar.getByRole('link', { name: 'Playbook', exact: true })).toBeVisible()
    await expect(desktopSidebar.getByRole('link', { name: 'Perfil', exact: true })).toBeVisible()

    // Mobile 390×844
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(mobileFooter).toBeVisible()
    await expect(desktopSidebar).toBeHidden()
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

  test('staff vê Elenco na sidebar desktop (1440×960) e no footer mobile (390×844)', async ({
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
    await expect(desktopSidebar.getByRole('link', { name: 'Elenco', exact: true })).toBeVisible()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(mobileFooter).toBeVisible()
    const elencoMobileLink = mobileFooter.getByRole('link', { name: 'Elenco', exact: true })
    await expect(elencoMobileLink).toBeVisible()
    await expect(elencoMobileLink).toHaveAttribute('aria-label', 'Elenco')
    await expect(mobileFooter.getByRole('link')).toHaveCount(6)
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

    for (const label of ['Home', 'Evento', 'Playbook', 'Jogo', 'Elenco', 'Perfil']) {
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

    // Posições cadastradas (nascem pendentes até validação do staff)
    await expect(mainCard.getByText('QB — Aguardando validação')).toBeVisible()
    await expect(mainCard.getByText('LB — Aguardando validação')).toBeVisible()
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
    await expect(page.getByRole('button', { name: /alterar status/i })).toHaveCount(0)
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

    const callout = page.getByRole('note')
    await expect(callout).toBeVisible()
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
    await expect(page.getByRole('note')).toHaveCount(0)
    await expect(mainCard.getByText('WR — Aguardando validação')).toBeVisible()
    await expect(mainCard.getByText('CB — Aguardando validação')).toBeVisible()

    // Persistência após reload
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(page.getByRole('note')).toHaveCount(0)
    await expect(mainCard.getByText('WR — Aguardando validação')).toBeVisible()
    await expect(mainCard.getByText('CB — Aguardando validação')).toBeVisible()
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
  test('acessa Aparência no desktop (1440×960) e no mobile (390×844) com exatamente Light, Sistema e Dark', async ({
    page,
    jogador,
  }) => {
    // Desktop 1440×960: AccountSubSidebar com tablist Seções do Perfil
    await page.setViewportSize({ width: 1440, height: 960 })
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const desktopSubNav = page.getByRole('complementary', { name: 'Sub-navegação de conta' })
    const openMenuButton = page.getByRole('button', { name: 'Abrir menu da conta', exact: true })
    await expect(desktopSubNav).toBeVisible()
    await expect(openMenuButton).toBeHidden()

    await desktopSubNav.getByRole('tab', { name: 'Aparência', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Aparência', exact: true })).toBeVisible()

    const radioGroup = page.getByRole('radiogroup', { name: 'Modo de cor' })
    await expect(radioGroup.getByRole('radio')).toHaveCount(3)
    await expect(radioGroup.getByRole('radio')).toHaveText(['Light', 'Sistema', 'Dark'])
    await expect(page.getByText(/do sistema/i)).toHaveCount(0)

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

    await openMenuButton.click()
    await expect(mobileMenu).toBeVisible()
    await expect(mobileMenu).toHaveAttribute('data-state', 'open')
    await mobileMenu.getByRole('button', { name: /^Aparência\b/ }).click()
    await expect(mobileMenuSlot).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Aparência', exact: true })).toBeVisible()
    await expect(radioGroup.getByRole('radio')).toHaveCount(3)
    await expect(radioGroup.getByRole('radio')).toHaveText(['Light', 'Sistema', 'Dark'])
    await expect(page.getByText(/do sistema/i)).toHaveCount(0)
  })

  test('seleciona Dark, altera cores do clube, persiste após reload e restaura padrão', async ({
    page,
    jogador,
  }) => {
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    await openProfileSection(page, 'aparencia')

    const radioGroup = page.getByRole('radiogroup', { name: 'Modo de cor' })
    await expect(radioGroup.getByRole('radio')).toHaveText(['Light', 'Sistema', 'Dark'])
    await expect(page.getByText(/do sistema/i)).toHaveCount(0)

    const darkRadio = radioGroup.getByRole('radio', { name: 'Dark', exact: true })
    const systemRadio = radioGroup.getByRole('radio', { name: 'Sistema', exact: true })
    await expect(systemRadio).toHaveAttribute('aria-checked', 'true')

    await darkRadio.click()
    await expect(darkRadio).toHaveAttribute('aria-checked', 'true')

    // Altera Cor Primária via color picker e Cor Secundária via input HEX
    const primaryPicker = page.getByLabel('Selecionar Cor Primária')
    const primaryHex = page.getByLabel('Cor Primária HEX')
    const secondaryPicker = page.getByLabel('Selecionar Cor Secundária')
    const secondaryHex = page.getByLabel('Cor Secundária HEX')

    await primaryPicker.fill('#123456')
    await expect(primaryHex).toHaveValue('#123456')

    await secondaryHex.fill('#F59E0B')
    await expect(secondaryPicker).toHaveValue('#f59e0b')

    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'Preferências de aparência salvas.' }),
    ).toBeVisible()

    const applied = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      primary: document.documentElement.style.getPropertyValue('--club-primary').trim(),
      secondary: document.documentElement.style.getPropertyValue('--club-secondary').trim(),
    }))
    expect(applied).toEqual({
      theme: 'dark',
      primary: '#123456',
      secondary: '#F59E0B',
    })

    // Recarrega e confirma persistência do tema Dark e das custom properties
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const afterReload = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      primary: document.documentElement.style.getPropertyValue('--club-primary').trim(),
      secondary: document.documentElement.style.getPropertyValue('--club-secondary').trim(),
    }))
    expect(afterReload).toEqual({
      theme: 'dark',
      primary: '#123456',
      secondary: '#F59E0B',
    })

    // Abre Aparência novamente e clica em Restaurar padrão + Guardar
    await openProfileSection(page, 'aparencia')
    await expect(darkRadio).toHaveAttribute('aria-checked', 'true')
    await expect(primaryHex).toHaveValue('#123456')
    await expect(secondaryHex).toHaveValue('#F59E0B')

    await page.getByRole('button', { name: 'Restaurar padrão', exact: true }).click()
    await expect(systemRadio).toHaveAttribute('aria-checked', 'true')
    await expect(primaryHex).toHaveValue('#0F2D52')
    await expect(secondaryHex).toHaveValue('#EAB308')

    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'Preferências de aparência salvas.' }),
    ).toBeVisible()

    const restored = await page.evaluate(() => ({
      primary: document.documentElement.style.getPropertyValue('--club-primary').trim(),
      secondary: document.documentElement.style.getPropertyValue('--club-secondary').trim(),
    }))
    expect(restored).toEqual({
      primary: '#0F2D52',
      secondary: '#EAB308',
    })

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    const restoredAfterReload = await page.evaluate(() => ({
      primary: document.documentElement.style.getPropertyValue('--club-primary').trim(),
      secondary: document.documentElement.style.getPropertyValue('--club-secondary').trim(),
    }))
    expect(restoredAfterReload).toEqual({
      primary: '#0F2D52',
      secondary: '#EAB308',
    })
  })
})
