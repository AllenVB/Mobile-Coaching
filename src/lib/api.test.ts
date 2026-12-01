import { describe, expect, it, vi } from 'vitest'

import { ApiError, createApi, errorMessageOf } from '@/lib/api'

function respond(status: number, body?: unknown) {
  return vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }))
}

describe('api client', () => {
  it('sends JSON with the bearer token and the build number, and reads the answer', async () => {
    const fetchImpl = respond(200, { ok: true })
    const api = createApi({ baseUrl: 'https://s2000coaching.me', clientVersion: '42', fetchImpl })
    await expect(api('/api/member/me', { token: 'abc', method: 'PUT', body: { a: 1 } })).resolves.toEqual({ ok: true })
    expect(fetchImpl).toHaveBeenCalledWith('https://s2000coaching.me/api/member/me', {
      method: 'PUT',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer abc', 'X-Client-Version': '42' },
      body: '{"a":1}',
    })
  })

  it('reads "nothing assigned" (204) as null', async () => {
    const api = createApi({ baseUrl: '', fetchImpl: respond(204) })
    await expect(api('/api/member/training-plan')).resolves.toBeNull()
  })

  it("turns the server's error text into the error message", async () => {
    const api = createApi({ baseUrl: '', fetchImpl: respond(401, { messages: ['E-posta adresi veya şifre hatalı.'] }) })
    const failure = await api('/x').catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ApiError)
    expect((failure as ApiError).status).toBe(401)
    expect((failure as ApiError).message).toBe('E-posta adresi veya şifre hatalı.')
  })

  it('says plainly when the server cannot be reached or the app is too old', async () => {
    const api = createApi({ baseUrl: '', fetchImpl: vi.fn(async () => Promise.reject(new TypeError('Network request failed'))) })
    await expect(api('/x')).rejects.toMatchObject({ status: 0, message: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.' })
    expect(errorMessageOf(null, 426)).toContain('güncelle')
  })
})
