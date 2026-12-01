import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AppearanceContext,
  DEFAULT_APPEARANCE,
  applyAppearanceToDocument,
  getSystemTheme,
  isValidHexColor,
  loadAppearancePreferences,
  normalizeHexColor,
  persistAppearancePreferences,
  resolveThemeMode,
  type AppearancePreferences,
  type ResolvedTheme,
} from './useAppearance'

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<AppearancePreferences>(() =>
    loadAppearancePreferences(),
  )
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme())

  const resolvedTheme = resolveThemeMode(preferences.themeMode, systemTheme)

  useEffect(() => {
    applyAppearanceToDocument(preferences, resolvedTheme)
  }, [preferences, resolvedTheme])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange)
      return () => {
        mediaQuery.removeEventListener('change', handleChange)
      }
    }

    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange)
      return () => {
        mediaQuery.removeListener(handleChange)
      }
    }

    return undefined
  }, [])

  const saveAppearance = useCallback(
    (next: AppearancePreferences) => {
      if (!isValidHexColor(next.clubPrimary) || !isValidHexColor(next.clubSecondary)) {
        throw new Error('Informe uma cor hexadecimal válida no formato #RRGGBB.')
      }

      const normalized: AppearancePreferences = {
        themeMode: next.themeMode,
        clubPrimary: normalizeHexColor(next.clubPrimary),
        clubSecondary: normalizeHexColor(next.clubSecondary),
      }

      persistAppearancePreferences(normalized)
      setPreferences(normalized)
      applyAppearanceToDocument(normalized, resolveThemeMode(normalized.themeMode, systemTheme))
      return normalized
    },
    [systemTheme],
  )

  const resetAppearance = useCallback(() => {
    persistAppearancePreferences(DEFAULT_APPEARANCE)
    setPreferences(DEFAULT_APPEARANCE)
    applyAppearanceToDocument(
      DEFAULT_APPEARANCE,
      resolveThemeMode(DEFAULT_APPEARANCE.themeMode, systemTheme),
    )
    return DEFAULT_APPEARANCE
  }, [systemTheme])

  const value = useMemo(
    () => ({
      preferences,
      resolvedTheme,
      saveAppearance,
      resetAppearance,
    }),
    [preferences, resolvedTheme, saveAppearance, resetAppearance],
  )

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}
