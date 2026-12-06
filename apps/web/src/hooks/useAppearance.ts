import { createContext, useContext } from 'react'

export type ThemeMode = 'light' | 'system' | 'dark'
export type TextSize = 'compact' | 'normal' | 'large' | 'xlarge'
export type ResolvedTheme = 'light' | 'dark'

export interface AppearancePreferences {
  themeMode: ThemeMode
  textSize: TextSize
  clubPrimary: string
  clubSecondary: string
}

export interface AppearanceContextValue {
  preferences: AppearancePreferences
  resolvedTheme: ResolvedTheme
  updateAppearance: (patch: Partial<AppearancePreferences>) => AppearancePreferences
  saveAppearance: (prefs: AppearancePreferences) => AppearancePreferences
  resetAppearance: () => AppearancePreferences
}

export const APPEARANCE_STORAGE_KEY = 'navs.appearance.v1'
export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  themeMode: 'system',
  textSize: 'normal',
  clubPrimary: '#0F2D52',
  clubSecondary: '#EAB308',
}

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_REGEX.test(value.trim())
}

export function normalizeHexColor(value: string): string {
  return value.trim().toUpperCase()
}

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'system' || value === 'dark'
}

export function isValidTextSize(value: unknown): value is TextSize {
  return value === 'compact' || value === 'normal' || value === 'large' || value === 'xlarge'
}

export function getContrastForeground(hex: string): '#FFFFFF' | '#111827' {
  const clean = hex.trim()
  if (!HEX_COLOR_REGEX.test(clean)) {
    return '#FFFFFF'
  }
  const r = Number.parseInt(clean.slice(1, 3), 16)
  const g = Number.parseInt(clean.slice(3, 5), 16)
  const b = Number.parseInt(clean.slice(5, 7), 16)

  const toLinear = (channel: number) => {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }

  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
  const contrastWhite = 1.05 / (luminance + 0.05)
  const contrastDark = (luminance + 0.05) / 0.061

  return contrastWhite >= contrastDark ? '#FFFFFF' : '#111827'
}

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function resolveThemeMode(themeMode: ThemeMode, systemTheme: ResolvedTheme): ResolvedTheme {
  return themeMode === 'system' ? systemTheme : themeMode
}

export function loadAppearancePreferences(): AppearancePreferences {
  if (typeof window === 'undefined') {
    return DEFAULT_APPEARANCE
  }

  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY)
    if (!raw) {
      return DEFAULT_APPEARANCE
    }
    const parsed = JSON.parse(raw) as Partial<AppearancePreferences> | null
    if (!parsed || typeof parsed !== 'object') {
      return DEFAULT_APPEARANCE
    }

    const themeMode = isValidThemeMode(parsed.themeMode)
      ? parsed.themeMode
      : DEFAULT_APPEARANCE.themeMode
    const textSize = isValidTextSize(parsed.textSize)
      ? parsed.textSize
      : DEFAULT_APPEARANCE.textSize
    const clubPrimary =
      typeof parsed.clubPrimary === 'string' && isValidHexColor(parsed.clubPrimary)
        ? normalizeHexColor(parsed.clubPrimary)
        : DEFAULT_APPEARANCE.clubPrimary
    const clubSecondary =
      typeof parsed.clubSecondary === 'string' && isValidHexColor(parsed.clubSecondary)
        ? normalizeHexColor(parsed.clubSecondary)
        : DEFAULT_APPEARANCE.clubSecondary

    return { themeMode, textSize, clubPrimary, clubSecondary }
  } catch {
    return DEFAULT_APPEARANCE
  }
}

export function persistAppearancePreferences(prefs: AppearancePreferences): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignora falhas de armazenamento privado/quota.
  }
}

export function applyAppearanceToDocument(
  prefs: AppearancePreferences,
  resolvedTheme: ResolvedTheme,
): void {
  if (typeof document === 'undefined') {
    return
  }
  const root = document.documentElement
  root.setAttribute('data-theme', resolvedTheme)
  if (prefs.textSize === 'normal') {
    root.removeAttribute('data-font-size')
  } else {
    root.setAttribute('data-font-size', prefs.textSize)
  }
  root.style.setProperty('--club-primary', prefs.clubPrimary)
  root.style.setProperty('--club-primary-foreground', getContrastForeground(prefs.clubPrimary))
  root.style.setProperty('--club-secondary', prefs.clubSecondary)
  root.style.setProperty('--club-secondary-foreground', getContrastForeground(prefs.clubSecondary))
}

export const AppearanceContext = createContext<AppearanceContextValue | null>(null)

export function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext)
  if (!context) {
    throw new Error('useAppearance deve ser usado dentro de AppearanceProvider')
  }
  return context
}
