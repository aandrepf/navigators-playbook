import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  PHONE_COUNTRIES,
  composePhoneForSave,
  detectCountryPrefixInput,
  getPhoneCountry,
  parseStoredPhone,
} from './phoneCountries'

describe('phoneCountries', () => {
  it('defines PT (+351) as default and exports all 14 supported countries', () => {
    expect(DEFAULT_PHONE_COUNTRY_CODE).toBe('PT')
    expect(getPhoneCountry('PT')).toEqual({
      code: 'PT',
      name: 'Portugal',
      dialCode: '+351',
      placeholder: '912 345 678',
    })
    expect(PHONE_COUNTRIES.map((country) => country.code)).toEqual([
      'PT',
      'BR',
      'ES',
      'US',
      'GB',
      'FR',
      'DE',
      'IT',
      'AO',
      'CV',
      'MZ',
      'CH',
      'NL',
      'IE',
    ])
  })

  it('parseStoredPhone falls back to PT with empty string when null, undefined or blank', () => {
    expect(parseStoredPhone(null)).toEqual({ countryCode: 'PT', nationalNumber: '' })
    expect(parseStoredPhone(undefined)).toEqual({ countryCode: 'PT', nationalNumber: '' })
    expect(parseStoredPhone('   ')).toEqual({ countryCode: 'PT', nationalNumber: '' })
  })

  it('parseStoredPhone matches longest dialCode first without duplicating prefix', () => {
    expect(parseStoredPhone('+351 912 345 678')).toEqual({
      countryCode: 'PT',
      nationalNumber: '912 345 678',
    })
    expect(parseStoredPhone('+353 85 123 4567')).toEqual({
      countryCode: 'IE',
      nationalNumber: '85 123 4567',
    })
    expect(parseStoredPhone('+244 923 456 789')).toEqual({
      countryCode: 'AO',
      nationalNumber: '923 456 789',
    })
    expect(parseStoredPhone('+238 991 2345')).toEqual({
      countryCode: 'CV',
      nationalNumber: '991 2345',
    })
    expect(parseStoredPhone('+258 82 123 4567')).toEqual({
      countryCode: 'MZ',
      nationalNumber: '82 123 4567',
    })
    expect(parseStoredPhone('+1 (202) 555-0143')).toEqual({
      countryCode: 'US',
      nationalNumber: '(202) 555-0143',
    })
    expect(parseStoredPhone('+5511987654321')).toEqual({
      countryCode: 'BR',
      nationalNumber: '11987654321',
    })
  })

  it('parseStoredPhone preserves unlisted international prefixes without mis-parsing or duplicating', () => {
    expect(parseStoredPhone('+81 90 1234 5678')).toEqual({
      countryCode: 'PT',
      nationalNumber: '+81 90 1234 5678',
    })
    expect(parseStoredPhone('+123 456 7890')).toEqual({
      countryCode: 'PT',
      nationalNumber: '+123 456 7890',
    })
  })

  it('composePhoneForSave handles empty values, national formatting, pasted prefixes and validation', () => {
    expect(composePhoneForSave('PT', '')).toEqual({ phone: null })
    expect(composePhoneForSave('PT', '   ')).toEqual({ phone: null })

    expect(composePhoneForSave('PT', '912   345   678')).toEqual({
      phone: '+351 912 345 678',
    })
    expect(composePhoneForSave('BR', '11 98765-4321')).toEqual({
      phone: '+55 11 98765-4321',
    })

    // Avoids duplicating +351 or keeping wrong country when user enters full +XX
    expect(composePhoneForSave('PT', '+351 912 345 678')).toEqual({
      phone: '+351 912 345 678',
    })
    expect(composePhoneForSave('PT', '+55 11 98765-4321')).toEqual({
      phone: '+55 11 98765-4321',
    })
    expect(composePhoneForSave('PT', '+81 90 1234 5678')).toEqual({
      phone: '+81 90 1234 5678',
    })

    // Backend-equivalent error rules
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

  it('detectCountryPrefixInput switches prefix cleanly on pasted or delimited numbers', () => {
    expect(detectCountryPrefixInput('+55 11 98765-4321')).toEqual({
      countryCode: 'BR',
      nationalNumber: '11 98765-4321',
    })
    expect(detectCountryPrefixInput('+351912345678')).toEqual({
      countryCode: 'PT',
      nationalNumber: '912345678',
    })
    expect(detectCountryPrefixInput('+12')).toBeNull()
    expect(detectCountryPrefixInput('+81 90 1234')).toBeNull()
    expect(detectCountryPrefixInput('912 345 678')).toBeNull()
  })
})
