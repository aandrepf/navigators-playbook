import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AppearanceProvider } from './AppearanceProvider'
import {
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE,
  applyAppearanceToDocument,
  isValidTextSize,
  loadAppearancePreferences,
  useAppearance,
} from './useAppearance'

function wrapper({ children }: { children: React.ReactNode }) {
  return <AppearanceProvider>{children}</AppearanceProvider>
}

describe('useAppearance & AppearanceProvider', () => {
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
    document.documentElement.style.removeProperty('--club-primary')
    document.documentElement.style.removeProperty('--club-secondary')
  })

  it('validates text sizes and defaults DEFAULT_APPEARANCE.textSize to normal', () => {
    expect(DEFAULT_APPEARANCE.textSize).toBe('normal')
    expect(isValidTextSize('compact')).toBe(true)
    expect(isValidTextSize('normal')).toBe(true)
    expect(isValidTextSize('large')).toBe(true)
    expect(isValidTextSize('xlarge')).toBe(true)
    expect(isValidTextSize('huge')).toBe(false)
    expect(isValidTextSize(undefined)).toBe(false)
  })

  it('loads legacy localStorage preferences without textSize by falling back to normal', () => {
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({
        themeMode: 'dark',
        clubPrimary: '#112233',
        clubSecondary: '#445566',
      }),
    )

    expect(loadAppearancePreferences()).toEqual({
      themeMode: 'dark',
      textSize: 'normal',
      clubPrimary: '#112233',
      clubSecondary: '#445566',
    })
  })

  it('falls back to normal when stored textSize is invalid', () => {
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({
        themeMode: 'light',
        textSize: 'invalid-size',
        clubPrimary: '#0F2D52',
        clubSecondary: '#EAB308',
      }),
    )

    expect(loadAppearancePreferences().textSize).toBe('normal')
  })

  it('manages html[data-font-size] when applying preferences to the document', () => {
    applyAppearanceToDocument({ ...DEFAULT_APPEARANCE, textSize: 'compact' }, 'light')
    expect(document.documentElement.getAttribute('data-font-size')).toBe('compact')

    applyAppearanceToDocument({ ...DEFAULT_APPEARANCE, textSize: 'large' }, 'light')
    expect(document.documentElement.getAttribute('data-font-size')).toBe('large')

    applyAppearanceToDocument({ ...DEFAULT_APPEARANCE, textSize: 'xlarge' }, 'dark')
    expect(document.documentElement.getAttribute('data-font-size')).toBe('xlarge')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    applyAppearanceToDocument({ ...DEFAULT_APPEARANCE, textSize: 'normal' }, 'light')
    expect(document.documentElement.hasAttribute('data-font-size')).toBe(false)
  })

  it('immediately applies, persists, and merges partial updateAppearance calls without clobbering', () => {
    const { result } = renderHook(() => useAppearance(), { wrapper })

    act(() => {
      result.current.updateAppearance({ themeMode: 'dark' })
      result.current.updateAppearance({ textSize: 'xlarge' })
      result.current.updateAppearance({ clubPrimary: '#123abc' })
    })

    expect(result.current.preferences).toEqual({
      themeMode: 'dark',
      textSize: 'xlarge',
      clubPrimary: '#123ABC',
      clubSecondary: '#EAB308',
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(document.documentElement.getAttribute('data-font-size')).toBe('xlarge')
    expect(document.documentElement.style.getPropertyValue('--club-primary')).toBe('#123ABC')

    const stored = JSON.parse(window.localStorage.getItem(APPEARANCE_STORAGE_KEY) || '{}')
    expect(stored).toEqual({
      themeMode: 'dark',
      textSize: 'xlarge',
      clubPrimary: '#123ABC',
      clubSecondary: '#EAB308',
    })
  })

  it('rejects invalid HEX in updateAppearance without overwriting saved preferences', () => {
    const { result } = renderHook(() => useAppearance(), { wrapper })

    act(() => {
      result.current.updateAppearance({ themeMode: 'light', clubPrimary: '#224466' })
    })

    expect(() => {
      act(() => {
        result.current.updateAppearance({ clubPrimary: '#ZZZZZZ' })
      })
    }).toThrow(/hexadecimal válida/i)

    expect(result.current.preferences.clubPrimary).toBe('#224466')
    const stored = JSON.parse(window.localStorage.getItem(APPEARANCE_STORAGE_KEY) || '{}')
    expect(stored.clubPrimary).toBe('#224466')
  })
})
