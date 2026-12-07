import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import type { Locator, Page, TestInfo } from '@playwright/test'
import { expect, openAs, test } from '../support/fixtures'
import { openProfileSection } from '../support/shell'

function parseRgb(color: string): [number, number, number] {
  const match = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/.exec(color)
  if (!match) {
    throw new Error(`Cor RGB inesperada: ${color}`)
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])]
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
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

async function expectInsideViewport(page: Page, locator: Locator, label: string): Promise<void> {
  const viewport = page.viewportSize()
  const box = await locator.boundingBox()
  expect(viewport, 'viewport deve existir').not.toBeNull()
  expect(box, `${label} deve ter boundingBox`).not.toBeNull()
  expect(box!.width, `${label} deve ter largura positiva`).toBeGreaterThan(0)
  expect(box!.height, `${label} deve ter altura positiva`).toBeGreaterThan(0)
  expect(box!.x, `${label} não deve vazar à esquerda`).toBeGreaterThanOrEqual(0)
  expect(box!.y, `${label} não deve vazar no topo`).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width, `${label} não deve vazar à direita`).toBeLessThanOrEqual(
    viewport!.width + 1,
  )
  expect(box!.y + box!.height, `${label} não deve vazar embaixo`).toBeLessThanOrEqual(
    viewport!.height + 1,
  )
}

async function expectInvoiceXpressTooltip(
  page: Page,
  options: {
    text: string
    placement: 'top' | 'bottom' | 'left' | 'right'
    theme: 'light' | 'dark'
  },
): Promise<Locator> {
  const tooltip = page.locator('[data-slot="tooltip"][role="tooltip"]')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toHaveText(options.text)
  await expect(tooltip).toHaveAttribute('data-placement', options.placement)

  const arrow = tooltip.locator('[data-slot="tooltip-arrow"]')
  await expect(arrow).toBeVisible()

  await expectInsideViewport(page, tooltip, `tooltip "${options.text}"`)
  await expectInsideViewport(page, arrow, `seta do tooltip "${options.text}"`)

  const styles = await tooltip.evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      bg: cs.backgroundColor,
      fg: cs.color,
      borderRadius: cs.borderRadius,
    }
  })

  expect(styles.borderRadius).toBe('4px')

  if (options.theme === 'light') {
    expect(styles.bg).toBe('rgb(64, 64, 64)')
    expect(styles.fg).toBe('rgb(255, 255, 255)')
  } else {
    expect(styles.bg).toBe('rgb(51, 65, 85)')
    expect(
      rgbLuminance255(styles.fg),
      `texto do tooltip no Dark Mode deve ser claro (recebido: ${styles.fg})`,
    ).toBeGreaterThan(200)
    expect(
      wcagContrastRatio(styles.bg, styles.fg),
      `contraste do tooltip no Dark Mode deve ser >= 4.5 (bg=${styles.bg}, fg=${styles.fg})`,
    ).toBeGreaterThanOrEqual(4.5)
  }

  return tooltip
}

async function prepareForScreenshot(page: Page): Promise<void> {
  await page.evaluate(async () => {
    window.scrollTo(0, 0)
    await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {})))
  })
}

async function capturePopoverEvidenceIfEnabled(
  page: Page,
  testInfo: TestInfo,
  filename: string,
): Promise<void> {
  const dir = process.env.E2E_POPOVER_EVIDENCE_DIR
  if (!dir || testInfo.project.name !== 'desktop-chromium') {
    return
  }
  await mkdir(dir, { recursive: true })
  await page.screenshot({
    path: path.join(dir, filename),
    fullPage: false,
    animations: 'disabled',
  })
}

