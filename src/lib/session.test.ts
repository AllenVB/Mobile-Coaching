import { describe, expect, it } from 'vitest'

import { firstName, homeOf, isExpired, parseStoredSession, type Session } from '@/lib/session'

const member: Session = {
  role: 'member',
  token: 't',
  expiresAt: '2026-12-02T10:00:00Z',
  member: { id: 'm', fullName: 'Ayşe Yılmaz' } as never,
}
const coach: Session = { role: 'coach', token: 'c', expiresAt: '2026-12-02T10:00:00Z', coach: { id: 'c', fullName: 'Koç' } as never }
const now = new Date('2026-12-01T10:00:00Z')

describe('session', () => {
  it('opens the member on their plans, the coach on the students, everyone else on sign-in', () => {
    expect(homeOf(member)).toBe('/uye')
    expect(homeOf(coach)).toBe('/koc')
    expect(homeOf(null)).toBe('/giris')
  })

  it('treats a session past its end as signed out', () => {
    expect(isExpired(member, now)).toBe(false)
    expect(isExpired(member, new Date('2026-12-02T10:00:00Z'))).toBe(true)
    expect(parseStoredSession(JSON.stringify(member), new Date('2026-12-03T00:00:00Z'))).toBeNull()
  })

  it('reads back a stored session and drops anything malformed', () => {
    expect(parseStoredSession(JSON.stringify(member), now)).toEqual(member)
    expect(parseStoredSession(JSON.stringify(coach), now)).toEqual(coach)
    expect(parseStoredSession('{not json', now)).toBeNull()
    expect(parseStoredSession(JSON.stringify({ role: 'member', token: 't', expiresAt: member.expiresAt }), now)).toBeNull()
    expect(parseStoredSession(null, now)).toBeNull()
  })

  it('greets by first name', () => {
    expect(firstName('Ayşe Yılmaz')).toBe('Ayşe')
    expect(firstName('  Süleyman Emre Arlı ')).toBe('Süleyman')
  })
})
