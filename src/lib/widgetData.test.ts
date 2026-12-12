import { describe, expect, it } from 'vitest'

import { widgetLines, workoutsThisWeek } from './widgetData'

describe('workoutsThisWeek', () => {
  it('shouldCountFromThisWeeksMondayToToday', () => {
    const logs = [{ performedOn: '2026-12-06' }, { performedOn: '2026-12-07' }, { performedOn: '2026-12-09' }, { performedOn: '2026-12-11' }]

    expect(workoutsThisWeek(logs, '2026-12-10')).toBe(2)
  })
})

describe('widgetLines', () => {
  it('shouldShowTheNextDayAndTheWeekAgainstThePlan', () => {
    expect(widgetLines({ dayName: 'Gün 2 – İtiş', loggedToday: false, weekWorkouts: 1, plannedDays: 4 })).toEqual({
      kicker: 'Sıradaki antrenman',
      title: 'Gün 2 – İtiş',
      detail: 'Bu hafta 1/4 antrenman',
    })
  })

  it('shouldSayTodayIsDoneOnceLogged', () => {
    expect(widgetLines({ dayName: 'Gün 2', loggedToday: true, weekWorkouts: 2, plannedDays: 4 }).title).toBe('Kaydın hazır ✓')
  })

  it('shouldSayThePlanIsComingWithoutOne', () => {
    expect(widgetLines({ dayName: null, loggedToday: false, weekWorkouts: 0, plannedDays: 0 })).toMatchObject({ title: 'Hazırlanıyor' })
  })
})
