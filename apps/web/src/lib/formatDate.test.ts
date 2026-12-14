import { describe, expect, it } from 'vitest'
import {
  TEAM_TIMEZONE,
  formatDateTimeInTeamTimezone,
  formatReturnDate,
  todayInTeamTimezone,
} from './formatDate'

describe('formatDate (Europe/Lisbon)', () => {
  it('uses Europe/Lisbon as TEAM_TIMEZONE', () => {
    expect(TEAM_TIMEZONE).toBe('Europe/Lisbon')
  })

  it('computes todayInTeamTimezone in WET (winter, UTC+0) and WEST (summer, UTC+1)', () => {
    expect(todayInTeamTimezone(new Date('2026-12-14T23:30:00Z'))).toBe('2026-12-14')
    expect(todayInTeamTimezone(new Date('2026-07-15T23:30:00Z'))).toBe('2026-07-16')
  })

  it('formats date and time in Europe/Lisbon for winter (WET) and summer (WEST)', () => {
    expect(formatDateTimeInTeamTimezone('2026-12-14T11:30:00Z')).toBe('14/12/2026 às 11:30')
    expect(formatDateTimeInTeamTimezone('2026-07-15T23:30:00Z')).toBe('16/07/2026 às 00:30')
  })

  it('returns the original string if date is invalid', () => {
    expect(formatDateTimeInTeamTimezone('data-invalida')).toBe('data-invalida')
  })

  it('formats return dates as DD/MM/AAAA', () => {
    expect(formatReturnDate('2026-12-15T00:00:00.000Z')).toBe('15/12/2026')
    expect(formatReturnDate(null)).toBeUndefined()
  })
})
