import type { CreateMemberInput, MailDelivery, MemberGender } from '@/types/member'

/**
 * The coach's account tools for a student (website: CreateMemberForm, MemberProfileTab, MemberMembershipsCard,
 * MailDeliveryNotice). Limits and messages are the website's `memberSchema`; the server checks the same.
 */

export interface NewStudentDraft {
  email: string
  fullName: string
  phone: string
  gender: MemberGender | null
  age: string
  sportsBackground: string
}

export const EMPTY_NEW_STUDENT: NewStudentDraft = { email: '', fullName: '', phone: '', gender: null, age: '', sportsBackground: '' }

export type NewStudentErrors = Partial<Record<keyof NewStudentDraft, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** No height or weight: they are health data, which the student enters once they give the consent. */
export function validateNewStudent(draft: NewStudentDraft): { body: CreateMemberInput; errors: null } | { body: null; errors: NewStudentErrors } {
  const errors: NewStudentErrors = {}
  const email = draft.email.trim()
  if (!EMAIL.test(email) || email.length > 255) errors.email = 'Geçerli bir e-posta adresi gir'
  const fullName = draft.fullName.trim()
  if (fullName.length < 2) errors.fullName = 'Ad soyad en az 2 karakter olmalı'
  else if (fullName.length > 160) errors.fullName = 'Ad soyad en fazla 160 karakter olabilir'
  const phone = draft.phone.trim()
  if (phone.length > 40 || (phone !== '' && phone.length < 10)) errors.phone = 'Geçerli bir telefon numarası gir'
  const ageText = draft.age.trim()
  const age = ageText === '' ? null : Number(ageText)
  if (ageText !== '' && !(/^\d+$/.test(ageText) && age! >= 14 && age! <= 100)) errors.age = 'Yaş 14 ile 100 arasında olmalı'
  const sportsBackground = draft.sportsBackground.trim()
  if (sportsBackground.length < 3) errors.sportsBackground = 'Spor geçmişi en az 3 karakter olmalı'
  else if (sportsBackground.length > 5000) errors.sportsBackground = 'Spor geçmişi en fazla 5000 karakter olabilir'
  if (Object.keys(errors).length > 0) return { body: null, errors }
  return { body: { email, fullName, phone, gender: draft.gender, age, sportsBackground }, errors: null }
}

/** The six-digit code the student was mailed; null when it is not one. */
export function verificationCode(text: string): string | null {
  const code = text.trim()
  return /^\d{6}$/.test(code) ? code : null
}

/** Whether a mailed code actually left, and the way forward when it did not. */
export function mailDeliveryNotice(delivery: MailDelivery, what = 'Onay kodu'): { tone: 'success' | 'warning' | 'error'; text: string } {
  if (delivery === 'SENT') return { tone: 'success', text: `${what} e-postayla gönderildi.` }
  if (delivery === 'NOT_CONFIGURED') {
    return {
      tone: 'warning',
      text: `Sunucuda e-posta (SMTP) tanımlı değil, bu yüzden ${what.toLocaleLowerCase('tr-TR')} gönderilmedi; yalnızca sunucu günlüğüne yazıldı.`,
    }
  }
  return {
    tone: 'error',
    text: `${what} e-postayla gönderilemedi. Öğrenci oluşturuldu ama kodu alamadı, giriş yapamaz. Site → Hesap → "Test e-postası gönder" ile nedenini gör, düzelt ve "Kodu tekrar gönder"e bas.`,
  }
}

export const isMailDelivery = (value: unknown): value is MailDelivery => value === 'SENT' || value === 'NOT_CONFIGURED' || value === 'FAILED'

/** A period the coach adds by hand (cash, a transfer): a label and 1–36 months, as the server allows. */
export function validateGrant(label: string, months: string): { body: { label: string; months: number }; error: null } | { body: null; error: string } {
  const trimmed = label.trim()
  if (trimmed === '') return { body: null, error: 'Bir açıklama yaz (örn. 3 aylık koçluk — nakit).' }
  if (trimmed.length > 200) return { body: null, error: 'Açıklama en fazla 200 karakter olabilir.' }
  const count = Number(months.trim())
  if (!/^\d+$/.test(months.trim()) || count < 1 || count > 36) return { body: null, error: 'Süre 1 ile 36 ay arasında olmalı.' }
  return { body: { label: trimmed, months: count }, error: null }
}

/** "Bitti" or "12 gün kaldı", and how urgent that is. */
export function daysLeftText(daysLeft: number): { text: string; tone: 'success' | 'warning' | 'error' } {
  if (daysLeft < 0) return { text: 'Bitti', tone: 'error' }
  return { text: `${daysLeft} gün kaldı`, tone: daysLeft <= 14 ? 'warning' : 'success' }
}

/** "Ayşe Yılmaz" → "Ayşe Y.": a shortened name is the safer default for a public page. */
export function shortName(fullName: string): string {
  const [first = '', ...rest] = fullName.trim().split(/\s+/)
  return rest.length > 0 ? `${first} ${rest[rest.length - 1]![0]}.` : first
}

/** Most photos one story may hold (the server checks the same). */
export const MAX_STORY_PHOTOS = 6

/** Picks or drops a photo for a new story, keeping its caption; a seventh is not added. */
export function togglePick(picked: Readonly<Record<string, string>>, id: string, caption: string): Record<string, string> {
  const next = { ...picked }
  if (id in next) delete next[id]
  else if (Object.keys(next).length < MAX_STORY_PHOTOS) next[id] = caption
  return next
}
