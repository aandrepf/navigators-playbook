import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AppearanceContext,
  DEFAULT_APPEARANCE,
  applyAppearanceToDocument,
  getSystemTheme,
  isValidHexColor,
  isValidTextSize,
  isValidThemeMode,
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
  const preferencesRef = useRef<AppearancePreferences>(preferences)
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

  const commitPreferences = useCallback(
    (next: AppearancePreferences): AppearancePreferences => {
      if (!isValidHexColor(next.clubPrimary) || !isValidHexColor(next.clubSecondary)) {
        throw new Error('Informe uma cor hexadecimal válida no formato #RRGGBB.')
      }

      const normalized: AppearancePreferences = {
        themeMode: isValidThemeMode(next.themeMode) ? next.themeMode : DEFAULT_APPEARANCE.themeMode,
        textSize: isValidTextSize(next.textSize) ? next.textSize : DEFAULT_APPEARANCE.textSize,
        clubPrimary: normalizeHexColor(next.clubPrimary),
        clubSecondary: normalizeHexColor(next.clubSecondary),
      }

      preferencesRef.current = normalized
      persistAppearancePreferences(normalized)
      setPreferences(normalized)
      applyAppearanceToDocument(normalized, resolveThemeMode(normalized.themeMode, systemTheme))
      return normalized
    },
    [systemTheme],
  )

  const updateAppearance = useCallback(
    (patch: Partial<AppearancePreferences>) => {
      return commitPreferences({
        ...preferencesRef.current,
        ...patch,
      })
    },
    [commitPreferences],
  )

  const saveAppearance = useCallback(
    (next: AppearancePreferences) => commitPreferences(next),
    [commitPreferences],
  )

  const resetAppearance = useCallback(
    () => commitPreferences(DEFAULT_APPEARANCE),
    [commitPreferences],
  )

  const value = useMemo(
    () => ({
      preferences,
      resolvedTheme,
      updateAppearance,
      saveAppearance,
      resetAppearance,
    }),
    [preferences, resolvedTheme, updateAppearance, saveAppearance, resetAppearance],
  )

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}
