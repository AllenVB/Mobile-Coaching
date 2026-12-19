import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, PASSWORD_RULES_MESSAGE, isStrongPassword } from '@/lib/password'
import type { Member, UpdateMyProfileBody } from '@/types/member'

/**
 * The member's own profile form: what they may change themselves (name, gender and e-mail stay with the coach). The
 * limits and messages are the website's (s2000Coaching → frontend/src/schemas/memberSchema.ts), which the server also
 * checks.
 */
export interface ProfileDraft {
  age: string
  phone: string
  heightCm: string
  weightKg: string
  sportsBackground: string
}

export type ProfileErrors = Partial<Record<keyof ProfileDraft, string>>

export function profileDraftOf(member: Member): ProfileDraft {
  return {
    age: member.age === null ? '' : String(member.age),
    phone: member.phone ?? '',
    heightCm: member.heightCm === null ? '' : String(member.heightCm),
    weightKg: member.weightKg === null ? '' : String(member.weightKg).replace('.', ','),
    sportsBackground: member.sportsBackground ?? '',
  }
}

/** "72,5" and "72.5" are both 72.5; anything else (empty, letters) is NaN. */
export function parseDecimal(text: string): number {
  const trimmed = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return Number.NaN
  return Number(trimmed)
}

function wholeNumber(text: string): number {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return Number.NaN
  return Number(trimmed)
}

/**
 * Height and weight are health data: checked and sent only while the member's consent stands (`consented`), null
 * otherwise, as the server refuses them without it.
 */
export function validateProfile(draft: ProfileDraft, consented = true): { body: UpdateMyProfileBody; errors: null } | { body: null; errors: ProfileErrors } {
  const errors: ProfileErrors = {}

  const age = wholeNumber(draft.age)
  if (Number.isNaN(age)) errors.age = draft.age.trim() ? 'Yaş tam sayı olmalı' : 'Yaşını gir'
  else if (age < 14) errors.age = 'Yaş en az 14 olmalı'
  else if (age > 100) errors.age = 'Yaş en fazla 100 olabilir'

  const phone = draft.phone.trim()
  if (phone.length > 40) errors.phone = 'Telefon en fazla 40 karakter olabilir'

  const { heightCm, weightKg } = consented ? bodyOf(draft, errors) : { heightCm: null, weightKg: null }

  const sportsBackground = draft.sportsBackground.trim()
  if (sportsBackground.length < 3) errors.sportsBackground = 'Spor geçmişi en az 3 karakter olmalı'
  else if (sportsBackground.length > 5000) errors.sportsBackground = 'Spor geçmişi en fazla 5000 karakter olabilir'

  if (Object.keys(errors).length > 0) return { body: null, errors }
  return { body: { age, phone, heightCm, weightKg, sportsBackground }, errors: null }
}

/** Height (whole cm, 100–250) and weight (kg, 30–300), the server's limits; a problem goes into `errors`. */
export function bodyOf(draft: Pick<ProfileDraft, 'heightCm' | 'weightKg'>, errors: Partial<Record<'heightCm' | 'weightKg', string>>) {
  const heightCm = wholeNumber(draft.heightCm)
  if (Number.isNaN(heightCm)) errors.heightCm = draft.heightCm.trim() ? 'Boy tam sayı olmalı' : 'Boyu santimetre olarak gir'
  else if (heightCm < 100) errors.heightCm = 'Boy en az 100 cm olmalı'
  else if (heightCm > 250) errors.heightCm = 'Boy en fazla 250 cm olabilir'

  const weightKg = parseDecimal(draft.weightKg)
  if (Number.isNaN(weightKg)) errors.weightKg = 'Kiloyu kilogram olarak gir'
  else if (weightKg < 30) errors.weightKg = 'Kilo en az 30 kg olmalı'
  else if (weightKg > 300) errors.weightKg = 'Kilo en fazla 300 kg olabilir'
  return { heightCm, weightKg }
}

export interface PasswordDraft {
  currentPassword: string
  newPassword: string
  newPasswordRepeat: string
}

export type PasswordErrors = Partial<Record<keyof PasswordDraft, string>>

/**
 * Changing (or, for a member who signs in with e-mailed codes, setting) the password. The current one is asked only
 * when there is one; the repeat field never leaves the phone.
 */
export function validatePasswordChange(
  draft: PasswordDraft,
  hasPassword: boolean,
  /** 8 for members; the coach account needs 10 (ChangeCoachPasswordRequest). */
  minLength = MIN_PASSWORD_LENGTH,
): { body: { currentPassword?: string; newPassword: string }; errors: null } | { body: null; errors: PasswordErrors } {
  const errors: PasswordErrors = {}
  if (hasPassword && !draft.currentPassword) errors.currentPassword = 'Mevcut şifreni gir'
  if (draft.newPassword.length > MAX_PASSWORD_LENGTH) errors.newPassword = `Şifre en fazla ${MAX_PASSWORD_LENGTH} karakter olabilir`
  else if (!isStrongPassword(draft.newPassword, minLength)) errors.newPassword = PASSWORD_RULES_MESSAGE.replace('8', String(minLength))
  if (draft.newPasswordRepeat !== draft.newPassword) errors.newPasswordRepeat = 'Şifreler aynı değil'

  if (Object.keys(errors).length > 0) return { body: null, errors }
  return {
    body: hasPassword ? { currentPassword: draft.currentPassword, newPassword: draft.newPassword } : { newPassword: draft.newPassword },
    errors: null,
  }
}

/** "12 Kasım 2026" */
export function longDate(isoDateTime: string): string {
  return new Date(isoDateTime).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
}
