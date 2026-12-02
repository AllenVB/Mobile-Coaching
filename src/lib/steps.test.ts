import { describe, expect, it } from 'vitest'

import { dailyTotals, MIN_SYNC_INTERVAL_MS, parseStepsSetting, syncDue } from '@/lib/steps'

describe('daily steps', () => {
  it('sums buckets per Istanbul day, rounds, drops empty ones and caps a day', () => {
    expect(
      dailyTotals([
        { startDate: '2026-12-01T21:00:00.000Z', value: 4200.6 }, // midnight in Istanbul, 2 December
        { startDate: '2026-12-02T21:00:00.000Z', value: 0 },
        { startDate: '2026-11-30T21:00:00.000Z', value: 250000 },
        { startDate: '2026-11-30T21:00:00.000Z', value: Number.NaN },
      ]),
    ).toEqual([
      { date: '2026-12-01', steps: 200000 },
      { date: '2026-12-02', steps: 4201 },
    ])
  })
})

describe('steps setting', () => {
  it('is off unless stored as on', () => {
    expect(parseStepsSetting(null)).toEqual({ enabled: false, lastSyncAt: null })
    expect(parseStepsSetting('{"enabled":true,"lastSyncAt":5}')).toEqual({ enabled: true, lastSyncAt: 5 })
    expect(parseStepsSetting('bozuk')).toEqual({ enabled: false, lastSyncAt: null })
  })

  it('sends at most every half hour unless forced', () => {
    const now = 10 * MIN_SYNC_INTERVAL_MS
    expect(syncDue({ enabled: false, lastSyncAt: null }, now)).toBe(false)
    expect(syncDue({ enabled: true, lastSyncAt: null }, now)).toBe(true)
    expect(syncDue({ enabled: true, lastSyncAt: now - 60_000 }, now)).toBe(false)
    expect(syncDue({ enabled: true, lastSyncAt: now - 60_000 }, now, true)).toBe(true)
    expect(syncDue({ enabled: true, lastSyncAt: now - MIN_SYNC_INTERVAL_MS }, now)).toBe(true)
  })
})
