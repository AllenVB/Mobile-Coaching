import { describe, expect, it, vi } from 'vitest'

import type { ApiRequest } from '@/lib/api'
import { codeLinkOf, readLastEmail, rememberEmail, signInWith } from '@/lib/signIn'

describe('sign-in', () => {
  it('lets the server say whose account it is', async () => {
    const coach = { token: 'c', expiresAt: 'x', coach: { id: '1' } }
    const member = { token: 'm', expiresAt: 'x', member: { id: '2' } }
    const request = vi.fn()
    request.mockResolvedValueOnce({ role: 'COACH', coach, member: null }).mockResolvedValueOnce({ role: 'MEMBER', coach: null, member })
    expect(await signInWith(request as unknown as ApiRequest, ' koc@example.com ', 'p')).toEqual({ role: 'coach', ...coach })
    expect(await signInWith(request as unknown as ApiRequest, 'uye@example.com', 'p')).toEqual({ role: 'member', ...member })
    expect(request).toHaveBeenNthCalledWith(1, '/api/auth/login', { method: 'POST', body: { email: 'koc@example.com', password: 'p' } })
  })

  it('reads the link in a code e-mail and ignores anything else', () => {
    expect(codeLinkOf({ adim: 'sifre', kod: '123456', eposta: 'a@b.co' })).toEqual({ step: 'reset', code: '123456', email: 'a@b.co' })
    expect(codeLinkOf({ adim: 'onay', kod: '123456', eposta: 'a@b.co' })?.step).toBe('verify')
    expect(codeLinkOf({})).toBeNull()
    expect(codeLinkOf({ adim: 'sifre', kod: '12', eposta: 'a@b.co' })).toBeNull()
    expect(codeLinkOf({ adim: 'baska', kod: '123456', eposta: 'a@b.co' })).toBeNull()
    expect(codeLinkOf({ adim: 'sifre', kod: ['123456', '654321'], eposta: 'a@b.co' })).toBeNull()
  })

  it('remembers the last address', async () => {
    const map = new Map<string, string>()
    const store = {
      getItem: async (key: string) => map.get(key) ?? null,
      setItem: async (key: string, value: string) => void map.set(key, value),
      removeItem: async (key: string) => void map.delete(key),
    }
    expect(await readLastEmail(store)).toBe('')
    await rememberEmail(store, ' ayse@example.com ')
    expect(await readLastEmail(store)).toBe('ayse@example.com')
  })
})
