import type { ApiRequest } from '@/lib/api'
import type { KeyValueStore } from '@/lib/offline'
import type { Session } from '@/lib/session'
import type { CoachSession } from '@/types/coach'
import type { MemberSession } from '@/types/member'

/** The server's one sign-in for everybody: it works out whether the address is the coach's or a student's. */
interface AccountSession {
  role: 'COACH' | 'MEMBER'
  coach: CoachSession | null
  member: MemberSession | null
}

export async function signInWith(request: ApiRequest, email: string, password: string): Promise<Session> {
  const opened = await request<AccountSession>('/api/auth/login', { method: 'POST', body: { email: email.trim(), password } })
  if (opened.role === 'COACH' && opened.coach) return { role: 'coach', ...opened.coach }
  if (opened.role === 'MEMBER' && opened.member) return { role: 'member', ...opened.member }
  throw new Error('Giriş yapılamadı.')
}

/** What a code e-mail's link asks for (the website's "Uygulamada aç" page → `s2000fitness://giris?…`). */
export interface CodeLink {
  step: 'reset' | 'verify'
  code: string
  email: string
}

export function codeLinkOf(params: { adim?: string | string[]; kod?: string | string[]; eposta?: string | string[] }): CodeLink | null {
  const { adim, kod, eposta } = params
  if (typeof kod !== 'string' || typeof eposta !== 'string' || !/^\d{6}$/.test(kod) || !eposta.includes('@')) return null
  if (adim === 'sifre') return { step: 'reset', code: kod, email: eposta }
  if (adim === 'onay') return { step: 'verify', code: kod, email: eposta }
  return null
}

const LAST_EMAIL_KEY = 's2000.lastEmail'

/** The address last signed in with on this phone, so it is not typed again. The password is never kept here. */
export async function readLastEmail(store: KeyValueStore): Promise<string> {
  return (await store.getItem(LAST_EMAIL_KEY).catch(() => null)) ?? ''
}

export async function rememberEmail(store: KeyValueStore, email: string): Promise<void> {
  await store.setItem(LAST_EMAIL_KEY, email.trim()).catch(() => undefined)
}

/** The server's wait between two codes for one address (`app.verification.resend-cooldown`). */
export const RESEND_SECONDS = 60
