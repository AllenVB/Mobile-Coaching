import { describe, expect, it } from 'vitest'

import { canSaveShares, shareOf, sharesTotal, sourceNote, stepShare } from './muscleShares'

describe('muscle shares', () => {
  it('should add a muscle in the muscles own order and drop it at zero', () => {
    const start = [{ muscle: 'TRICEPS' as const, share: 20 }]
    const added = stepShare(start, 'GOGUS', 5)
    expect(added.map((entry) => entry.muscle)).toEqual(['GOGUS', 'TRICEPS'])
    expect(shareOf(added, 'GOGUS')).toBe(5)
    expect(stepShare(added, 'GOGUS', -5)).toEqual(start)
  })

  it('should keep a share between 0 and 100', () => {
    expect(shareOf(stepShare([{ muscle: 'GOGUS', share: 100 }], 'GOGUS', 5), 'GOGUS')).toBe(100)
    expect(stepShare([], 'GOGUS', -5)).toEqual([])
  })

  it('should save nothing or exactly 100', () => {
    expect(canSaveShares([])).toBe(true)
    expect(canSaveShares([{ muscle: 'GOGUS', share: 60 }, { muscle: 'TRICEPS', share: 40 }])).toBe(true)
    expect(canSaveShares([{ muscle: 'GOGUS', share: 60 }])).toBe(false)
    expect(sharesTotal([{ muscle: 'GOGUS', share: 60 }, { muscle: 'TRICEPS', share: 25 }])).toBe(85)
  })

  it('should say where the split comes from', () => {
    expect(sourceNote('NAME')).toBe('addan')
    expect(sourceNote('GROUP')).toBe('gruptan')
    expect(sourceNote('NONE')).toBe('kas yok')
    expect(sourceNote('NAMED')).toBe('')
    expect(sourceNote(undefined)).toBe('')
  })
})
