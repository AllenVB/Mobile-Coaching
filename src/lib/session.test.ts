import { describe, expect, it } from 'vitest'

import { firstName, homeOf, parseStoredSession, type Session } from '@/lib/session'

const member: Session = {
  role: 'member',
  token: 't',
  expiresAt: '2026-12-02T10:00:00Z',
  member: { id: 'm', fullName: 'Ayşe Yılmaz' } as never,
}
const coach: Session = { role: 'coach', token: 'c', expiresAt: '2026-12-02T10:00:00Z', coach: { id: 'c', fullName: 'Koç' } as never }

describe('session', () => {
  it('opens the member on their plans, the coach on the students, everyone else on sign-in', () => {
    expect(homeOf(member)).toBe('/uye')
    expect(homeOf(coach)).toBe('/koc')
    expect(homeOf(null)).toBe('/giris')
  })

  it('keeps a session past its first end: the server has moved it on, or answers 401', () => {
    expect(parseStoredSession(JSON.stringify({ ...member, expiresAt: '2020-01-01T00:00:00Z' }))).not.toBeNull()
  })

  it('reads back a stored session and drops anything malformed', () => {
    expect(parseStoredSession(JSON.stringify(member))).toEqual(member)
    expect(parseStoredSession(JSON.stringify(coach))).toEqual(coach)
    expect(parseStoredSession('{not json')).toBeNull()
    expect(parseStoredSession(JSON.stringify({ role: 'member', token: 't', expiresAt: member.expiresAt }))).toBeNull()
    expect(parseStoredSession(null)).toBeNull()
  })

  it('greets by first name', () => {
    expect(firstName('Ayşe Yılmaz')).toBe('Ayşe')
    expect(firstName('  Süleyman Emre Arlı ')).toBe('Süleyman')
  })
})
