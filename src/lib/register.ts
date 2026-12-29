import { MAX_PASSWORD_LENGTH, PASSWORD_RULES_MESSAGE, isStrongPassword } from '@/lib/password'
import { bodyOf } from '@/lib/profileForm'
import type { MemberGender, RegisterInput } from '@/types/member'

/**
 * Sign-up in the app, in two short steps: the account (name, e-mail, password), then what the coach needs to write a
 * plan. The limits and messages are the website's (s2000Coaching → frontend/src/schemas/memberSchema.ts), which the
 * server also checks. The health-data consent is a choice of its own: without it no height or weight is sent.
 */
export interface RegisterDraft {
  firstName: string
  lastName: string
  email: string
  password: string
  age: string
  gender: MemberGender | null
  sportsBackground: string
  healthDataConsent: boolean
  heightCm: string
  weightKg: string
  acceptedTerms: boolean
}

export type RegisterErrors = Partial<Record<keyof RegisterDraft, string>>

export const EMPTY_REGISTER: RegisterDraft = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  age: '',
  gender: null,
  sportsBackground: '',
  healthDataConsent: false,
  heightCm: '',
  weightKg: '',
  acceptedTerms: false,
}

export function isEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim()) && text.trim().length <= 255
}

export function accountErrors(draft: RegisterDraft): RegisterErrors {
  const errors: RegisterErrors = {}
  if (draft.firstName.trim().length < 2) errors.firstName = 'Adını yaz'
  if (draft.lastName.trim().length < 2) errors.lastName = 'Soyadını yaz'
  if (!isEmail(draft.email)) errors.email = 'Geçerli bir e-posta adresi yaz'
  if (draft.password.length > MAX_PASSWORD_LENGTH) errors.password = `Şifre en fazla ${MAX_PASSWORD_LENGTH} karakter olabilir`
  else if (!isStrongPassword(draft.password)) errors.password = PASSWORD_RULES_MESSAGE
  return errors
}

export function aboutErrors(draft: RegisterDraft): RegisterErrors {
  const errors: RegisterErrors = {}
  const age = /^\d+$/.test(draft.age.trim()) ? Number(draft.age.trim()) : Number.NaN
  if (Number.isNaN(age)) errors.age = 'Yaşını yaz'
  else if (age < 14) errors.age = 'Yaş en az 14 olmalı'
  else if (age > 100) errors.age = 'Yaş en fazla 100 olabilir'
  if (!draft.gender) errors.gender = 'Cinsiyetini seç'
  if (draft.sportsBackground.trim().length < 2) errors.sportsBackground = 'Spor geçmişini yaz (yoksa "Yok" yaz)'
  if (draft.healthDataConsent) bodyOf(draft, errors)
  if (!draft.acceptedTerms) errors.acceptedTerms = 'Devam etmek için kullanım koşullarını onaylamalısın'
  return errors
}

/** The checked draft as the server takes it. */
export function registerBody(draft: RegisterDraft): RegisterInput {
  const body = draft.healthDataConsent ? bodyOf(draft, {}) : { heightCm: null, weightKg: null }
  return {
    email: draft.email.trim(),
    password: draft.password,
    firstName: draft.firstName.trim(),
    lastName: draft.lastName.trim(),
    age: Number(draft.age.trim()),
    gender: draft.gender!,
    heightCm: body.heightCm,
    weightKg: body.weightKg,
    sportsBackground: draft.sportsBackground.trim(),
    acceptedTerms: draft.acceptedTerms,
    healthDataConsent: draft.healthDataConsent,
  }
}
