import type { Coach } from '@/types/coach'
import type { Member } from '@/types/member'

/** Who is signed in on this phone: a member (student) or the coach. The token is what the API checks. */
export type Session =
  | { role: 'member'; token: string; expiresAt: string; member: Member }
  | { role: 'coach'; token: string; expiresAt: string; coach: Coach }

export function isExpired(session: Session, now = new Date()): boolean {
  const expires = Date.parse(session.expiresAt)
  return Number.isNaN(expires) || expires <= now.getTime()
}

/** Where the app opens: the member's plans, the coach's students, or the sign-in screen. */
export function homeOf(session: Session | null): '/giris' | '/uye' | '/koc' {
  if (!session) return '/giris'
  return session.role === 'member' ? '/uye' : '/koc'
}

/** "Ayşe" from "Ayşe Yılmaz", for greetings. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName
}

/** A stored session, read back; anything malformed or expired counts as signed out. */
export function parseStoredSession(raw: string | null, now = new Date()): Session | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<Session>
    if (!value || typeof value.token !== 'string' || typeof value.expiresAt !== 'string') return null
    if (value.role === 'member' && value.member) return isExpired(value as Session, now) ? null : (value as Session)
    if (value.role === 'coach' && value.coach) return isExpired(value as Session, now) ? null : (value as Session)
    return null
  } catch {
    return null
  }
}
