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
