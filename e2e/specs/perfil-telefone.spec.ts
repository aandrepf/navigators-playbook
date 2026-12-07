import { mkdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import type { Locator, Page, TestInfo } from '@playwright/test'
import { apiAs, type Account } from '../support/accounts'
import { expect, openAs, test } from '../support/fixtures'
import { openProfileSection } from '../support/shell'

const HEAD_COACH_PHONE_LOCK = path.join(
  process.cwd(),
  'e2e',
  '.runtime',
  'headcoach-phone.lock',
)

const FLAG_EMOJI_RE = /[\u{1F1E6}-\u{1F1FF}]/u

async function acquireHeadCoachPhoneLock(): Promise<void> {
  await mkdir(path.dirname(HEAD_COACH_PHONE_LOCK), { recursive: true })
  const deadline = Date.now() + 25_000
  while (Date.now() < deadline) {
    try {
      await mkdir(HEAD_COACH_PHONE_LOCK)
      return
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code !== 'EEXIST') {
        throw err
      }
      try {
        const info = await stat(HEAD_COACH_PHONE_LOCK)
        if (Date.now() - info.mtimeMs > 60_000) {
          await rm(HEAD_COACH_PHONE_LOCK, { recursive: true, force: true })
          continue
        }
      } catch {
        // Lock já foi liberado entre tentativas.
      }
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  throw new Error('Timeout aguardando lock de telefone do Head Coach')
}

async function releaseHeadCoachPhoneLock(): Promise<void> {
  await rm(HEAD_COACH_PHONE_LOCK, { recursive: true, force: true })
}

async function setPhoneViaApi(account: Account, phone: string | null): Promise<void> {
  const api = await apiAs(account)
  try {
    const response = await api.put('/me/phone', { data: { phone } })
    expect(response.status(), `PUT /me/phone (${String(phone)}) deve responder 200`).toBe(200)
  } finally {
    await api.dispose()
  }
}

async function getPhoneViaApi(account: Account): Promise<string | null> {
  const api = await apiAs(account)
  try {
    const response = await api.get('/auth/session')
    expect(response.status()).toBe(200)
    const { user } = (await response.json()) as { user: { phone: string | null } }
    return user.phone
  } finally {
    await api.dispose()
  }
}

async function captureEvidenceIfEnabled(
  page: Page,
  testInfo: TestInfo,
  projectName: 'desktop-chromium' | 'mobile-chromium',
  filename: string,
): Promise<void> {
  const dir = process.env.E2E_PHONE_EVIDENCE_DIR
  if (!dir || testInfo.project.name !== projectName) {
    return
  }
  await mkdir(dir, { recursive: true })
  await page.evaluate(async () => {
    window.scrollTo(0, 0)
    await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})))
  })
  await page.screenshot({
    path: path.join(dir, filename),
    fullPage: false,
    animations: 'disabled',
  })
}

async function expectVectorFlag(container: Locator, flagCode: string): Promise<void> {
  const flagSlot = container.locator(`[data-slot="flag-icon"][data-flag="${flagCode}"]`)
  await expect(flagSlot).toBeVisible()
  await expect(flagSlot.locator('svg')).toBeVisible()
}

