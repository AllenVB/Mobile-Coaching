export type MemberStatus = 'PENDING_VERIFICATION' | 'ACTIVE'

/** As the member stated it at sign-up; only the coach can change it afterwards. */
export type MemberGender = 'MALE' | 'FEMALE' | 'OTHER'

export const GENDERS: { value: MemberGender; label: string }[] = [
  { value: 'FEMALE', label: 'Kadın' },
  { value: 'MALE', label: 'Erkek' },
  { value: 'OTHER', label: 'Diğer' },
]

export function genderLabel(gender: MemberGender | null): string {
  return GENDERS.find((entry) => entry.value === gender)?.label ?? '—'
}

export interface Member {
  id: string
  email: string
  fullName: string
  phone: string
  /** Health data (KVKK): null when the member has not given the health-data consent, or has withdrawn it. */
  heightCm: number | null
  weightKg: number | null
  sportsBackground: string
  status: MemberStatus
  createdAt: string
  verifiedAt: string | null
  /** When the member accepted health-data processing; null until they do. */
  healthDataConsentAt: string | null
  /** Whether reminder e-mails (renewal, weekly check-in, measurement) are wanted. */
  remindersEnabled: boolean
  /** Null for members the coach created before gender and age were asked. */
  gender: MemberGender | null
  age: number | null
  /** False means the member still signs in with an e-mailed code and can set a password. */
  hasPassword: boolean
  /** Five digits, given once and never changed; people see it as "#12345". */
  memberNumber: number
  /** The member's own targets; null when not set. */
  goalWeightKg: number | null
  goalBodyFatPercent: number | null
  /** When the member asked for their account to be deleted (the coach deletes); null or absent when not asked. */
  deletionRequestedAt?: string | null
}

/**
 * What happened to a mailed code. SENT means the mail server took it, not that it reached an
 * inbox. NOT_CONFIGURED is the development fallback, where the code is only in the server log.
 */
export type MailDelivery = 'SENT' | 'NOT_CONFIGURED' | 'FAILED'

/** The member exists whatever `inviteDelivery` says; a failed mail is fixed by resending. */
export interface CreateMemberResponse {
  member: Member
  inviteDelivery: MailDelivery
}

export interface ResendCodeResponse {
  delivery: MailDelivery
}

export interface MailTestResponse {
  delivery: MailDelivery
  to: string
  /** The mail server's own reason when delivery is FAILED. */
  detail: string | null
}

export interface CreateMemberInput {
  email: string
  fullName: string
  phone: string
  gender: MemberGender | null
  age: number | null
  /** No height or weight: health data, which a new member enters with the consent (the server refuses them here). */
  sportsBackground: string
}

/**
 * What a member may change about themselves — narrower than `CreateMemberInput`, which is
 * the coach's form. E-mail identifies the account, and the starting weight is the baseline
 * the progress charts are drawn against, so neither is editable here.
 */
export interface UpdateMyProfileBody {
  age: number
  phone: string
  /** Only with the health-data consent; null otherwise (the server refuses them without it). */
  heightCm: number | null
  weightKg: number | null
  sportsBackground: string
}

export interface RegisterInput {
  email: string
  password: string
  firstName: string
  lastName: string
  age: number
  gender: MemberGender
  /** Health data: sent only together with `healthDataConsent`, null otherwise. */
  heightCm: number | null
  weightKg: number | null
  sportsBackground: string
  /** The terms of use (a contract). The privacy notice is information and is never "accepted". */
  acceptedTerms: boolean
  /** The health-data consent, a choice of its own (KVKK m. 6, Board decision 2026/347); never a condition. */
  healthDataConsent: boolean
}

/** With e-mail confirmation on, `session` is null and the page asks for the mailed code. */
export interface RegistrationResponse {
  verificationRequired: boolean
  session: MemberSession | null
}

export interface MemberSession {
  token: string
  expiresAt: string
  member: Member
}

export type PhotoPose = 'ON' | 'YAN' | 'ARKA' | 'ON_BICEPS' | 'ARKA_BICEPS'

/** The monthly set, in the order the member is asked to take it. */
export const PHOTO_POSES: { value: PhotoPose; label: string }[] = [
  { value: 'ON', label: 'Önden serbest duruş' },
  { value: 'YAN', label: 'Yandan serbest duruş' },
  { value: 'ARKA', label: 'Arkadan serbest duruş' },
  { value: 'ON_BICEPS', label: 'Önden çift biceps' },
  { value: 'ARKA_BICEPS', label: 'Arkadan çift biceps' },
]

export interface ProgressPhoto {
  id: string
  /** ISO date (yyyy-mm-dd) — the day the photo was taken, which is what comparisons order by. */
  takenOn: string
  pose: PhotoPose
  contentType: string
  sizeBytes: number
  note: string | null
  createdAt: string
}

/** "#12345": the number that tells apart two members with the same name. */
export function formatMemberNumber(memberNumber: number): string {
  return `#${memberNumber}`
}
