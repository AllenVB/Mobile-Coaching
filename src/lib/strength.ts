import { RELIABLE_REPS, daysBetween, type Lift, type LiftPoint } from '@/lib/liftProgress'
import { shiftDay } from '@/lib/workout'
import type { StrengthRow } from '@/types/overview'

/**
 * "1RM takibi" for the coach: the best estimated 1RM of the last weeks against the best of the same number of weeks
 * before them. Bests are compared rather than the last workout, so one tired day does not read as getting weaker.
 */

export const STRENGTH_PERIODS = [
  { value: '28', label: '4 hafta' },
  { value: '56', label: '8 hafta' },
  { value: '84', label: '12 hafta' },
] as const
export type StrengthPeriod = (typeof STRENGTH_PERIODS)[number]['value']

/** Within this many percent either way it is the same strength: an estimate moves that much from rep to rep. */
export const SAME_PERCENT = 2.5

export type LiftState = 'down' | 'flat' | 'up' | 'new' | 'stopped'

export interface LiftChange {
  state: LiftState
  /** To one decimal; null when there is nothing to compare with. */
  percent: number | null
}

export function liftChange(previousKg: number | null, recentKg: number | null): LiftChange {
  if (previousKg === null || previousKg <= 0) return { state: 'new', percent: null }
  if (recentKg === null) return { state: 'stopped', percent: null }
  const percent = Math.round(((recentKg - previousKg) / previousKg) * 1000) / 10
  return { state: percent >= SAME_PERCENT ? 'up' : percent <= -SAME_PERCENT ? 'down' : 'flat', percent }
}

/** "+4,2 %" the Turkish way: "+%4,2". */
export function percentLabel(percent: number): string {
  const size = Math.abs(percent).toLocaleString('tr-TR', { maximumFractionDigits: 1 })
  return percent === 0 ? '%0' : `${percent > 0 ? '+' : '−'}%${size}`
}

export interface StudentStrength {
  memberId: string
  fullName: string
  up: number
  flat: number
  down: number
  /** The exercises done in both stretches. */
  compared: number
  /** Their average change; null when nothing could be compared. */
  average: number | null
  /** Where the student as a whole is going, by the average. */
  state: 'up' | 'flat' | 'down' | null
  best: { name: string; percent: number } | null
  worst: { name: string; percent: number } | null
}

export function studentStrength(row: StrengthRow): StudentStrength {
  const changes = row.lifts.flatMap((lift) => {
    const change = liftChange(lift.previousKg, lift.recentKg)
    return change.percent === null ? [] : [{ name: lift.exerciseName, state: change.state, percent: change.percent }]
  })
  const count = (state: LiftState) => changes.filter((change) => change.state === state).length
  const average = changes.length === 0 ? null : Math.round((changes.reduce((sum, change) => sum + change.percent, 0) / changes.length) * 10) / 10
  const sorted = [...changes].sort((a, b) => b.percent - a.percent)
  const top = sorted.at(0)
  const bottom = sorted.at(-1)
  return {
    memberId: row.memberId,
    fullName: row.fullName,
    up: count('up'),
    flat: count('flat'),
    down: count('down'),
    compared: changes.length,
    average,
    state: average === null ? null : average >= SAME_PERCENT ? 'up' : average <= -SAME_PERCENT ? 'down' : 'flat',
    best: top?.state === 'up' ? { name: top.name, percent: top.percent } : null,
    worst: bottom?.state === 'down' ? { name: bottom.name, percent: bottom.percent } : null,
  }
}

export type StrengthFilter = 'hepsi' | 'down' | 'flat' | 'up'

/** The ones losing strength first; those with nothing to compare last. */
export function strengthRoster(rows: readonly StrengthRow[]): StudentStrength[] {
  return rows.map(studentStrength).sort((a, b) => {
    if (a.average === null || b.average === null) return Number(a.average === null) - Number(b.average === null) || a.fullName.localeCompare(b.fullName, 'tr-TR')
    return a.average - b.average || a.fullName.localeCompare(b.fullName, 'tr-TR')
  })
}

