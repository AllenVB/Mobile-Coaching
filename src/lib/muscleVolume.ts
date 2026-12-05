import { MUSCLE_TONE } from '@/lib/muscleMap'
import type { MuscleLoad } from '@/types/muscleLoad'
import { MUSCLES, type Exercise, type Muscle } from '@/types/training'

/**
 * Weekly effective sets that make a good starting range per muscle. Research puts growth at roughly 10–20 sets a week
 * for most muscles (Schoenfeld et al. 2017; Pelland et al. 2024, where benefits level off past ~30 fractional sets);
 * muscles that compound lifts already load (front delts, traps, forearms, obliques, adductors) need fewer direct sets.
 * These are estimates to steer by, not rules.
 */
export const WEEKLY_TARGETS: Readonly<Record<Muscle, { min: number; max: number }>> = {
  GOGUS: { min: 10, max: 20 },
  TRAPEZ: { min: 4, max: 12 },
  KANAT: { min: 10, max: 20 },
  BEL: { min: 4, max: 10 },
  ON_OMUZ: { min: 4, max: 12 },
  YAN_OMUZ: { min: 8, max: 20 },
  ARKA_OMUZ: { min: 8, max: 20 },
  BICEPS: { min: 8, max: 20 },
  TRICEPS: { min: 8, max: 20 },
  ON_KOL: { min: 4, max: 12 },
  KARIN: { min: 6, max: 16 },
  YAN_KARIN: { min: 4, max: 12 },
  KALCA: { min: 10, max: 20 },
  ON_BACAK: { min: 10, max: 20 },
  ARKA_BACAK: { min: 10, max: 20 },
  IC_BACAK: { min: 4, max: 12 },
  BALDIR: { min: 8, max: 16 },
}

/** Past this many weekly effective sets studies see no further gain. */
export const NO_EXTRA_BENEFIT = 30

export type Zone = 'none' | 'low' | 'maintain' | 'target' | 'high'

export const ZONES: readonly { zone: Zone; label: string; color: string }[] = [
  { zone: 'none', label: 'Çalışılmadı', color: MUSCLE_TONE },
  { zone: 'low', label: 'Az', color: '#f2c94c' },
  { zone: 'maintain', label: 'Bakım', color: '#b5d96b' },
  { zone: 'target', label: 'Hedefte', color: '#3fb96b' },
  { zone: 'high', label: 'Yüksek', color: '#f08a3c' },
]

/** Where a week's effective sets fall for a muscle: below half its range is "low", below it "maintain". */
export function zoneOf(muscle: Muscle, weeklySets: number): Zone {
  const { min, max } = WEEKLY_TARGETS[muscle]
  if (weeklySets <= 0) return 'none'
  if (weeklySets < min / 2) return 'low'
  if (weeklySets < min) return 'maintain'
  if (weeklySets <= max) return 'target'
  return 'high'
}

export function zoneLabel(zone: Zone): string {
  return ZONES.find((entry) => entry.zone === zone)?.label ?? ''
}

export function zoneColor(zone: Zone): string {
  return ZONES.find((entry) => entry.zone === zone)?.color ?? MUSCLE_TONE
}

/** A window's sets as a weekly figure: as they are for 7 days or fewer, the weekly average for longer. */
export function perWeek(sets: number, days: number): number {
  return days <= 7 ? sets : (sets * 7) / days
}

/** One line under the zone, telling the member what to do about it. */
export function zoneAdvice(muscle: Muscle, weeklySets: number): string {
  const { min, max } = WEEKLY_TARGETS[muscle]
  switch (zoneOf(muscle, weeklySets)) {
    case 'none':
      return `Bu dönemde hiç çalışılmamış. Gelişim için haftada ${min}–${max} etkili set iyi bir başlangıç.`
    case 'low':
    case 'maintain':
      return `Gelişim için haftada en az ${min} etkili set öneriliyor; ${Math.ceil(min - weeklySets)} set daha ekleyebilirsin.`
    case 'target':
      return `Gelişim aralığında (haftada ${min}–${max} set). Böyle devam.`
    case 'high':
      return weeklySets > NO_EXTRA_BENEFIT
        ? `Haftada ${NO_EXTRA_BENEFIT} setin üstünde ek fayda görülmüyor; toparlanmana dikkat et.`
        : `Önerilen aralığın üstünde (${max}+). Toparlanabiliyorsan sorun değil.`
  }
}

/** Every muscle's zone count, and the muscles furthest below their range (unworked first), for the summary card. */
export function weekSummary(weeklySets: (muscle: Muscle) => number, behindCount = 3) {
  const counts: Record<Zone, number> = { none: 0, low: 0, maintain: 0, target: 0, high: 0 }
  const rows = MUSCLES.map(({ value }) => {
    const sets = weeklySets(value)
    counts[zoneOf(value, sets)] += 1
    return { muscle: value, sets, ratio: sets / WEEKLY_TARGETS[value].min }
  })
  const behind = rows
    .filter((row) => row.ratio < 1)
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, behindCount)
  return { counts, behind }
}

export interface Balance {
  key: 'push-pull' | 'quad-ham' | 'front-back'
  title: string
  left: { label: string; sets: number }
  right: { label: string; sets: number }
  /** left / right; null when a side has nothing (nothing to compare). */
  ratio: number | null
  verdict: 'balanced' | 'left' | 'right' | 'empty'
  text: string
}

/** Beyond this either way, a pair counts as out of balance. */
export const BALANCE_LIMIT = 1.5

