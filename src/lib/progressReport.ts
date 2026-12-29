import { RELIABLE_REPS, daysBetween, type LiftPoint } from '@/lib/liftProgress'
import { shiftDay } from '@/lib/workout'
import type { CheckIn } from '@/types/checkIn'
import { MEASURE_FIELDS, type Measurement } from '@/types/measurement'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { TrainingStats, WorkoutLog } from '@/types/training'

/**
 * "Aylık ilerleme raporu" (website: lib/progressReport.ts): a student's last thirty days, from what they already
 * logged. Pure, so every figure is tested without a clock; `progressHtml.ts` only lays it out. The lifts are compared
 * by estimated 1RM here, as everywhere in the app, where the website goes by the heaviest set.
 */
export interface ProgressReport {
  memberName: string
  from: string
  to: string
  measurements: MeasureChange[]
  workouts: { days: number; previousDays: number; activeWeeks: number; sets: number; volumeKg: number }
  lifts: LiftChangeRow[]
  checkIns: { count: number; sleep: number | null; stress: number | null; energy: number | null; hunger: number | null; adherence: number | null }
}

/** One body measure: the last value before the period (or the first inside it) against the last one inside. */
export interface MeasureChange {
  label: string
  unit: string
  start: number
  end: number
  change: number
}

/** An exercise's estimated 1RM on its first and last day in the period. */
export interface LiftChangeRow {
  exercise: string
  firstKg: number
  lastKg: number
  change: number
  sessions: number
  points: LiftPoint[]
}

export const REPORT_DAYS = 30
const MAX_LIFTS = 12

const round1 = (value: number) => Math.round(value * 10) / 10
const average = (values: number[]) => (values.length === 0 ? null : round1(values.reduce((a, b) => a + b, 0) / values.length))

export function buildProgressReport(input: {
  memberName: string
  today: string
  measurements: readonly Measurement[]
  monthly: readonly MonthlyRecord[]
  workouts: readonly WorkoutLog[]
  stats: TrainingStats | null
  checkIns: readonly CheckIn[]
}): ProgressReport {
  const { today } = input
  const from = shiftDay(today, -(REPORT_DAYS - 1))
  const inPeriod = (day: string) => day >= from && day <= today

  const measurements: MeasureChange[] = []
  for (const { key, label, unit } of MEASURE_FIELDS) {
    // The weekly weigh-in and the monthly table are both the student's own figures; on one day the table wins.
    const byDay = new Map<string, number>()
    for (const row of input.measurements) if (row[key] !== null) byDay.set(row.measuredOn, Number(row[key]))
    for (const row of input.monthly) if (row[key] !== null) byDay.set(row.recordedOn, Number(row[key]))
    const values = [...byDay].sort(([a], [b]) => a.localeCompare(b))
    const inside = values.filter(([day]) => inPeriod(day))
    const start = values.filter(([day]) => day < from).at(-1) ?? inside[0]
    const end = inside.at(-1)
    if (!start || !end || start === end) continue
    measurements.push({ label, unit, start: start[1], end: end[1], change: round1(end[1] - start[1]) })
  }

  const logs = input.workouts.filter((log) => inPeriod(log.performedOn))
  const days = new Set(logs.map((log) => log.performedOn))
  const previousFrom = shiftDay(from, -REPORT_DAYS)
  const previousDays = new Set(input.workouts.map((log) => log.performedOn).filter((day) => day >= previousFrom && day < from))
  const activeWeeks = new Set([...days].map((day) => daysBetween(day, today)).filter((age) => age < 28).map((age) => Math.floor(age / 7)))
  const sets = logs.flatMap((log) => log.sets)

  // The exercises done on at least two days: the most trained ones when there are many, so one going down is not left
  // out for going down. Most improved first.
  const lifts = (input.stats?.exercises ?? [])
    .flatMap((exercise): LiftChangeRow[] => {
      const points = exercise.progress.filter((point) => inPeriod(point.on) && (point.reps === undefined || point.reps <= RELIABLE_REPS))
      if (points.length < 2) return []
      const firstKg = points[0].estimatedOneRepMaxKg
      const lastKg = points[points.length - 1].estimatedOneRepMaxKg
      return [{ exercise: exercise.name, firstKg, lastKg, change: round1(lastKg - firstKg), sessions: points.length, points }]
    })
    .sort((a, b) => b.sessions - a.sessions || a.exercise.localeCompare(b.exercise, 'tr-TR'))
    .slice(0, MAX_LIFTS)
    .sort((a, b) => b.change - a.change || a.exercise.localeCompare(b.exercise, 'tr-TR'))

  // A week that started a few days before the period still mostly belongs to it.
  const checkIns = input.checkIns.filter((checkIn) => checkIn.weekStart >= shiftDay(from, -4) && checkIn.weekStart <= today)

  return {
    memberName: input.memberName,
    from,
    to: today,
    measurements,
    workouts: {
      days: days.size,
      previousDays: previousDays.size,
      activeWeeks: activeWeeks.size,
      sets: sets.length,
      volumeKg: Math.round(sets.reduce((sum, set) => sum + (set.weightKg ?? 0) * set.reps, 0)),
    },
    lifts,
    checkIns: {
      count: checkIns.length,
      sleep: average(checkIns.map((checkIn) => checkIn.sleep)),
      stress: average(checkIns.map((checkIn) => checkIn.stress)),
      energy: average(checkIns.map((checkIn) => checkIn.energy)),
      hunger: average(checkIns.map((checkIn) => checkIn.hunger)),
      adherence: average(checkIns.flatMap((checkIn) => (checkIn.dietAdherencePercent === null ? [] : [checkIn.dietAdherencePercent]))),
    },
  }
}
