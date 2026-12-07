import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js'

export type PhoneCountryCode = CountryCode

export interface PhoneCountry {
  code: PhoneCountryCode
  name: string
  dialCode: string
  placeholder: string
}

export const DEFAULT_PHONE_COUNTRY_CODE: PhoneCountryCode = 'PT'

const DEFAULT_PHONE_PLACEHOLDER = 'Número de telefone'

const LOCALIZED_PLACEHOLDERS: Partial<Record<PhoneCountryCode, string>> = {
  PT: '912 345 678',
  BR: '11 98765-4321',
  ES: '612 345 678',
  US: '202 555 0143',
  GB: '7700 900123',
  FR: '6 12 34 56 78',
}

// Em calling codes partilhados (+1, +44, etc.), prioriza o país principal quando não há desambiguação.
const PREFERRED_COUNTRY_BY_DIAL: Record<string, PhoneCountryCode> = {
  '+1': 'US',
  '+7': 'RU',
  '+39': 'IT',
  '+44': 'GB',
  '+47': 'NO',
  '+61': 'AU',
  '+212': 'MA',
  '+262': 'RE',
  '+358': 'FI',
  '+590': 'GP',
  '+599': 'CW',
}

function createRegionDisplayNames(): Intl.DisplayNames | null {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      return new Intl.DisplayNames(['pt'], { type: 'region' })
    }
  } catch {
    // Fallback para código ISO caso Intl.DisplayNames não esteja disponível.
  }
  return null
}

