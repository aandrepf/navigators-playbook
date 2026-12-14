export const TEAM_TIMEZONE = 'Europe/Lisbon'

export function todayInTeamTimezone(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TEAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970'
  const month = parts.find((part) => part.type === 'month')?.value ?? '01'
  const day = parts.find((part) => part.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

export function formatReturnDate(isoDate: string | null | undefined): string | undefined {
  if (!isoDate) {
    return undefined
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`
  }
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  const day = String(parsed.getUTCDate()).padStart(2, '0')
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0')
  const year = parsed.getUTCFullYear()
  return `${day}/${month}/${year}`
}

export function formatDateTimeInTeamTimezone(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }

  const parts = new Intl.DateTimeFormat('pt-PT', {
    timeZone: TEAM_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(parsed)

  const day = parts.find((part) => part.type === 'day')?.value ?? '01'
  const month = parts.find((part) => part.type === 'month')?.value ?? '01'
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970'
  const rawHour = parts.find((part) => part.type === 'hour')?.value ?? '00'
  const hour = rawHour === '24' ? '00' : rawHour
  const minute = parts.find((part) => part.type === 'minute')?.value ?? '00'

  return `${day}/${month}/${year} às ${hour}:${minute}`
}
