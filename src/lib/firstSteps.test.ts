import { describe, expect, it } from 'vitest'

import { firstSteps } from '@/lib/firstSteps'

const now = Date.parse('2026-12-29T10:00:00Z')
const fresh = { createdAt: '2026-12-28T10:00:00Z', consented: false, measurements: undefined, workouts: 0, hasPlan: false, now }

describe('first steps', () => {
  it('shows a new member what to do, and what waits for the coach', () => {
    const steps = firstSteps(fresh)!
    expect(steps.map((step) => step.done)).toEqual([false, false, false])
    expect(steps[2].waiting).toBe(true)
  })

  it('goes when everything is done, and never comes for an older account', () => {
    expect(firstSteps({ ...fresh, consented: true, measurements: 1, workouts: 2, hasPlan: true })).toBeNull()
    expect(firstSteps({ ...fresh, createdAt: '2026-10-01T10:00:00Z' })).toBeNull()
    expect(firstSteps({ ...fresh, createdAt: '' })).toBeNull()
  })

  it('waits until the records are known', () => {
    expect(firstSteps({ ...fresh, workouts: undefined })).toBeNull()
    expect(firstSteps({ ...fresh, consented: true })).toBeNull()
  })
})
