import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/lib/api'
import {
  cacheLogs,
  cachePlan,
  clearCachedPlan,
  enqueueWorkoutLog,
  flushPendingLogs,
  isNetworkError,
  pendingLogsOf,
  readCachedLogs,
  readCachedPlan,
  readPendingLogs,
  type KeyValueStore,
} from '@/lib/offline'
import type { SaveWorkoutLogInput, TrainingPlan } from '@/types/training'

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>()
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => void map.set(key, value),
    removeItem: async (key) => void map.delete(key),
  }
}

const log = (dayId: string, performedOn: string, note = ''): SaveWorkoutLogInput => ({ dayId, performedOn, note, sets: [] })
const offline = new ApiError('Sunucuya ulaşılamadı.', 0)

describe('offline workout queue', () => {
  it('tells a lost connection from a server answer', () => {
    expect(isNetworkError(offline)).toBe(true)
    expect(isNetworkError(new ApiError('Hata', 400))).toBe(false)
    expect(isNetworkError(new TypeError('x'))).toBe(false)
  })

  it('replaces a queued workout for the same day and date, and keeps members apart', async () => {
    const store = memoryStore()
    await enqueueWorkoutLog(store, 'ayse', log('d1', '2026-12-01', 'ilk'), new Date('2026-12-01T10:00:00Z'))
    await enqueueWorkoutLog(store, 'ayse', log('d1', '2026-12-01', 'düzeltilmiş'), new Date('2026-12-01T10:05:00Z'))
    await enqueueWorkoutLog(store, 'ayse', log('d2', '2026-12-02'), new Date('2026-12-02T10:00:00Z'))
    await enqueueWorkoutLog(store, 'ali', log('d1', '2026-12-01'), new Date('2026-12-01T11:00:00Z'))

    const ayse = await pendingLogsOf(store, 'ayse')
    expect(ayse.map((item) => [item.input.dayId, item.input.note])).toEqual([
      ['d1', 'düzeltilmiş'],
      ['d2', ''],
    ])
    expect(await pendingLogsOf(store, 'ali')).toHaveLength(1)
  })

  it('sends in order and stops at a lost connection, leaving the rest queued', async () => {
    const store = memoryStore()
    await enqueueWorkoutLog(store, 'ayse', log('d1', '2026-12-01'), new Date('2026-12-01T10:00:00Z'))
    await enqueueWorkoutLog(store, 'ayse', log('d2', '2026-12-02'), new Date('2026-12-02T10:00:00Z'))
    const send = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(offline)

    expect(await flushPendingLogs(store, 'ayse', send)).toBe(1)
    expect((await pendingLogsOf(store, 'ayse')).map((item) => item.input.dayId)).toEqual(['d2'])
  })

  it('drops a workout the server refuses so it cannot block the others', async () => {
    const store = memoryStore()
    await enqueueWorkoutLog(store, 'ayse', log('silinen', '2026-12-01'), new Date('2026-12-01T10:00:00Z'))
    await enqueueWorkoutLog(store, 'ayse', log('d2', '2026-12-02'), new Date('2026-12-02T10:00:00Z'))
    await enqueueWorkoutLog(store, 'ali', log('d9', '2026-12-02'), new Date('2026-12-02T11:00:00Z'))
    const send = vi.fn().mockRejectedValueOnce(new ApiError('Gün bulunamadı', 404)).mockResolvedValueOnce({})

    expect(await flushPendingLogs(store, 'ayse', send)).toBe(2)
    expect(await pendingLogsOf(store, 'ayse')).toEqual([])
    expect(await readPendingLogs(store)).toHaveLength(1)
  })

  it('keeps the last plan per member and forgets it on sign-out', async () => {
    const store = memoryStore()
    const plan = { id: 'p1', name: 'Plan', days: [] } as unknown as TrainingPlan
    await cachePlan(store, 'ayse', plan)
    await cachePlan(store, 'ayse', null)
    expect(await readCachedPlan(store, 'ayse')).toEqual(plan)
    expect(await readCachedPlan(store, 'ali')).toBeNull()
    await cacheLogs(store, 'ayse', [{ id: 'l1' }])
    expect(await readCachedLogs(store, 'ayse')).toEqual([{ id: 'l1' }])
    await clearCachedPlan(store, 'ayse')
    expect(await readCachedPlan(store, 'ayse')).toBeNull()
    expect(await readCachedLogs(store, 'ayse')).toBeNull()
  })
})