const PAIRS: readonly {
  key: Balance['key']
  title: string
  left: { label: string; muscles: Muscle[]; behind: string }
  right: { label: string; muscles: Muscle[]; behind: string }
}[] = [
  {
    key: 'push-pull',
    title: 'İtiş / Çekiş',
    left: { label: 'İtiş', muscles: ['GOGUS', 'ON_OMUZ', 'TRICEPS'], behind: 'göğüs, ön omuz ve triceps' },
    right: { label: 'Çekiş', muscles: ['KANAT', 'ARKA_OMUZ', 'BICEPS'], behind: 'sırt, arka omuz ve biceps' },
  },
  {
    key: 'quad-ham',
    title: 'Ön bacak / Arka bacak',
    left: { label: 'Ön bacak', muscles: ['ON_BACAK'], behind: 'ön bacak' },
    right: { label: 'Arka bacak', muscles: ['ARKA_BACAK'], behind: 'arka bacak (hamstring)' },
  },
  {
    key: 'front-back',
    title: 'Ön gövde / Arka gövde',
    left: { label: 'Ön', muscles: ['GOGUS', 'KARIN'], behind: 'göğüs ve karın' },
    right: { label: 'Arka', muscles: ['KANAT', 'BEL', 'TRAPEZ'], behind: 'sırt, bel ve trapez' },
  },
]

function ratioText(value: number): string {
  return value.toFixed(1).replace('.', ',')
}

/** Push vs pull, quads vs hamstrings, front vs back: equal work keeps posture and joints in balance. */
export function balances(sets: (muscle: Muscle) => number): Balance[] {
  return PAIRS.map((pair) => {
    const left = pair.left.muscles.reduce((sum, muscle) => sum + sets(muscle), 0)
    const right = pair.right.muscles.reduce((sum, muscle) => sum + sets(muscle), 0)
    const base = { key: pair.key, title: pair.title, left: { label: pair.left.label, sets: left }, right: { label: pair.right.label, sets: right } }
    if (left === 0 && right === 0) {
      return { ...base, ratio: null, verdict: 'empty', text: 'Bu dönemde iki taraf da çalışılmamış.' }
    }
    if (right === 0) {
      return { ...base, ratio: null, verdict: 'left', text: `${pair.right.label} tarafı hiç çalışılmamış: ${pair.right.behind} geride.` }
    }
    if (left === 0) {
      return { ...base, ratio: null, verdict: 'right', text: `${pair.left.label} tarafı hiç çalışılmamış: ${pair.left.behind} geride.` }
    }
    const ratio = left / right
    if (ratio > BALANCE_LIMIT) {
      return { ...base, ratio, verdict: 'left', text: `${pair.left.label}, ${pair.right.label.toLocaleLowerCase('tr-TR')} tarafının ${ratioText(ratio)} katı: ${pair.right.behind} geride kalıyor.` }
    }
    if (ratio < 1 / BALANCE_LIMIT) {
      return { ...base, ratio, verdict: 'right', text: `${pair.right.label}, ${pair.left.label.toLocaleLowerCase('tr-TR')} tarafının ${ratioText(1 / ratio)} katı: ${pair.left.behind} geride kalıyor.` }
    }
    return { ...base, ratio, verdict: 'balanced', text: 'Dengeli.' }
  })
}

/** Whole days between two ISO dates (yyyy-mm-dd). */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** "bugün", "dün", "3 gün önce"; `recent` within two days, when the muscle may still be recovering. */
export function sinceText(lastTrained: string | null | undefined, today: string): { text: string; recent: boolean } | null {
  if (!lastTrained) return null
  const days = Math.max(0, daysBetween(lastTrained, today))
  const text = days === 0 ? 'bugün' : days === 1 ? 'dün' : `${days} gün önce`
  return { text, recent: days <= 1 }
}

export interface ExerciseForMuscle {
  exercise: Exercise
  share: number
  /** The muscle is the exercise's focus (largest share). */
  focus: boolean
}

/** The catalogue exercises that work a muscle hardest: the ones it is the focus of first, then by its share. */
export function exercisesFor(muscle: Muscle, catalogue: readonly Exercise[], count = 5): ExerciseForMuscle[] {
  return catalogue
    .flatMap((exercise) => {
      const shares = exercise.effectiveMuscleShares ?? []
      const share = shares.find((entry) => entry.muscle === muscle)?.share ?? 0
      if (share === 0) return []
      const largest = Math.max(...shares.map((entry) => entry.share))
      return [{ exercise, share, focus: share === largest }]
    })
    .sort((a, b) => Number(b.focus) - Number(a.focus) || b.share - a.share || a.exercise.name.localeCompare(b.exercise.name, 'tr'))
    .slice(0, count)
}

/** A week's load (7 days) as the home emblem's colours: each worked muscle by its weekly zone. */
export function weekTints(load: MuscleLoad | null | undefined): Map<Muscle, string> {
  const map = new Map<Muscle, string>()
  for (const entry of load?.muscles ?? []) {
    if (entry.sets > 0) map.set(entry.muscle, zoneColor(zoneOf(entry.muscle, perWeek(entry.sets, load!.days))))
  }
  return map
}

/** The line under the home emblem: what the colours say, in words a newcomer follows. */
export function emblemCaption(load: MuscleLoad | null | undefined): string {
  if (!load || load.workouts === 0) return 'Antrenman girdikçe çalışan kasların renklenir · incelemek için dokun'
  const onTarget = load.muscles.filter((entry) => zoneOf(entry.muscle, perWeek(entry.sets, load.days)) === 'target').length
  const target = onTarget > 0 ? `, ${onTarget} kas hedefte` : ''
  return `Son ${load.days} gün: ${load.workouts} antrenman${target} · incelemek için dokun`
}
