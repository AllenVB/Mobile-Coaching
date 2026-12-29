import { describe, expect, it } from 'vitest'

import { progressHtml } from '@/lib/progressHtml'
import { buildProgressReport } from '@/lib/progressReport'
import type { CheckIn } from '@/types/checkIn'
import type { Measurement } from '@/types/measurement'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { TrainingStats, WorkoutLog } from '@/types/training'

const TODAY = '2026-12-29' // the period starts on 30 Nov
const NOTHING = { memberName: 'Ayşe <b>', today: TODAY, measurements: [], monthly: [], workouts: [], stats: null, checkIns: [] }

const measured = (measuredOn: string, weightKg: number, waistCm: number | null = null) => ({ measuredOn, weightKg, waistCm, chestCm: null, hipCm: null, armCm: null, thighCm: null }) as Measurement
const table = (recordedOn: string, weightKg: number | null, waistCm: number | null = null) => ({ recordedOn, weightKg, waistCm, chestCm: null, hipCm: null, armCm: null, thighCm: null }) as MonthlyRecord
const workout = (performedOn: string, ...sets: [number, number | null][]) => ({ performedOn, sets: sets.map(([reps, weightKg]) => ({ reps, weightKg })) }) as WorkoutLog
const checkIn = (weekStart: string, sleep: number, dietAdherencePercent: number | null) => ({ weekStart, sleep, stress: 2, energy: 4, hunger: 3, dietAdherencePercent }) as CheckIn
const stats = (...exercises: { name: string; points: [string, number, number?][] }[]) =>
  ({
    exercises: exercises.map(({ name, points }) => ({ exerciseId: name, name, progress: points.map(([on, estimatedOneRepMaxKg, reps]) => ({ on, estimatedOneRepMaxKg, reps, weightKg: 1 })) })),
    weeklyVolume: [],
  }) as unknown as TrainingStats

describe('buildProgressReport', () => {
  it('measures the change from the last value before the period, over both ways of entering it', () => {
    const report = buildProgressReport({
      ...NOTHING,
      measurements: [measured('2026-10-01', 90), measured('2026-11-20', 84.5, 90), measured('2026-12-20', 83)],
      monthly: [table('2026-12-28', 82.4, null)],
    })
    // The waist was measured once only, before the period: there is nothing to compare.
    expect(report.measurements).toEqual([{ label: 'Kilo', unit: 'kg', start: 84.5, end: 82.4, change: -2.1 }])
  })

  it('starts inside the period when nothing came before, and needs two values', () => {
    expect(buildProgressReport({ ...NOTHING, monthly: [table('2026-12-01', 80), table('2026-12-28', 79)] }).measurements[0]).toMatchObject({ start: 80, end: 79 })
    expect(buildProgressReport({ ...NOTHING, monthly: [table('2026-12-01', 80)] }).measurements).toEqual([])
  })

  it('counts the training days, weeks, sets and volume of the thirty days', () => {
    const report = buildProgressReport({
      ...NOTHING,
      workouts: [workout('2026-12-29', [10, 50], [8, null]), workout('2026-12-29', [5, 100]), workout('2026-12-10', [10, 20]), workout('2026-11-30', [1, 10]), workout('2026-11-29', [10, 500]), workout('2026-10-30', [1, 1])],
    })
    // 30 Nov is in the period but 29 days ago, past the last four weeks.
    expect(report.workouts).toEqual({ days: 3, previousDays: 1, activeWeeks: 2, sets: 5, volumeKg: 1210 })
  })

  it('lists the exercises done on two days by how the 1RM moved, the falling ones too', () => {
    const report = buildProgressReport({
      ...NOTHING,
      stats: stats(
        { name: 'Bench', points: [['2026-11-01', 60], ['2026-12-01', 80], ['2026-12-20', 85]] },
        { name: 'Squat', points: [['2026-12-02', 100], ['2026-12-10', 112], ['2026-12-20', 108]] },
        { name: 'Row', points: [['2026-12-02', 70], ['2026-12-20', 66.5]] },
        { name: 'Curl', points: [['2026-12-02', 30]] },
        { name: 'Yüksek tekrar', points: [['2026-12-02', 30, 10], ['2026-12-20', 60, 20]] },
      ),
    })
    expect(report.lifts.map(({ exercise, firstKg, lastKg, change, sessions }) => [exercise, firstKg, lastKg, change, sessions])).toEqual([
      ['Squat', 100, 108, 8, 3],
      ['Bench', 80, 85, 5, 2],
      ['Row', 70, 66.5, -3.5, 2],
    ])
  })

  it('averages the check-ins, the adherence only where it was given', () => {
    const report = buildProgressReport({ ...NOTHING, checkIns: [checkIn('2026-11-16', 1, 0), checkIn('2026-11-30', 4, null), checkIn('2026-12-21', 5, 80)] })
    expect(report.checkIns).toEqual({ count: 2, sleep: 4.5, stress: 2, energy: 4, hunger: 3, adherence: 80 })
  })
})

describe('progressHtml', () => {
  it('writes what people typed as text and keeps the note lines to the coach', () => {
    const report = buildProgressReport({ ...NOTHING, stats: stats({ name: 'Row <i>', points: [['2026-12-02', 50], ['2026-12-20', 50]] }) })
    const html = progressHtml(report, { coach: true })
    expect(html).toContain('Ayşe &lt;b&gt;')
    expect(html).toContain('Row &lt;i&gt;')
    expect(html).not.toMatch(/Ayşe <b>|Row <i>|NaN|undefined|Infinity/)
    expect(html).toContain('Koçun notu')
    expect(progressHtml(report, { coach: false })).not.toContain('Koçun notu')
  })

  it('says so when there is nothing in a section', () => {
    const html = progressHtml(buildProgressReport(NOTHING), { coach: false })
    expect(html).toContain('30 Kasım – 29 Aralık 2026')
    expect(html).toContain('karşılaştırılacak iki ölçüm yok')
    expect(html).toContain('Bu dönemde haftalık takip girilmedi.')
    expect(html).not.toMatch(/NaN|undefined|null/)
  })
})
