export type PhoneCountryCode =
  | 'PT'
  | 'BR'
  | 'ES'
  | 'US'
  | 'GB'
  | 'FR'
  | 'DE'
  | 'IT'
  | 'AO'
  | 'CV'
  | 'MZ'
  | 'CH'
  | 'NL'
  | 'IE'

export interface PhoneCountry {
  code: PhoneCountryCode
  name: string
  dialCode: string
  placeholder: string
}

export const DEFAULT_PHONE_COUNTRY_CODE: PhoneCountryCode = 'PT'

export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  { code: 'PT', name: 'Portugal', dialCode: '+351', placeholder: '912 345 678' },
  { code: 'BR', name: 'Brasil', dialCode: '+55', placeholder: '11 98765-4321' },
  { code: 'ES', name: 'Espanha', dialCode: '+34', placeholder: '612 345 678' },
  { code: 'US', name: 'Estados Unidos', dialCode: '+1', placeholder: '202 555 0143' },
  { code: 'GB', name: 'Reino Unido', dialCode: '+44', placeholder: '7700 900123' },
  { code: 'FR', name: 'França', dialCode: '+33', placeholder: '6 12 34 56 78' },
  { code: 'DE', name: 'Alemanha', dialCode: '+49', placeholder: '1512 3456789' },
  { code: 'IT', name: 'Itália', dialCode: '+39', placeholder: '312 345 6789' },
  { code: 'AO', name: 'Angola', dialCode: '+244', placeholder: '923 456 789' },
  { code: 'CV', name: 'Cabo Verde', dialCode: '+238', placeholder: '991 2345' },
  { code: 'MZ', name: 'Moçambique', dialCode: '+258', placeholder: '82 123 4567' },
  { code: 'CH', name: 'Suíça', dialCode: '+41', placeholder: '79 123 45 67' },
  { code: 'NL', name: 'Países Baixos', dialCode: '+31', placeholder: '6 12345678' },
  { code: 'IE', name: 'Irlanda', dialCode: '+353', placeholder: '85 123 4567' },
] as const

export const PHONE_REGEX = /^\+[1-9][0-9\s()-]{5,28}$/
export const MAX_PHONE_LENGTH = 30
export const MIN_PHONE_DIGITS = 7
export const MAX_PHONE_DIGITS = 15

const COUNTRIES_BY_LONGEST_DIAL = [...PHONE_COUNTRIES].sort(
  (a, b) => b.dialCode.length - a.dialCode.length,
)

export function getPhoneCountry(code: PhoneCountryCode): PhoneCountry {
  return PHONE_COUNTRIES.find((country) => country.code === code) ?? PHONE_COUNTRIES[0]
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

function matchKnownDialCode(
  normalized: string,
): { country: PhoneCountry; nationalNumber: string } | null {
  if (!normalized.startsWith('+')) {
    return null
  }

  // When an explicit delimiter follows the prefix (+351 ..., +1 (...), +123 ...),
  // match the full prefix token strictly so unlisted +123 is never misread as +1.
  const delimitedMatch = /^\+(\d{1,3})([\s(-].*)$/.exec(normalized)
  if (delimitedMatch) {
    const candidateDial = `+${delimitedMatch[1]}`
    const country = COUNTRIES_BY_LONGEST_DIAL.find((item) => item.dialCode === candidateDial)
    if (!country) {
      return null
    }
    const nationalNumber = delimitedMatch[2].replace(/^[\s-]+/, '').trim()
    return { country, nationalNumber }
  }

  // Exact prefix only (e.g. "+351") or compact E.164 without separator (e.g. "+351912345678")
  for (const country of COUNTRIES_BY_LONGEST_DIAL) {
    if (normalized === country.dialCode) {
      return { country, nationalNumber: '' }
    }
    if (
      normalized.startsWith(country.dialCode) &&
      normalized.length > country.dialCode.length &&
      /\d/.test(normalized[country.dialCode.length] ?? '')
    ) {
      return {
        country,
        nationalNumber: normalized.slice(country.dialCode.length).trim(),
      }
    }
  }

  return null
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

  // If the user separated the country code with space/paren/hyphen (e.g. "+55 "),
  // switch only if the full prefix token belongs to PHONE_COUNTRIES.
  if (/^\+\d{1,3}[\s(-]/.test(normalized)) {
    const matched = matchKnownDialCode(normalized)
    if (!matched) {
      return null
    }
    return {
      countryCode: matched.country.code,
      nationalNumber: matched.nationalNumber,
    }
  }

  // For compact pasted numbers like "+5511987654321", wait until enough digits exist
  // so typing an unlisted multi-digit prefix (like "+123") isn't prematurely split on "+1".
  const matched = matchKnownDialCode(normalized)
  if (!matched) {
    return null
  }
  const restDigits = matched.nationalNumber.replace(/\D/g, '').length
  if (restDigits < 6) {
    return null
  }

  return {
    countryCode: matched.country.code,
    nationalNumber: matched.nationalNumber,
  }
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
    const matched = matchKnownDialCode(trimmed)
    if (matched) {
      candidate = matched.nationalNumber
        ? `${matched.country.dialCode} ${matched.nationalNumber}`
        : matched.country.dialCode
    } else {
      candidate = trimmed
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