export function strengthFilters(roster: readonly StudentStrength[]): { value: StrengthFilter; label: string }[] {
  const count = (state: StudentStrength['state']) => roster.filter((student) => student.state === state).length
  return [
    { value: 'hepsi', label: `Hepsi (${roster.length})` },
    { value: 'down', label: `Gerileyen (${count('down')})` },
    { value: 'flat', label: `Aynı kalan (${count('flat')})` },
    { value: 'up', label: `Yükselen (${count('up')})` },
  ]
}

export interface LiftCard {
  lift: Lift
  change: LiftChange
  previousKg: number | null
  recentKg: number | null
  /** Both stretches' workouts, oldest first, for the small chart. */
  points: LiftPoint[]
  /** The first day of the later stretch. */
  recentFrom: string
}

const STATE_ORDER: LiftState[] = ['down', 'flat', 'up', 'new', 'stopped']

/** One student's exercises over the two stretches, the ones going down first. Ones done in neither are left out. */
export function liftCards(lifts: readonly Lift[], today: string, days: number): LiftCard[] {
  const recentFrom = shiftDay(today, -(days - 1))
  const previousFrom = shiftDay(recentFrom, -days)
  const best = (points: readonly LiftPoint[]) => {
    // More than twelve reps is too rough an estimate to compare; the server's report leaves them out as well.
    const kg = points.filter((point) => point.reps === undefined || point.reps <= RELIABLE_REPS).map((point) => point.estimatedOneRepMaxKg)
    return kg.length === 0 ? null : Math.max(...kg)
  }
  return lifts
    .map((lift) => {
      const points = lift.points.filter((point) => point.on >= previousFrom && point.on <= today)
      const previousKg = best(points.filter((point) => point.on < recentFrom))
      const recentKg = best(points.filter((point) => point.on >= recentFrom))
      return { lift, points, previousKg, recentKg, recentFrom, change: liftChange(previousKg, recentKg) }
    })
    .filter((card) => card.previousKg !== null || card.recentKg !== null)
    .sort(
      (a, b) =>
        STATE_ORDER.indexOf(a.change.state) - STATE_ORDER.indexOf(b.change.state) ||
        (a.change.percent ?? 0) - (b.change.percent ?? 0) ||
        a.lift.name.localeCompare(b.lift.name, 'tr-TR'),
    )
}

/** The small chart never zooms in on less than this share of the 1RM: a kilo up and down must not look like a mountain. */
const LEAST_RANGE = 0.2
const EDGE = 6

/** Where the small chart's points go, on a real time axis that is the same for every exercise. */
export function sparkMarks(
  card: LiftCard,
  { today, days, width, height }: { today: string; days: number; width: number; height: number },
): { marks: { x: number; y: number }[]; previousY: number | null; recentX: number } {
  const start = shiftDay(card.recentFrom, -days)
  const span = Math.max(1, daysBetween(start, today))
  const at = (day: string) => EDGE + (daysBetween(start, day) / span) * (width - EDGE * 2)
  const values = [...card.points.map((point) => point.estimatedOneRepMaxKg), ...(card.previousKg === null ? [] : [card.previousKg])]
  const low = Math.min(...values)
  const high = Math.max(...values)
  const middle = (low + high) / 2
  const range = Math.max(high - low, middle * LEAST_RANGE) || 1
  const up = (kg: number) => height / 2 - ((kg - middle) / range) * (height - EDGE * 2)
  return {
    marks: card.points.map((point) => ({ x: at(point.on), y: up(point.estimatedOneRepMaxKg) })),
    previousY: card.previousKg === null ? null : up(card.previousKg),
    recentX: at(card.recentFrom),
  }
}

/** The student before and after this one in the coach's order; null at the ends and for one not in it. */
export function neighbours(roster: readonly StudentStrength[], memberId: string): { previous: StudentStrength | null; next: StudentStrength | null } {
  const index = roster.findIndex((student) => student.memberId === memberId)
  if (index < 0) return { previous: null, next: null }
  return { previous: roster[index - 1] ?? null, next: roster[index + 1] ?? null }
}
