import { describe, expect, it } from 'vitest'

import {
  WEEKLY_TARGETS,
  balances,
  emblemCaption,
  exercisesFor,
  perWeek,
  sinceText,
  weekTints,
  weekSummary,
  zoneAdvice,
  zoneColor,
  zoneOf,
} from '@/lib/muscleVolume'
import { MUSCLES, type Exercise, type Muscle } from '@/types/training'

function exercise(name: string, shares: [Muscle, number][]): Exercise {
  return {
    id: name,
    name,
    muscleGroup: null,
    videoUrl: null,
    video: null,
    note: null,
    hasImage: false,
    imageUpdatedAt: null,
    effectiveMuscleShares: shares.map(([muscle, share]) => ({ muscle, share })),
  }
}

describe('WEEKLY_TARGETS', () => {
  it('has a sensible range for every muscle', () => {
    for (const { value } of MUSCLES) {
      const { min, max } = WEEKLY_TARGETS[value]
      expect(min).toBeGreaterThan(0)
      expect(max).toBeGreaterThan(min)
    }
  })
})

describe('zoneOf', () => {
  it('places a week of chest sets against 10–20', () => {
    expect(zoneOf('GOGUS', 0)).toBe('none')
    expect(zoneOf('GOGUS', 4)).toBe('low')
    expect(zoneOf('GOGUS', 5)).toBe('maintain')
    expect(zoneOf('GOGUS', 10)).toBe('target')
    expect(zoneOf('GOGUS', 20)).toBe('target')
    expect(zoneOf('GOGUS', 20.5)).toBe('high')
  })

  it('asks less of a muscle compound lifts already load', () => {
    expect(zoneOf('ON_OMUZ', 4)).toBe('target')
    expect(zoneOf('GOGUS', 4)).toBe('low')
  })
})

describe('zoneAdvice', () => {
  it('says how many sets are missing and warns past thirty', () => {
    expect(zoneAdvice('GOGUS', 6.5)).toContain('4 set daha')
    expect(zoneAdvice('GOGUS', 15)).toContain('Böyle devam')
    expect(zoneAdvice('GOGUS', 32)).toContain('ek fayda görülmüyor')
  })
})

describe('perWeek', () => {
  it('keeps a week as it is and averages a month per week', () => {
    expect(perWeek(12, 7)).toBe(12)
    expect(perWeek(30, 30)).toBe(7)
  })
})

describe('weekSummary', () => {
  it('counts the zones and names the muscles furthest behind, unworked first', () => {
    const sets: Partial<Record<Muscle, number>> = { GOGUS: 12, KANAT: 5, ARKA_BACAK: 2 }
    const { counts, behind } = weekSummary((muscle) => sets[muscle] ?? 0)

    expect(counts.target).toBe(1)
    expect(counts.maintain).toBe(1)
    expect(counts.low).toBe(1)
    expect(counts.none).toBe(MUSCLES.length - 3)
    expect(behind).toHaveLength(3)
    expect(behind.every((row) => row.sets === 0)).toBe(true)
  })
})

describe('balances', () => {
  it('flags pushing far more than pulling and names what falls behind', () => {
    const sets: Partial<Record<Muscle, number>> = { GOGUS: 12, TRICEPS: 6, KANAT: 8, BICEPS: 2, ON_BACAK: 10, ARKA_BACAK: 9 }
    const [pushPull, quadHam, frontBack] = balances((muscle) => sets[muscle] ?? 0)

    expect(pushPull.verdict).toBe('left')
    expect(pushPull.ratio).toBeCloseTo(1.8)
    expect(pushPull.text).toBe('İtiş, çekiş tarafının 1,8 katı: sırt, arka omuz ve biceps geride kalıyor.')
    expect(quadHam.verdict).toBe('balanced')
    expect(frontBack.verdict).toBe('balanced')
  })

  it('tells an untrained side and an empty pair apart', () => {
    const sets: Partial<Record<Muscle, number>> = { ON_BACAK: 10 }
    const [pushPull, quadHam] = balances((muscle) => sets[muscle] ?? 0)

    expect(pushPull.verdict).toBe('empty')
    expect(quadHam.verdict).toBe('left')
    expect(quadHam.text).toContain('Arka bacak tarafı hiç çalışılmamış')
  })
})

describe('sinceText', () => {
  it('reads the days since the muscle was last worked', () => {
    expect(sinceText('2026-12-05', '2026-12-05')).toEqual({ text: 'bugün', recent: true })
    expect(sinceText('2026-12-04', '2026-12-05')).toEqual({ text: 'dün', recent: true })
    expect(sinceText('2026-11-30', '2026-12-05')).toEqual({ text: '5 gün önce', recent: false })
    expect(sinceText(null, '2026-12-05')).toBeNull()
  })
})

describe('exercisesFor', () => {
  it('puts exercises the muscle is the focus of first, then by share', () => {
    const catalogue = [
      exercise('Bench Press', [['GOGUS', 60], ['ON_OMUZ', 20], ['TRICEPS', 20]]),
      exercise('Pushdown', [['TRICEPS', 100]]),
      exercise('Dips', [['GOGUS', 45], ['TRICEPS', 40], ['ON_OMUZ', 15]]),
      exercise('Close Grip Bench', [['TRICEPS', 50], ['GOGUS', 35], ['ON_OMUZ', 15]]),
      exercise('Squat', [['ON_BACAK', 50], ['KALCA', 30]]),
    ]

    const picks = exercisesFor('TRICEPS', catalogue)

    expect(picks.map((pick) => pick.exercise.name)).toEqual(['Pushdown', 'Close Grip Bench', 'Dips', 'Bench Press'])
    expect(picks[0].focus).toBe(true)
    expect(picks[2]).toMatchObject({ share: 40, focus: false })
  })
})

describe('home emblem', () => {
  const load = {
    days: 7,
    from: '2026-11-29',
    to: '2026-12-05',
    workouts: 3,
    muscles: [
      { muscle: 'GOGUS' as const, sets: 12 },
      { muscle: 'KANAT' as const, sets: 4 },
      { muscle: 'BICEPS' as const, sets: 0 },
    ],
  }

  it('colours only the worked muscles by their weekly zone', () => {
    const tints = weekTints(load)
    expect([...tints.keys()]).toEqual(['GOGUS', 'KANAT'])
    expect(tints.get('GOGUS')).toBe(zoneColor('target'))
    expect(tints.get('KANAT')).toBe(zoneColor('low'))
    expect(weekTints(null).size).toBe(0)
  })

  it('says how the week went, or what will fill the figure', () => {
    expect(emblemCaption(load)).toBe('Son 7 gün: 3 antrenman, 1 kas hedefte · incelemek için dokun')
    expect(emblemCaption({ ...load, muscles: [] })).toBe('Son 7 gün: 3 antrenman · incelemek için dokun')
    expect(emblemCaption(null)).toContain('Antrenman girdikçe')
    expect(emblemCaption({ ...load, workouts: 0, muscles: [] })).toContain('Antrenman girdikçe')
  })
})
