import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MAX_AGE_MS, forgetAnswers, isKept, keepAnswers, restoreAnswers, type CacheStore } from '@/lib/queryCache'
import type { Session } from '@/lib/session'

const session = (id: string) => ({ role: 'member', token: 't', expiresAt: '', member: { id } }) as unknown as Session

function memoryStore() {
  const map = new Map<string, string>()
  const store: CacheStore = {
    getAllKeys: async () => [...map.keys()],
    getMany: async (keys) => keys.map((key) => [key, map.get(key) ?? null] as const),
    setItem: async (key, value) => void map.set(key, value),
    removeMany: async (keys) => keys.forEach((key) => map.delete(key)),
  }
  return { map, store }
}

describe('answers kept on the phone', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  async function saved(account = 'a') {
    const memory = memoryStore()
    const client = new QueryClient()
    const stop = keepAnswers(memory.store, client, session(account), '1')
    client.setQueryData(['member', 'training-plan'], { name: 'İtiş' })
    client.setQueryData(['coach', 'member', 'x'], { name: 'dosya' })
    await vi.advanceTimersByTimeAsync(2000)
    return { ...memory, client, stop }
  }

  it('gives the last answer back at the next opening, with its own age', async () => {
    const { store, map } = await saved()
    expect(map.size).toBe(1)
    const next = new QueryClient()
    expect(await restoreAnswers(store, next, session('a'), '1')).toBe(1)
    expect(next.getQueryData(['member', 'training-plan'])).toEqual({ name: 'İtiş' })
    expect(next.getQueryState(['member', 'training-plan'])?.dataUpdatedAt).toBeLessThan(Date.now())
  })

  it('never shows one account the other one\'s answers, and removes them', async () => {
    const { store, map } = await saved('a')
    const next = new QueryClient()
    expect(await restoreAnswers(store, next, session('b'), '1')).toBe(0)
    expect(next.getQueryData(['member', 'training-plan'])).toBeUndefined()
    expect(map.size).toBe(0)
  })

  it('drops what is too old or was written by another version', async () => {
    const old = await saved()
    expect(await restoreAnswers(old.store, new QueryClient(), session('a'), '1', Date.now() + MAX_AGE_MS + 10_000)).toBe(0)
    expect(old.map.size).toBe(0)
    const other = await saved()
    expect(await restoreAnswers(other.store, new QueryClient(), session('a'), '2')).toBe(0)
    expect(other.map.size).toBe(0)
  })

  it('writes nothing after signing out', async () => {
    const { store, map, client, stop } = await saved()
    client.setQueryData(['member', 'training-plan'], { name: 'Çekiş' })
    stop()
    await forgetAnswers(store)
    await vi.advanceTimersByTimeAsync(5000)
    expect(map.size).toBe(0)
  })

  it('keeps an unsent message whatever its age or version, and offers it again', async () => {
    const { store, client } = await saved()
    client.setQueryData(['outbox', 'me'], [{ key: 'k', body: 'Selam', at: '', after: null, status: 'sending' }])
    await vi.advanceTimersByTimeAsync(2000)
    const next = new QueryClient()
    await restoreAnswers(store, next, session('a'), '2', Date.now() + MAX_AGE_MS * 2)
    expect(next.getQueryData(['outbox', 'me'])).toMatchObject([{ body: 'Selam', status: 'failed' }])
  })

  it('survives a broken entry', async () => {
    const { store, map } = await saved()
    map.set('s2000.answers.m.a.bozuk', '{yarım')
    expect(await restoreAnswers(store, new QueryClient(), session('a'), '1')).toBe(1)
    expect(map.has('s2000.answers.m.a.bozuk')).toBe(false)
  })

  it('keeps the member\'s own answers and only the coach\'s lists', () => {
    expect(isKept(['member', 'intake'])).toBe(true)
    expect(isKept(['member', 'pending-logs', 'a'])).toBe(false)
    expect(isKept(['thread', 'me'])).toBe(true)
    expect(isKept(['thread', 'student-1'])).toBe(false)
    expect(isKept(['coach', 'members'])).toBe(true)
    expect(isKept(['coach', 'member', 'x', 'plans'])).toBe(false)
  })
})
