import { describe, expect, it } from 'vitest'

import { daysLeftText, EMPTY_NEW_STUDENT, mailDeliveryNotice, shortName, togglePick, validateGrant, validateNewStudent, verificationCode } from './studentAdmin'

describe('new student', () => {
  it('sends a trimmed body with no height or weight', () => {
    const result = validateNewStudent({ ...EMPTY_NEW_STUDENT, email: ' a@b.co ', fullName: ' Ayşe Yılmaz ', age: '28', gender: 'FEMALE', sportsBackground: '2 yıl salon' })
    expect(result.body).toEqual({ email: 'a@b.co', fullName: 'Ayşe Yılmaz', phone: '', gender: 'FEMALE', age: 28, sportsBackground: '2 yıl salon' })
  })

  it('gives the website messages', () => {
    expect(validateNewStudent({ ...EMPTY_NEW_STUDENT, email: 'x', fullName: 'A', phone: '123', age: '12', sportsBackground: 'a' }).errors).toEqual({
      email: 'Geçerli bir e-posta adresi gir',
      fullName: 'Ad soyad en az 2 karakter olmalı',
      phone: 'Geçerli bir telefon numarası gir',
      age: 'Yaş 14 ile 100 arasında olmalı',
      sportsBackground: 'Spor geçmişi en az 3 karakter olmalı',
    })
  })

  it('reads a six-digit code only', () => {
    expect(verificationCode(' 123456 ')).toBe('123456')
    expect(verificationCode('12345')).toBeNull()
  })

  it('says how the mail went', () => {
    expect(mailDeliveryNotice('SENT').tone).toBe('success')
    expect(mailDeliveryNotice('NOT_CONFIGURED').text).toContain('onay kodu gönderilmedi')
    expect(mailDeliveryNotice('FAILED').tone).toBe('error')
  })
})

describe('memberships and stories', () => {
  it('checks a hand-added period', () => {
    expect(validateGrant(' 3 ay nakit ', '3').body).toEqual({ label: '3 ay nakit', months: 3 })
    expect(validateGrant('', '3').error).toBeTruthy()
    expect(validateGrant('x', '37').error).toBe('Süre 1 ile 36 ay arasında olmalı.')
  })

  it('words the days left', () => {
    expect(daysLeftText(-1)).toEqual({ text: 'Bitti', tone: 'error' })
    expect(daysLeftText(14).tone).toBe('warning')
    expect(daysLeftText(40)).toEqual({ text: '40 gün kaldı', tone: 'success' })
  })

  it('shortens a name for the public page', () => {
    expect(shortName('Ayşe Nur Yılmaz')).toBe('Ayşe Y.')
    expect(shortName('Cem')).toBe('Cem')
  })

  it('picks at most six photos', () => {
    let picked: Record<string, string> = {}
    for (const id of ['1', '2', '3', '4', '5', '6', '7']) picked = togglePick(picked, id, 'Ekim')
    expect(Object.keys(picked)).toHaveLength(6)
    expect(togglePick(picked, '1', 'x')).not.toHaveProperty('1')
  })
})
