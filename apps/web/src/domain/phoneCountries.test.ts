import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  PHONE_COUNTRIES,
  composePhoneForSave,
  detectCountryPrefixInput,
  filterPhoneCountries,
  getPhoneCountry,
  parseStoredPhone,
} from './phoneCountries'

describe('phoneCountries', () => {
  it('generates the full international country list with PT (+351) first and PT alphabetical order', () => {
    expect(DEFAULT_PHONE_COUNTRY_CODE).toBe('PT')
    expect(PHONE_COUNTRIES.length).toBeGreaterThan(220)
    expect(PHONE_COUNTRIES[0]).toEqual({
      code: 'PT',
      name: 'Portugal',
      dialCode: '+351',
      placeholder: '912 345 678',
    })

    const restNames = PHONE_COUNTRIES.slice(1).map((country) => country.name)
    const sortedRestNames = [...restNames].sort((a, b) => a.localeCompare(b, 'pt'))
    expect(restNames).toEqual(sortedRestNames)

    expect(getPhoneCountry('BR')).toEqual({
      code: 'BR',
      name: 'Brasil',
      dialCode: '+55',
      placeholder: '11 98765-4321',
    })
    expect(getPhoneCountry('JP')).toEqual({
      code: 'JP',
      name: 'Japão',
      dialCode: '+81',
      placeholder: 'Número de telefone',
    })
  })

  it('filterPhoneCountries normalizes diacritics and matches by name, ISO code, or dial code', () => {
    expect(filterPhoneCountries('')).toBe(PHONE_COUNTRIES)
    expect(filterPhoneCountries('   ')).toBe(PHONE_COUNTRIES)

    expect(filterPhoneCountries('japao').map((c) => c.code)).toEqual(['JP'])
    expect(filterPhoneCountries('França').map((c) => c.code)).toContain('FR')
    expect(filterPhoneCountries('franca').map((c) => c.code)).toContain('FR')
    expect(filterPhoneCountries('suica').map((c) => c.code)).toContain('CH')

    expect(filterPhoneCountries('jp').map((c) => c.code)).toContain('JP')
    expect(filterPhoneCountries('BR').map((c) => c.code)).toContain('BR')
    expect(filterPhoneCountries('+81').map((c) => c.code)).toEqual(['JP'])
    expect(filterPhoneCountries('81').map((c) => c.code)).toContain('JP')
    expect(filterPhoneCountries('+351').map((c) => c.code)).toEqual(['PT'])
    expect(filterPhoneCountries('351').map((c) => c.code)).toEqual(['PT'])

    expect(filterPhoneCountries('zzzz-inexistente')).toEqual([])
  })

  it('parseStoredPhone handles null/empty, known countries via libphonenumber-js, and unknown prefixes', () => {
    expect(parseStoredPhone(null)).toEqual({ countryCode: 'PT', nationalNumber: '' })
    expect(parseStoredPhone(undefined)).toEqual({ countryCode: 'PT', nationalNumber: '' })
    expect(parseStoredPhone('   ')).toEqual({ countryCode: 'PT', nationalNumber: '' })

    expect(parseStoredPhone('+351 912 345 678')).toEqual({
      countryCode: 'PT',
      nationalNumber: '912 345 678',
    })
    expect(parseStoredPhone('+55 11 98765-4321')).toEqual({
      countryCode: 'BR',
      nationalNumber: '11 98765-4321',
    })
    expect(parseStoredPhone('+81 90 1234 5678')).toEqual({
      countryCode: 'JP',
      nationalNumber: '90 1234 5678',
    })
    expect(parseStoredPhone('+49 1512 3456789')).toEqual({
      countryCode: 'DE',
      nationalNumber: '1512 3456789',
    })
    expect(parseStoredPhone('+1 (202) 555-0143')).toEqual({
      countryCode: 'US',
      nationalNumber: '(202) 555-0143',
    })
    expect(parseStoredPhone('+1 416 555 0199')).toEqual({
      countryCode: 'CA',
      nationalNumber: '416 555 0199',
    })
    expect(parseStoredPhone('+353 85 123 4567')).toEqual({
      countryCode: 'IE',
      nationalNumber: '85 123 4567',
    })

    // Unknown international prefixes must not be mis-parsed or duplicated
    expect(parseStoredPhone('+999 123 4567')).toEqual({
      countryCode: 'PT',
      nationalNumber: '+999 123 4567',
    })
    expect(parseStoredPhone('+123 456 7890')).toEqual({
      countryCode: 'PT',
      nationalNumber: '+123 456 7890',
    })
  })

  it('composePhoneForSave handles empty, full countries, duplicate prefix prevention, and validation', () => {
    expect(composePhoneForSave('PT', '')).toEqual({ phone: null })
    expect(composePhoneForSave('PT', '   ')).toEqual({ phone: null })

    expect(composePhoneForSave('PT', '912   345   678')).toEqual({
      phone: '+351 912 345 678',
    })
    expect(composePhoneForSave('JP', '90 1234 5678')).toEqual({
      phone: '+81 90 1234 5678',
    })
    expect(composePhoneForSave('PT', '+351 912 345 678')).toEqual({
      phone: '+351 912 345 678',
    })
    expect(composePhoneForSave('PT', '+81 90 1234 5678')).toEqual({
      phone: '+81 90 1234 5678',
    })
    expect(composePhoneForSave('PT', '+999 123 4567')).toEqual({
      phone: '+999 123 4567',
    })

    expect(composePhoneForSave('PT', '12')).toEqual({
      phone: null,
      error: 'Informe um número de telefone válido.',
    })
    expect(composePhoneForSave('PT', 'abc-telefone')).toEqual({
      phone: null,
      error: 'Informe um número de telefone válido.',
    })
    expect(composePhoneForSave('PT', '1234567890123456')).toEqual({
      phone: null,
      error: 'Informe um número de telefone válido.',
    })
    expect(composePhoneForSave('PT', '912 345 678 901 234 567 890 123')).toEqual({
      phone: null,
      error: 'Informe um número de telefone válido.',
    })
  })

  it('detectCountryPrefixInput auto-detects prefixes across the full country list without premature splits', () => {
    expect(detectCountryPrefixInput('+55 11 98765-4321')).toEqual({
      countryCode: 'BR',
      nationalNumber: '11 98765-4321',
    })
    expect(detectCountryPrefixInput('+81 90 1234 5678')).toEqual({
      countryCode: 'JP',
      nationalNumber: '90 1234 5678',
    })
    expect(detectCountryPrefixInput('+351912345678')).toEqual({
      countryCode: 'PT',
      nationalNumber: '912345678',
    })
    expect(detectCountryPrefixInput('+12')).toBeNull()
    expect(detectCountryPrefixInput('+999 123 4567')).toBeNull()
    expect(detectCountryPrefixInput('912 345 678')).toBeNull()
  })
})