test.describe('Popovers Tooltip estilo InvoiceXpress', () => {
  test('Aparência valida tokens Light/Dark, Tamanho do texto, Idioma Em breve desabilitado e Tema', async ({
    page,
    jogador,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    await openProfileSection(page, 'aparencia')
    await expect(page.getByRole('heading', { name: 'Aparência', exact: true })).toBeVisible()

    // Garante Light Mode explícito antes de validar tokens Light
    const themeGroup = page.getByRole('radiogroup', { name: 'Tema' })
    await themeGroup.getByRole('radio', { name: 'Light', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await prepareForScreenshot(page)

    // 1. Hover em "Tamanho do texto: Grande" no Light Mode + captura visual
    const largeTextRadio = page
      .getByRole('radiogroup', { name: 'Tamanho do texto' })
      .getByRole('radio', { name: 'Tamanho do texto: Grande', exact: true })
    await largeTextRadio.hover()
    await expectInvoiceXpressTooltip(page, {
      text: 'Tamanho do texto: Grande',
      placement: 'top',
      theme: 'light',
    })
    await capturePopoverEvidenceIfEnabled(
      page,
      testInfo,
      'web-popover-invoicexpress-desktop-light.png',
    )

    // 2. Hover no botão desabilitado "Em breve" de Idioma (PT) abre tooltip sem habilitar clique
    const languageGroup = page.getByRole('group', { name: 'Idioma' })
    const ptButton = languageGroup.getByRole('button', { name: 'PT', exact: true })
    await expect(ptButton).toBeDisabled()
    await expect(ptButton).toHaveAttribute('aria-disabled', 'true')
    const ptTooltipTrigger = languageGroup
      .locator('.ui-tooltip-trigger')
      .filter({ has: page.getByRole('button', { name: 'PT', exact: true }) })
    await ptTooltipTrigger.hover()
    await expectInvoiceXpressTooltip(page, {
      text: 'Idioma: Português (Em breve)',
      placement: 'top',
      theme: 'light',
    })
    await expect(ptButton).toBeDisabled()

    // 3. Hover em Tema (Dark) abre "Tema escuro"
    const darkRadio = themeGroup.getByRole('radio', { name: 'Dark', exact: true })
    await darkRadio.hover()
    await expectInvoiceXpressTooltip(page, {
      text: 'Tema escuro',
      placement: 'top',
      theme: 'light',
    })

    // 4. Ativa Dark Mode e valida tokens escuros (#334155 + alto contraste + seta) + captura visual
    await darkRadio.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await prepareForScreenshot(page)

    await largeTextRadio.hover()
    await expectInvoiceXpressTooltip(page, {
      text: 'Tamanho do texto: Grande',
      placement: 'top',
      theme: 'dark',
    })
    await capturePopoverEvidenceIfEnabled(
      page,
      testInfo,
      'web-popover-invoicexpress-desktop-dark.png',
    )
  })

  test('Sidebar desktop colapsada em /perfil exibe popover à direita sem title nativo e expandida em / não exibe', async ({
    page,
    jogador,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    const sidebar = page.locator('nav[data-slot="sidebar"]')
    await expect(sidebar).toBeVisible()
    await expect(sidebar).toHaveAttribute('data-collapsed', 'true')

    const homeLink = sidebar.getByRole('link', { name: 'Home', exact: true })
    await expect(homeLink).toBeVisible()
    expect(await homeLink.getAttribute('title')).toBeNull()

    await homeLink.hover()
    await expectInvoiceXpressTooltip(page, {
      text: 'Home',
      placement: 'right',
      theme: 'light',
    })

    // Navega para Home (/): sidebar expandida não deve abrir tooltip ao passar hover em Home
    await homeLink.click()
    await expect(page).toHaveURL(/\/$/)
    await expect(sidebar).toHaveAttribute('data-collapsed', 'false')

    await page.locator('main').hover({ position: { x: 24, y: 24 } })
    await expect(page.getByRole('tooltip')).toHaveCount(0)

    await sidebar.getByRole('link', { name: 'Home', exact: true }).hover()
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  })

  test('Meu Perfil exibe popover em #profile-phone-prefix (suprimido ao abrir dropdown) e WR, sem regressão em badges simples', async ({
    page,
    jogador,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openAs(page, jogador, '/perfil')
    await expect(page.getByRole('heading', { name: 'Meu Perfil', exact: true })).toBeVisible()

    // 1. Hover no seletor fechado #profile-phone-prefix abre "Portugal (+351)"
    const prefixTrigger = page.locator('#profile-phone-prefix')
    await expect(prefixTrigger).toBeVisible()
    await prefixTrigger.hover()
    await expectInvoiceXpressTooltip(page, {
      text: 'Portugal (+351)',
      placement: 'top',
      theme: 'light',
    })

    // 2. Clicar para abrir dropdown de países suprime o tooltip (0 tooltips enquanto aberto)
    await prefixTrigger.click()
    await expect(page.locator('.phone-country-select__menu')).toBeVisible()
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await prefixTrigger.hover()
    await expect(page.getByRole('tooltip')).toHaveCount(0)

    await page.keyboard.press('Escape')
    await expect(page.locator('.phone-country-select__menu')).toHaveCount(0)

    // 3. Hover no toggle de posição WR abre "WR — Wide Receiver"
    const wrButton = page.getByRole('button', { name: 'WR', exact: true })
    await expect(wrButton).toBeVisible()
    await wrButton.hover()
    await expectInvoiceXpressTooltip(page, {
      text: 'WR — Wide Receiver',
      placement: 'top',
      theme: 'light',
    })

    // 4. Badges simples ("Confirmado" e "Disponível") continuam com 0 tooltips
    const confirmadoBadge = page
      .locator('[data-slot="badge"]')
      .filter({ hasText: 'Confirmado' })
      .first()
    await expect(confirmadoBadge).toBeVisible()
    await confirmadoBadge.hover()
    await expect(page.getByRole('tooltip')).toHaveCount(0)

    const disponivelBadge = page
      .locator('.roster-status-badge')
      .filter({ hasText: 'Disponível' })
      .first()
    await expect(disponivelBadge).toBeVisible()
    await disponivelBadge.hover()
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  })
})