function parseRgb(color: string): [number, number, number] {
  const match = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/.exec(color)
  if (!match) {
    throw new Error(`Cor RGB inesperada: ${color}`)
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

function isTransparentColor(color: string): boolean {
  if (color === 'transparent') {
    return true
  }
  const rgbaMatch = /rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([0-9.]+)\s*\)/.exec(color)
  return Boolean(rgbaMatch && Number(rgbaMatch[1]) === 0)
}

function rgbLuminance255(color: string): number {
  const [r, g, b] = parseRgb(color)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function wcagRelativeLuminance(color: string): number {
  const [r, g, b] = parseRgb(color).map((channel) => {
    const srgb = channel / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function wcagContrastRatio(bg: string, fg: string): number {
  const l1 = wcagRelativeLuminance(bg)
  const l2 = wcagRelativeLuminance(fg)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

async function getEffectiveStyles(locator: Locator): Promise<{ bg: string; fg: string }> {
  return locator.evaluate((el) => {
    const fg = getComputedStyle(el).color
    let current: HTMLElement | null = el as HTMLElement
    let bg = getComputedStyle(el).backgroundColor
    while (current) {
      const candidate = getComputedStyle(current).backgroundColor
      const rgbaMatch = /rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([0-9.]+)\s*\)/.exec(candidate)
      const isTransparent =
        candidate === 'transparent' || Boolean(rgbaMatch && Number(rgbaMatch[1]) === 0)
      if (!isTransparent) {
        bg = candidate
        break
      }
      current = current.parentElement
    }
    return { bg, fg }
  })
}

async function expectDarkControlContrast(
  locator: Locator,
  label: string,
  options: { requireDarkBg: boolean },
): Promise<void> {
  await expect(locator, `${label} deve estar visível`).toBeVisible()
  const styles = await getEffectiveStyles(locator)

  expect(isTransparentColor(styles.bg), `${label} deve ter fundo efetivo resolvido`).toBe(false)
  expect(styles.bg, `${label} não pode ter fundo branco lavado no Dark Mode`).not.toBe(
    'rgb(255, 255, 255)',
  )
  if (options.requireDarkBg) {
    expect(
      rgbLuminance255(styles.bg),
      `${label} deve ter fundo escuro no Dark Mode (recebido: ${styles.bg})`,
    ).toBeLessThan(120)
    expect(
      rgbLuminance255(styles.fg),
      `${label} deve ter texto claro no Dark Mode (recebido: ${styles.fg})`,
    ).toBeGreaterThan(140)
  }

  const ratio = wcagContrastRatio(styles.bg, styles.fg)
  expect(
    ratio,
    `${label} deve manter contraste legível no Dark Mode (bg=${styles.bg}, fg=${styles.fg}, ratio=${ratio.toFixed(2)})`,
  ).toBeGreaterThanOrEqual(4.5)
}

async function expectHorizontalSingleRow(
  prefixTrigger: Locator,
  phoneInput: Locator,
  saveButton: Locator,
): Promise<void> {
  const [prefixBox, inputBox, saveBox] = await Promise.all([
    prefixTrigger.boundingBox(),
    phoneInput.boundingBox(),
    saveButton.boundingBox(),
  ])
  expect(prefixBox, 'prefixo deve ter boundingBox').not.toBeNull()
  expect(inputBox, 'input de telefone deve ter boundingBox').not.toBeNull()
  expect(saveBox, 'botão salvar deve ter boundingBox').not.toBeNull()

  expect(Math.abs(prefixBox!.y - inputBox!.y)).toBeLessThanOrEqual(8)
  expect(Math.abs(inputBox!.y - saveBox!.y)).toBeLessThanOrEqual(8)
  expect(prefixBox!.x + prefixBox!.width).toBeLessThanOrEqual(inputBox!.x + 1)
  expect(inputBox!.x + inputBox!.width).toBeLessThanOrEqual(saveBox!.x + 1)
}

async function expectMobileStackedLayout(page: Page, expectedWidth: number): Promise<void> {
  const row = page.locator('.profile-phone-row')
  const prefixTrigger = page.locator('#profile-phone-prefix')
  const phoneInput = page.locator('#profile-phone-number')
  const saveButton = page.locator('.profile-phone-save-btn')

  const [rowBox, prefixBox, inputBox, saveBox] = await Promise.all([
    row.boundingBox(),
    prefixTrigger.boundingBox(),
    phoneInput.boundingBox(),
    saveButton.boundingBox(),
  ])
  expect(rowBox).not.toBeNull()
  expect(prefixBox).not.toBeNull()
  expect(inputBox).not.toBeNull()
  expect(saveBox).not.toBeNull()

  // Linha 1: prefixo + input lado a lado
  expect(Math.abs(prefixBox!.y - inputBox!.y)).toBeLessThanOrEqual(8)
  expect(prefixBox!.x + prefixBox!.width).toBeLessThanOrEqual(inputBox!.x + 1)

  // Linha 2: botão "Salvar contacto telefónico" abaixo e em largura total
  const firstRowBottom = Math.max(prefixBox!.y + prefixBox!.height, inputBox!.y + inputBox!.height)
  expect(saveBox!.y).toBeGreaterThanOrEqual(firstRowBottom - 1)
  expect(Math.abs(saveBox!.width - rowBox!.width)).toBeLessThanOrEqual(2)

  // Sem overflow horizontal e controles dentro do viewport
  expect(prefixBox!.x).toBeGreaterThanOrEqual(0)
  expect(inputBox!.x + inputBox!.width).toBeLessThanOrEqual(expectedWidth + 1)
  expect(saveBox!.x + saveBox!.width).toBeLessThanOrEqual(expectedWidth + 1)

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)
}

test.describe('Campo Telefone em Meu Perfil', () => {
  test('Head Coach (Staff) abre lista completa (> 200 países) com busca, seleciona Brasil, salva e persiste no Postgres', async ({
    page,
    headCoach,
  }, testInfo) => {
    await acquireHeadCoachPhoneLock()
    try {
      await setPhoneViaApi(headCoach, null)

      await page.setViewportSize({ width: 1440, height: 900 })
      await openAs(page, headCoach, '/perfil')
      await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
      await expect(page.getByText('Dados no elenco', { exact: true })).toBeVisible()

      const phoneLabel = page.locator('label[for="profile-phone-number"]')
      const prefixTrigger = page.locator('#profile-phone-prefix')
      const phoneInput = page.locator('#profile-phone-number')
      const saveButton = page.getByRole('button', {
        name: 'Salvar contacto telefónico',
        exact: true,
      })

      await expect(phoneLabel).toHaveText('Telefone')
      await expect(prefixTrigger).toBeVisible()
      await expect(prefixTrigger).toContainText('+351')
      await expectVectorFlag(prefixTrigger, 'pt')
      await expect(phoneInput).toHaveValue('')
      await expect(saveButton).toBeVisible()

      // Desktop 1440×900: prefixo + input + botão na mesma linha horizontal
      await expectHorizontalSingleRow(prefixTrigger, phoneInput, saveButton)
      await captureEvidenceIfEnabled(
        page,
        testInfo,
        'desktop-chromium',
        'web-perfil-phone-staff-desktop-light.png',
      )

      // Abre dropdown buscável: > 200 países, Portugal em primeiro e busca auto-focada
      await prefixTrigger.click()
      await expect(prefixTrigger).toHaveAttribute('aria-expanded', 'true')

      const menu = page.locator('.phone-country-select__menu')
      const searchInput = page.locator('input[aria-label="Buscar país ou prefixo"]')
      const listbox = page.locator('#profile-phone-prefix-listbox')
      await expect(menu).toBeVisible()
      await expect(searchInput).toBeVisible()
      await expect(searchInput).toBeFocused()
      await expect(listbox).toBeVisible()

      const options = listbox.getByRole('option')
      const optionCount = await options.count()
      expect(optionCount).toBeGreaterThan(200)
      expect(await listbox.locator('[data-slot="flag-icon"] svg').count()).toBe(optionCount)

      // Portugal (+351) em primeiro lugar
      const firstOption = options.first()
      await expect(firstOption).toHaveAttribute('data-value', 'PT')
      await expect(firstOption).toContainText('Portugal')
      await expect(firstOption).toContainText('+351')
      await expectVectorFlag(firstOption, 'pt')

      const listboxText = (await listbox.textContent()) ?? ''
      expect(FLAG_EMOJI_RE.test(listboxText), 'dropdown não deve usar emojis de bandeira').toBe(
        false,
      )

      await captureEvidenceIfEnabled(
        page,
        testInfo,
        'desktop-chromium',
        'web-perfil-phone-dropdown-light.png',
      )

      // Busca por prefixo "+55" e seleciona Brasil ([data-value="BR"])
      await searchInput.fill('+55')
      const brazilOption = listbox.locator('[role="option"][data-value="BR"]')
      await expect(brazilOption).toBeVisible()
      await expect(brazilOption).toContainText('Brasil')
      await expect(brazilOption).toContainText('+55')
      await expectVectorFlag(brazilOption, 'br')
      await brazilOption.click()

      await expect(listbox).toHaveCount(0)
      await expect(prefixTrigger).toContainText('+55')
      await expectVectorFlag(prefixTrigger, 'br')

      // Preenche número e salva
      await phoneInput.fill('11 98765-4321')
      await saveButton.click()

      const statusAlert = page.locator('.profile-phone-field [data-slot="alert"][role="status"]')
      await expect(statusAlert).toBeVisible()
      await expect(statusAlert).toContainText('Contacto telefónico salvo com sucesso.')

      // Reload valida persistência real no Postgres
      await page.reload()
      await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
      await expect(prefixTrigger).toContainText('+55')
      await expectVectorFlag(prefixTrigger, 'br')
      await expect(phoneInput).toHaveValue('11 98765-4321')
      expect(await getPhoneViaApi(headCoach)).toBe('+55 11 98765-4321')
    } finally {
      await setPhoneViaApi(headCoach, null)
      await releaseHeadCoachPhoneLock()
    }
  })

  test('Busca sem acentos ("japao"), por prefixo ("+81"), estado vazio e persistência no Postgres', async ({
    page,
    jogador,
  }) => {
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const prefixTrigger = page.locator('#profile-phone-prefix')
    const phoneInput = page.locator('#profile-phone-number')
    const saveButton = page.getByRole('button', {
      name: 'Salvar contacto telefónico',
      exact: true,
    })

    await prefixTrigger.click()
    const searchInput = page.locator('input[aria-label="Buscar país ou prefixo"]')
    const listbox = page.locator('#profile-phone-prefix-listbox')
    await expect(searchInput).toBeFocused()
    expect(await listbox.getByRole('option').count()).toBeGreaterThan(200)
    await expect(listbox.getByRole('option').first()).toHaveAttribute('data-value', 'PT')

    // 1. Estado vazio na busca
    await searchInput.fill('xyz-inexistente')
    await expect(listbox.getByRole('option')).toHaveCount(0)
    await expect(listbox.locator('.phone-country-select__empty')).toHaveText(
      'Nenhum país encontrado',
    )

    // 2. Busca por prefixo "+81"
    await searchInput.fill('+81')
    const japanOption = listbox.locator('[role="option"][data-value="JP"]')
    await expect(japanOption).toBeVisible()
    await expect(japanOption).toContainText('Japão')
    await expect(japanOption).toContainText('+81')

    // 3. Busca sem acentos "japao" filtra para Japão (+81) com bandeira jp
    await searchInput.fill('japao')
    await expect(listbox.getByRole('option')).toHaveCount(1)
    await expect(japanOption).toBeVisible()
    await expect(japanOption).toContainText('Japão')
    await expect(japanOption).toContainText('+81')
    await expectVectorFlag(japanOption, 'jp')
    await japanOption.click()

    await expect(listbox).toHaveCount(0)
    await expect(prefixTrigger).toContainText('+81')
    await expectVectorFlag(prefixTrigger, 'jp')

    // 4. Salvar "90 1234 5678", recarregar e confirmar persistência real no Postgres
    await phoneInput.fill('90 1234 5678')
    await saveButton.click()

    const statusAlert = page.locator('.profile-phone-field [data-slot="alert"][role="status"]')
    await expect(statusAlert).toBeVisible()
    await expect(statusAlert).toContainText('Contacto telefónico salvo com sucesso.')

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(prefixTrigger).toContainText('+81')
    await expectVectorFlag(prefixTrigger, 'jp')
    await expect(phoneInput).toHaveValue('90 1234 5678')
    expect(await getPhoneViaApi(jogador)).toBe('+81 90 1234 5678')

    // 5. Restaura estado limpo ao final
    await phoneInput.fill('')
    await saveButton.click()
    await expect(statusAlert).toContainText('Contacto telefónico removido.')
    await page.reload()
    await expect(phoneInput).toHaveValue('')
    await expect(prefixTrigger).toContainText('+351')
    await expectVectorFlag(prefixTrigger, 'pt')
    expect(await getPhoneViaApi(jogador)).toBeNull()
  })

  test('Jogador valida erros de entrada, salva número português, persiste e remove telefone', async ({
    page,
    jogador,
  }) => {
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const prefixTrigger = page.locator('#profile-phone-prefix')
    const phoneInput = page.locator('#profile-phone-number')
    const saveButton = page.getByRole('button', {
      name: 'Salvar contacto telefónico',
      exact: true,
    })

    // Estado inicial: +351 com bandeira PT e input vazio
    await expect(prefixTrigger).toContainText('+351')
    await expectVectorFlag(prefixTrigger, 'pt')
    await expect(phoneInput).toHaveValue('')

    // 1. Campo vazio (sem telefone salvo) exibe Alert de erro e não persiste
    await saveButton.click()
    const errorAlert = page.locator('.profile-phone-field [data-slot="alert"][role="alert"]')
    await expect(errorAlert).toBeVisible()
    await expect(phoneInput).toHaveAttribute('aria-invalid', 'true')
    expect(await getPhoneViaApi(jogador)).toBeNull()

    // 2. Entrada alfabética ("abc") exibe Alert de erro
    await phoneInput.fill('abc')
    await saveButton.click()
    await expect(errorAlert).toBeVisible()
    await expect(phoneInput).toHaveAttribute('aria-invalid', 'true')
    expect(await getPhoneViaApi(jogador)).toBeNull()

    // 3. Entrada curta inválida ("12") exibe Alert de erro
    await phoneInput.fill('12')
    await saveButton.click()
    await expect(errorAlert).toBeVisible()
    await expect(phoneInput).toHaveAttribute('aria-invalid', 'true')
    expect(await getPhoneViaApi(jogador)).toBeNull()

    // 4. Número português válido salva e persiste após reload
    await phoneInput.fill('912 345 678')
    await saveButton.click()
    const statusAlert = page.locator('.profile-phone-field [data-slot="alert"][role="status"]')
    await expect(statusAlert).toBeVisible()
    await expect(statusAlert).toContainText('Contacto telefónico salvo com sucesso.')

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(prefixTrigger).toContainText('+351')
    await expectVectorFlag(prefixTrigger, 'pt')
    await expect(phoneInput).toHaveValue('912 345 678')
    expect(await getPhoneViaApi(jogador)).toBe('+351 912 345 678')

    // 5. Limpar input e salvar remove telefone e restaura estado padrão após reload
    await phoneInput.fill('')
    await saveButton.click()
    await expect(statusAlert).toBeVisible()
    await expect(statusAlert).toContainText('Contacto telefónico removido.')

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()
    await expect(phoneInput).toHaveValue('')
    await expect(prefixTrigger).toContainText('+351')
    await expectVectorFlag(prefixTrigger, 'pt')
    expect(await getPhoneViaApi(jogador)).toBeNull()
  })

  test('Dark Mode (menu e campo de busca), Mobile (390×844 e 320px) e Extra grande (19px) mantêm contraste e zero overflow', async ({
    page,
    jogador,
  }, testInfo) => {
    await setPhoneViaApi(jogador, '+351 912 345 678')

    // 1. Desktop 1440×900: linha horizontal + Dark Mode
    await page.setViewportSize({ width: 1440, height: 900 })
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const prefixTrigger = page.locator('#profile-phone-prefix')
    const phoneInput = page.locator('#profile-phone-number')
    const saveButton = page.locator('.profile-phone-save-btn')

    await expect(prefixTrigger).toContainText('+351')
    await expectVectorFlag(prefixTrigger, 'pt')
    await expect(phoneInput).toHaveValue('912 345 678')
    await expectHorizontalSingleRow(prefixTrigger, phoneInput, saveButton)

    // Ativa Dark Mode via UI em Aparência
    await openProfileSection(page, 'aparencia')
    await page.getByRole('radio', { name: 'Dark', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await openProfileSection(page, 'perfil')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(phoneInput).toHaveValue('912 345 678')

    await captureEvidenceIfEnabled(
      page,
      testInfo,
      'desktop-chromium',
      'web-perfil-phone-jogador-desktop-dark.png',
    )

    // Valida estilos computados em Dark Mode sem fundos brancos lavados nem baixo contraste
    await expectDarkControlContrast(prefixTrigger, '#profile-phone-prefix', { requireDarkBg: true })
    await expectDarkControlContrast(phoneInput, '#profile-phone-number', { requireDarkBg: true })
    await expectDarkControlContrast(saveButton, '.profile-phone-save-btn', { requireDarkBg: false })

    // Abre menu buscável no Dark Mode e valida .phone-country-select__menu e .phone-country-select__search
    await prefixTrigger.click()
    const menu = page.locator('.phone-country-select__menu')
    const searchWrap = page.locator('.phone-country-select__search-wrap')
    const searchInput = page.locator('.phone-country-select__search')
    const listbox = page.locator('#profile-phone-prefix-listbox')

    await expect(menu).toBeVisible()
    await expect(searchInput).toBeFocused()
    await expectDarkControlContrast(menu, '.phone-country-select__menu', { requireDarkBg: true })
    await expectDarkControlContrast(searchWrap, '.phone-country-select__search-wrap', {
      requireDarkBg: true,
    })
    await expectDarkControlContrast(searchInput, '.phone-country-select__search', {
      requireDarkBg: true,
    })

    // Verifica opção do listbox no Dark Mode (não selecionada + selecionada)
    await expectDarkControlContrast(
      listbox.locator('[role="option"][data-value="BR"]'),
      'opção Brasil no Dark Mode',
      { requireDarkBg: true },
    )

    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)

    // 2. Mobile 390×844 Light Mode: layout empilhado equivalente ao Figma M2
    await openProfileSection(page, 'aparencia')
    await page.getByRole('radio', { name: 'Light', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await openProfileSection(page, 'perfil')

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(phoneInput).toBeVisible()
    await expectMobileStackedLayout(page, 390)

    await captureEvidenceIfEnabled(
      page,
      testInfo,
      'mobile-chromium',
      'web-perfil-phone-mobile-light.png',
    )

    // 3. Tamanho de texto Extra grande (19px) em 390×844 e 320px sem overflow horizontal
    await openProfileSection(page, 'aparencia')
    await page
      .getByRole('radiogroup', { name: 'Tamanho do texto' })
      .getByRole('radio', { name: 'Tamanho do texto: Extra grande', exact: true })
      .click()
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'xlarge')
    await openProfileSection(page, 'perfil')

    const rootFontSize = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)
    expect(rootFontSize).toBe('19px')

    await page.setViewportSize({ width: 390, height: 844 })
    await expectMobileStackedLayout(page, 390)

    await page.setViewportSize({ width: 320, height: 844 })
    await expectMobileStackedLayout(page, 320)
  })
})