function resolvePortugueseRegionName(
  code: PhoneCountryCode,
  displayNames: Intl.DisplayNames | null,
): string {
  if (!displayNames) {
    return code
  }
  try {
    return displayNames.of(code) || code
  } catch {
    return code
  }
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function buildPhoneCountries(): readonly PhoneCountry[] {
  const displayNames = createRegionDisplayNames()
  const items: PhoneCountry[] = getCountries().map((code) => ({
    code,
    name: resolvePortugueseRegionName(code, displayNames),
    dialCode: `+${getCountryCallingCode(code)}`,
    placeholder: LOCALIZED_PLACEHOLDERS[code] ?? DEFAULT_PHONE_PLACEHOLDER,
  }))

  items.sort((a, b) => {
    if (a.code === DEFAULT_PHONE_COUNTRY_CODE) return -1
    if (b.code === DEFAULT_PHONE_COUNTRY_CODE) return 1
    return a.name.localeCompare(b.name, 'pt')
  })

  return items
}

export const PHONE_COUNTRIES: readonly PhoneCountry[] = buildPhoneCountries()

const COUNTRY_BY_CODE = new Map<PhoneCountryCode, PhoneCountry>(
  PHONE_COUNTRIES.map((country) => [country.code, country]),
)

const SEARCH_INDEX = PHONE_COUNTRIES.map((country) => ({
  country,
  normalizedName: normalizeSearchText(country.name),
  normalizedCode: country.code.toLowerCase(),
}))

const PRIMARY_COUNTRY_BY_DIAL = new Map<string, PhoneCountry>()
for (const country of PHONE_COUNTRIES) {
  if (!PRIMARY_COUNTRY_BY_DIAL.has(country.dialCode)) {
    const preferredCode = PREFERRED_COUNTRY_BY_DIAL[country.dialCode]
    const preferred = preferredCode ? COUNTRY_BY_CODE.get(preferredCode) : undefined
    PRIMARY_COUNTRY_BY_DIAL.set(country.dialCode, preferred ?? country)
  }
}

const UNIQUE_DIAL_ENTRIES_LONGEST_FIRST = Array.from(PRIMARY_COUNTRY_BY_DIAL.entries())
  .map(([dialCode, country]) => ({ dialCode, country }))
  .sort((a, b) => b.dialCode.length - a.dialCode.length)

export const PHONE_REGEX = /^\+[1-9][0-9\s()-]{5,28}$/
export const MAX_PHONE_LENGTH = 30
export const MIN_PHONE_DIGITS = 7
export const MAX_PHONE_DIGITS = 15

export function isPhoneCountryCode(value: string): value is PhoneCountryCode {
  return COUNTRY_BY_CODE.has(value as PhoneCountryCode)
}

export function getPhoneCountry(code: PhoneCountryCode): PhoneCountry {
  return COUNTRY_BY_CODE.get(code) ?? PHONE_COUNTRIES[0]
}

export function isValidInternationalPhone(value: string): boolean {
  const digitsCount = value.replace(/\D/g, '').length
  return (
    value.length <= MAX_PHONE_LENGTH &&
    PHONE_REGEX.test(value) &&
    digitsCount >= MIN_PHONE_DIGITS &&
    digitsCount <= MAX_PHONE_DIGITS
  )
}

export function filterPhoneCountries(query: string): readonly PhoneCountry[] {
  const normalizedQuery = normalizeSearchText(query)
  if (!normalizedQuery) {
    return PHONE_COUNTRIES
  }
  const compactDialQuery = normalizedQuery.replace(/\s+/g, '')

  return SEARCH_INDEX.filter(
    ({ country, normalizedName, normalizedCode }) =>
      normalizedName.includes(normalizedQuery) ||
      normalizedCode.includes(normalizedQuery) ||
      country.dialCode.includes(compactDialQuery),
  ).map((entry) => entry.country)
}

function matchKnownDialCode(
  normalized: string,
): { country: PhoneCountry; nationalNumber: string } | null {
  if (!normalized.startsWith('+')) {
    return null
  }

  // Quando há delimitador após o prefixo (+351 ..., +1 (...), +999 ...),
  // casa o token completo para não confundir prefixos desconhecidos (+123) com +1.
  const delimitedMatch = /^\+(\d{1,3})([\s(-].*)$/.exec(normalized)
  if (delimitedMatch) {
    const candidateDial = `+${delimitedMatch[1]}`
    const country = PRIMARY_COUNTRY_BY_DIAL.get(candidateDial)
    if (!country) {
      return null
    }
    const nationalNumber = delimitedMatch[2].replace(/^[\s-]+/, '').trim()
    return { country, nationalNumber }
  }

  for (const entry of UNIQUE_DIAL_ENTRIES_LONGEST_FIRST) {
    if (normalized === entry.dialCode) {
      return { country: entry.country, nationalNumber: '' }
    }
    if (
      normalized.startsWith(entry.dialCode) &&
      normalized.length > entry.dialCode.length &&
      /\d/.test(normalized[entry.dialCode.length] ?? '')
    ) {
      return {
        country: entry.country,
        nationalNumber: normalized.slice(entry.dialCode.length).trim(),
      }
    }
  }

  return null
}

function parseInternationalPrefixWithLib(
  normalized: string,
): { countryCode: PhoneCountryCode; nationalNumber: string } | null {
  if (!normalized.startsWith('+')) {
    return null
  }

  // Rejeita formatos delimitados cujo prefixo não existe em getCountries() (ex.: +999 123 4567)
  const delimitedMatch = /^\+(\d{1,3})([\s(-].*)$/.exec(normalized)
  if (delimitedMatch && !PRIMARY_COUNTRY_BY_DIAL.has(`+${delimitedMatch[1]}`)) {
    return null
  }

  const parsed = parsePhoneNumberFromString(normalized)
  if (!parsed) {
    return null
  }

  let countryCode: PhoneCountryCode | undefined =
    parsed.country && isPhoneCountryCode(parsed.country) ? parsed.country : undefined

  if (!countryCode && parsed.countryCallingCode) {
    countryCode = PRIMARY_COUNTRY_BY_DIAL.get(`+${parsed.countryCallingCode}`)?.code
  }

  if (!countryCode) {
    return null
  }

  const callingPrefix = `+${parsed.countryCallingCode}`
  const preservedNational = normalized.startsWith(callingPrefix)
    ? normalized
        .slice(callingPrefix.length)
        .replace(/^[\s-]+/, '')
        .trim()
    : ''

  return {
    countryCode,
    nationalNumber: preservedNational || String(parsed.nationalNumber),
  }
}

export function parseStoredPhone(stored: string | null | undefined): {
  countryCode: PhoneCountryCode
  nationalNumber: string
} {
  const normalized = typeof stored === 'string' ? stored.trim().replace(/\s+/g, ' ') : ''
  if (!normalized) {
    return { countryCode: DEFAULT_PHONE_COUNTRY_CODE, nationalNumber: '' }
  }

  if (normalized.startsWith('+')) {
    const parsedByLib = parseInternationalPrefixWithLib(normalized)
    if (parsedByLib) {
      return parsedByLib
    }

    const matched = matchKnownDialCode(normalized)
    if (matched) {
      return {
        countryCode: matched.country.code,
        nationalNumber: matched.nationalNumber,
      }
    }

    return {
      countryCode: DEFAULT_PHONE_COUNTRY_CODE,
      nationalNumber: normalized,
    }
  }

  return {
    countryCode: DEFAULT_PHONE_COUNTRY_CODE,
    nationalNumber: normalized,
  }
}

export function detectCountryPrefixInput(rawValue: string): {
  countryCode: PhoneCountryCode
  nationalNumber: string
} | null {
  const normalized = rawValue.trimStart().replace(/\s+/g, ' ')
  if (!normalized.startsWith('+')) {
    return null
  }

  if (/^\+\d{1,3}[\s(-]/.test(normalized)) {
    const byLib = parseInternationalPrefixWithLib(normalized)
    if (byLib) {
      return byLib
    }
    const matched = matchKnownDialCode(normalized)
    if (!matched) {
      return null
    }
    return {
      countryCode: matched.country.code,
      nationalNumber: matched.nationalNumber,
    }
  }

  // Em colagens compactas sem espaço (ex.: "+819012345678"), aguarda dígitos suficientes
  // antes de separar para não cortar enquanto o usuário digita "+123...".
  const candidate = parseInternationalPrefixWithLib(normalized) ?? matchKnownDialCode(normalized)
  if (!candidate) {
    return null
  }
  const nationalNumber = candidate.nationalNumber
  const countryCode = 'countryCode' in candidate ? candidate.countryCode : candidate.country.code
  const restDigits = nationalNumber.replace(/\D/g, '').length
  if (restDigits < 6) {
    return null
  }

  return { countryCode, nationalNumber }
}

export function composePhoneForSave(
  countryCode: PhoneCountryCode,
  nationalNumber: string,
): { phone: string | null; error?: string } {
  const trimmed = nationalNumber.trim().replace(/\s+/g, ' ')
  if (!trimmed) {
    return { phone: null }
  }

  let candidate: string
  if (trimmed.startsWith('+')) {
    const byLib = parseInternationalPrefixWithLib(trimmed)
    if (byLib) {
      const resolvedCountry = getPhoneCountry(byLib.countryCode)
      candidate = byLib.nationalNumber
        ? `${resolvedCountry.dialCode} ${byLib.nationalNumber}`
        : resolvedCountry.dialCode
    } else {
      const matched = matchKnownDialCode(trimmed)
      if (matched) {
        candidate = matched.nationalNumber
          ? `${matched.country.dialCode} ${matched.nationalNumber}`
          : matched.country.dialCode
      } else {
        candidate = trimmed
      }
    }
  } else {
    const country = getPhoneCountry(countryCode)
    candidate = `${country.dialCode} ${trimmed}`
  }

  if (!isValidInternationalPhone(candidate)) {
    return { phone: null, error: 'Informe um número de telefone válido.' }
  }

  return { phone: candidate }
}
