import { expect, type Page } from '@playwright/test'

/**
 * Navegação principal visível para o viewport atual. No celular é a barra
 * inferior; no desktop, a lateral. Elementos ocultos saem da árvore de
 * acessibilidade, então o locator devolve só a navegação que o usuário vê.
 */
export function primaryNav(page: Page) {
  return page.getByRole('navigation', { name: /Navegação principal/ })
}

/** Link da navegação principal pelo nome visível (ex.: 'Playbook'). */
export function navLink(page: Page, name: string) {
  return primaryNav(page).getByRole('link', { name, exact: true })
}

export type ProfileSectionKey = 'perfil' | 'aparencia' | 'passkeys' | 'sessao' | 'zona-de-perigo'

const PROFILE_SECTION_CONFIG: Record<
  ProfileSectionKey,
  { desktopTab: string; mobileButton: RegExp; heading: string }
> = {
  perfil: {
    desktopTab: 'Meu Perfil',
    mobileButton: /^Meu Perfil$/,
    heading: 'Meu Perfil',
  },
  aparencia: {
    desktopTab: 'Aparência',
    mobileButton: /^Aparência\b/,
    heading: 'Aparência',
  },
  passkeys: {
    desktopTab: 'Passkeys (Biometria)',
    mobileButton: /^Passkeys \(Biometria\)/,
    heading: 'Acesso rápido (Passkey)',
  },
  sessao: {
    desktopTab: 'Sessão e Privacidade',
    mobileButton: /^Sessão e Privacidade$/,
    heading: 'Sessão e Privacidade',
  },
  'zona-de-perigo': {
    desktopTab: 'Zona de Perigo',
    mobileButton: /^Zona de Perigo$/,
    heading: 'Zona de Perigo',
  },
}

/**
 * Navega para uma seção dedicada do `/perfil` pelo menu da conta do viewport
 * atual: `AccountSubSidebar` (`role="tab"`) no desktop (`>= 1024px`) ou
 * `M2-Menu` drill-down (`Abrir menu da conta`) no mobile (`< 1024px`).
 */
export async function openProfileSection(page: Page, section: ProfileSectionKey): Promise<void> {
  const config = PROFILE_SECTION_CONFIG[section]
  const viewport = page.viewportSize()

  if (viewport && viewport.width >= 1024) {
    const subSidebar = page.getByRole('complementary', { name: 'Sub-navegação de conta' })
    await expect(subSidebar).toBeVisible()
    await subSidebar.getByRole('tab', { name: config.desktopTab, exact: true }).click()
  } else {
    const mobileMenuSlot = page.locator('[data-slot="profile-mobile-menu"]')
    await expect(mobileMenuSlot).toHaveCount(0)

    await page.getByRole('button', { name: 'Abrir menu da conta', exact: true }).click()
    const mobileMenu = page.getByRole('navigation', { name: 'Menu da conta' })
    await expect(mobileMenu).toBeVisible()
    await expect(mobileMenu).toHaveAttribute('data-state', 'open')
    await mobileMenu.getByRole('button', { name: config.mobileButton }).click()
    await expect(mobileMenuSlot).toHaveCount(0)
  }

  await expect(page.getByRole('heading', { name: config.heading, exact: true })).toBeVisible()
}
