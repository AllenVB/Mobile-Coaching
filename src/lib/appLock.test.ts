import { describe, expect, it } from 'vitest'

import { LOCK_AFTER_MS, awayTooLong } from '@/lib/appLock'

describe('app lock', () => {
  it('locks after a long time away, not after a rest between sets', () => {
    expect(awayTooLong(null, 1_000_000)).toBe(false)
    expect(awayTooLong(0, 3 * 60_000)).toBe(false)
    expect(awayTooLong(0, LOCK_AFTER_MS)).toBe(true)
  })
})
