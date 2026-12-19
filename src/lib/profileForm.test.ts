import { describe, expect, it } from 'vitest'

import { isStrongPassword } from '@/lib/password'
import { parseDecimal, profileDraftOf, validatePasswordChange, validateProfile, type ProfileDraft } from '@/lib/profileForm'
import type { Member } from '@/types/member'

const valid: ProfileDraft = { age: '29', phone: '0555 000 00 00', heightCm: '180', weightKg: '82,5', sportsBackground: '3 yıl fitness' }

describe('profile form', () => {
  it('turns a valid draft into the request body, reading a Turkish decimal comma', () => {
    expect(validateProfile(valid)).toEqual({
      body: { age: 29, phone: '0555 000 00 00', heightCm: 180, weightKg: 82.5, sportsBackground: '3 yıl fitness' },
      errors: null,
    })
  })

  it('gives the website’s messages for each field out of range', () => {
    const result = validateProfile({ age: '12', phone: 'x'.repeat(41), heightCm: '99', weightKg: '301', sportsBackground: ' a ' })
    expect(result.errors).toEqual({
      age: 'Yaş en az 14 olmalı',
      phone: 'Telefon en fazla 40 karakter olabilir',
      heightCm: 'Boy en az 100 cm olmalı',
      weightKg: 'Kilo en fazla 300 kg olabilir',
      sportsBackground: 'Spor geçmişi en az 3 karakter olmalı',
    })
  })

  it('asks for empty numbers and refuses fractions where a whole number is needed', () => {
    const result = validateProfile({ ...valid, age: '', heightCm: '180,5', weightKg: 'abc' })
    expect(result.errors).toMatchObject({ age: 'Yaşını gir', heightCm: 'Boy tam sayı olmalı', weightKg: 'Kiloyu kilogram olarak gir' })
  })

  it('fills the form from the member, with a comma in the weight and blanks for missing values', () => {
    expect(validateProfile({ ...valid, heightCm: '', weightKg: '' }, false).body).toMatchObject({ heightCm: null, weightKg: null })
    expect(profileDraftOf({ age: 30, phone: '', heightCm: null, weightKg: null, sportsBackground: 'x' } as unknown as Member)).toMatchObject({ heightCm: '', weightKg: '' })
    const member = { age: null, phone: '', heightCm: 170, weightKg: 64.5, sportsBackground: 'Yok' } as unknown as Member
    expect(profileDraftOf(member)).toEqual({ age: '', phone: '', heightCm: '170', weightKg: '64,5', sportsBackground: 'Yok' })
  })

  it('parses decimals with a dot or a comma only', () => {
    expect(parseDecimal('72.5')).toBe(72.5)
    expect(parseDecimal(' 72,5 ')).toBe(72.5)
    expect(parseDecimal('7a')).toBeNaN()
    expect(parseDecimal('')).toBeNaN()
  })
})

describe('password change', () => {
  it('follows the server’s strength rules', () => {
    expect(isStrongPassword('Kuvvet.2026')).toBe(true)
    expect(isStrongPassword('kuvvet.2026')).toBe(false)
    expect(isStrongPassword('Kuvvet2026')).toBe(false)
    expect(isStrongPassword('Kv.1')).toBe(false)
  })

  it('needs the current password only when the member has one', () => {
    expect(validatePasswordChange({ currentPassword: '', newPassword: 'Kuvvet.2026', newPasswordRepeat: 'Kuvvet.2026' }, false)).toEqual({
      body: { newPassword: 'Kuvvet.2026' },
      errors: null,
    })
    expect(validatePasswordChange({ currentPassword: '', newPassword: 'Kuvvet.2026', newPasswordRepeat: 'Kuvvet.2026' }, true).errors).toEqual({
      currentPassword: 'Mevcut şifreni gir',
    })
    expect(validatePasswordChange({ currentPassword: 'Eski.2025x', newPassword: 'Kuvvet.2026', newPasswordRepeat: 'Kuvvet.2026' }, true).body).toEqual({
      currentPassword: 'Eski.2025x',
      newPassword: 'Kuvvet.2026',
    })
  })

  it('catches a weak password and a repeat that does not match', () => {
    const result = validatePasswordChange({ currentPassword: 'x', newPassword: 'zayif', newPasswordRepeat: 'zayiff' }, true)
    expect(result.errors?.newPassword).toContain('en az 8 karakter')
    expect(result.errors?.newPasswordRepeat).toBe('Şifreler aynı değil')
  })

  it('asks the coach for at least 10 characters', () => {
    const result = validatePasswordChange({ currentPassword: 'x', newPassword: 'Kuvvet.26', newPasswordRepeat: 'Kuvvet.26' }, true, 10)
    expect(result.errors?.newPassword).toContain('en az 10 karakter')
    expect(validatePasswordChange({ currentPassword: 'x', newPassword: 'Kuvvet.2026', newPasswordRepeat: 'Kuvvet.2026' }, true, 10).errors).toBeNull()
  })
})
