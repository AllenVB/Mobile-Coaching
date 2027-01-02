import { describe, expect, it } from 'vitest'

import { streakHint, streakLine, weekStreak } from '@/lib/streak'

const logs = (...days: string[]) => days.map((performedOn) => ({ performedOn }))
// 2026-12-28 is a Monday.
const TODAY = '2026-12-30'

describe('weekly streak', () => {
  it('counts weeks in a row and does not lose them while this week is running', () => {
    const past = logs('2026-12-21', '2026-12-24', '2026-12-14', '2026-12-20')
    expect(weekStreak(past, TODAY, 3)).toEqual({ weeks: 2, thisWeek: 0, needed: 2 })
    expect(weekStreak([...past, ...logs('2026-12-28', '2026-12-30')], TODAY, 3)).toEqual({ weeks: 3, thisWeek: 2, needed: 2 })
  })

  it('stops at a week with too little training', () => {
    expect(weekStreak(logs('2026-12-21', '2026-12-24', '2026-12-15', '2026-12-07', '2026-12-09'), TODAY, 3).weeks).toBe(1)
  })

  it('counts days, not records: two workouts on one day are one', () => {
    expect(weekStreak(logs('2026-12-28', '2026-12-28'), TODAY, 3)).toEqual({ weeks: 0, thisWeek: 1, needed: 2 })
  })

  it('asks for one day when the plan has one', () => {
    expect(weekStreak(logs('2026-12-22', '2026-12-29'), TODAY, 1)).toEqual({ weeks: 2, thisWeek: 1, needed: 1 })
  })

  it('leaves out a day in the future and says what is left', () => {
    const streak = weekStreak(logs('2027-01-01'), TODAY, 3)
    expect(streak.thisWeek).toBe(0)
    expect(streakHint(streak)).toContain('2 antrenman')
    expect(streakHint({ weeks: 2, thisWeek: 1, needed: 2 })).toContain('1 antrenman daha')
    expect(streakHint({ weeks: 2, thisWeek: 2, needed: 2 })).toContain('tamam')
  })
})

describe('streakLine', () => {
  it('says the streak and how this week stands', () => {
    expect(streakLine({ weeks: 8, thisWeek: 2, needed: 2 })).toBe('8 haftalık seri. Bu hafta tamam.')
    expect(streakLine({ weeks: 8, thisWeek: 1, needed: 2 })).toBe('8 haftalık seri. Bu hafta 1 antrenman daha.')
    expect(streakLine({ weeks: 0, thisWeek: 0, needed: 2 })).toBe('Bu hafta 2 antrenman yap, serin başlasın.')
  })
})
