import { describe, expect, it } from 'vitest'

import { EMPTY_REGISTER, aboutErrors, accountErrors, isEmail, registerBody, type RegisterDraft } from '@/lib/register'

const draft: RegisterDraft = {
  ...EMPTY_REGISTER,
  firstName: ' Ayşe ',
  lastName: 'Yılmaz',
  email: ' ayse@example.com ',
  password: 'Guclu-parola1',
  age: '27',
  gender: 'FEMALE',
  sportsBackground: 'Yok',
  acceptedTerms: true,
}

describe('sign-up', () => {
  it('passes a complete form without the health consent and sends no height or weight', () => {
    const typed = { ...draft, heightCm: '170', weightKg: '62' }
    expect(accountErrors(typed)).toEqual({})
    expect(aboutErrors(typed)).toEqual({})
    expect(registerBody(typed)).toMatchObject({ email: 'ayse@example.com', firstName: 'Ayşe', age: 27, heightCm: null, weightKg: null, healthDataConsent: false })
  })

  it('asks for height and weight only with the consent', () => {
    const consented = { ...draft, healthDataConsent: true }
    expect(Object.keys(aboutErrors(consented)).sort()).toEqual(['heightCm', 'weightKg'])
    const full = { ...consented, heightCm: '170', weightKg: '62,5' }
    expect(aboutErrors(full)).toEqual({})
    expect(registerBody(full)).toMatchObject({ heightCm: 170, weightKg: 62.5, healthDataConsent: true })
  })

  it('names every missing answer on its own step', () => {
    expect(Object.keys(accountErrors(EMPTY_REGISTER)).sort()).toEqual(['email', 'firstName', 'lastName', 'password'])
    expect(Object.keys(aboutErrors(EMPTY_REGISTER)).sort()).toEqual(['acceptedTerms', 'age', 'gender', 'sportsBackground'])
    expect(aboutErrors({ ...draft, age: '13' }).age).toContain('14')
  })

  it('recognises an e-mail address', () => {
    expect(isEmail('ayse+koc@example.com')).toBe(true)
    for (const text of ['', 'ayse', 'ayse@', 'ayse@example', 'a b@example.com']) expect(isEmail(text)).toBe(false)
  })
})
