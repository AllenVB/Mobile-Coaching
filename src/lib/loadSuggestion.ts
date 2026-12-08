import { kgText, previousSets, shiftDay, type Cell, type PreviousSets } from '@/lib/workout'
import type { PlanDay, PlanExercise, WorkoutLog } from '@/types/training'

/** Average effort above this means the last session was already near the limit. */
export const HARD_RPE = 9
/** At or below this average effort, reaching the top of the rep range means "add weight". */
export const EASY_ENOUGH_RPE = 8.5

export type LoadKind = 'INCREASE' | 'HOLD' | 'INSUFFICIENT'

export interface LoadSuggestion {
  kind: LoadKind
  /** The weight to use today; null when there is nothing to go on. */
  nextWeightKg: number | null
  text: string
}

/** "8-10" → [8, 10], "12" → [12, 12]; anything else (AMRAP, "12-10-8", empty) → null. */
export function parseRepRange(prescribed: string | null | undefined): [number, number] | null {
  const match = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(prescribed ?? '')
  if (!match) return null
  const low = Number(match[1])
  const high = match[2] === undefined ? low : Number(match[2])
  return low >= 1 && high >= low ? [low, high] : null
}

/**
 * What to lift today, from last time's sets against the coach's rep target — the same rule as the server's
 * (s2000Coaching `TrainingStatsCalculator.suggest`), so the log screen and "Gelişim kayıtlarım" never disagree:
 * the working sets are those at last time's top weight; all of them at the top of the range (and not too hard)
 * → add 2,5 kg (5 kg from 100 kg up); very hard last time → hold; otherwise hold the weight and add reps.
 */
export function suggestLoad(previous: PreviousSets | null, prescribed: string | null | undefined, sessions: number): LoadSuggestion {
  const range = parseRepRange(prescribed)
  if (!range) return { kind: 'INSUFFICIENT', nextWeightKg: null, text: 'Tekrar hedefi bir sayı ya da aralık olmadığı için kilo önerisi yok.' }
  const weighted = (previous?.sets ?? []).filter((set) => set.weightKg != null && set.weightKg > 0 && set.reps > 0)
  if (weighted.length === 0) return { kind: 'INSUFFICIENT', nextWeightKg: null, text: 'Geçen sefer kilo girilmediği için kilo önerisi yok.' }

  const top = Math.max(...weighted.map((set) => set.weightKg as number))
  const working = weighted.filter((set) => set.weightKg === top)
  const [min, max] = range
  const efforts = working.map((set) => set.rpe).filter((rpe): rpe is number => rpe != null)
  const effort = efforts.length > 0 ? Math.round((efforts.reduce((sum, rpe) => sum + rpe, 0) / efforts.length) * 10) / 10 : null
  const basis = sessions === 1 ? ' (yalnızca 1 antrenmana dayanıyor)' : ''

  if (effort !== null && effort > HARD_RPE) {
    return { kind: 'HOLD', nextWeightKg: top, text: `Geçen sefer çok zordu (ort. RPE ${kgText(effort)}); ${kgText(top)} kg ile devam et${basis}.` }
  }
  if (working.every((set) => set.reps >= max) && (effort === null || effort <= EASY_ENOUGH_RPE)) {
    const next = top + (top >= 100 ? 5 : 2.5)
    return { kind: 'INCREASE', nextWeightKg: next, text: `Geçen sefer çalışma setlerinin hepsinde üst hedefi (${max} tekrar) yaptın; bugün ${kgText(next)} kg dene${basis}.` }
  }
  if (working.some((set) => set.reps < min)) {
    return { kind: 'HOLD', nextWeightKg: top, text: `Geçen sefer bazı setlerde alt hedefin (${min}) altında kaldın; ${kgText(top)} kg ile tekrarı yükselt${basis}.` }
  }
  return { kind: 'HOLD', nextWeightKg: top, text: `Tekrar aralığındasın; üst hedefe (${max}) ulaşana kadar ${kgText(top)} kg ile devam et${basis}.` }
}

/** How many earlier workouts (before `date`) had this exercise, matched by the plan's exercise or by its name. */
export function sessionsBefore(logs: readonly WorkoutLog[], exercise: { planExerciseId: string; name: string }, date: string): number {
  const name = exercise.name.trim().toLocaleLowerCase('tr-TR')
  return logs.filter(
    (log) =>
      log.performedOn < date &&
      log.sets.some((set) => set.planExerciseId === exercise.planExerciseId || set.exerciseName.trim().toLocaleLowerCase('tr-TR') === name),
  ).length
}

/**
 * The suggested weight written into the empty kg boxes of the working sets (`working[index]` true); warm-up and other
 * lighter sets and boxes already filled are left alone.
 */
export function fillWeight(cells: Cell[], weightKg: number, working: readonly boolean[]): Cell[] {
  return cells.map((cell, index) => (cell.weightKg.trim() === '' && (working[index] ?? true) ? { ...cell, weightKg: kgText(weightKg) } : cell))
}

/** Which sets are working sets: written as such, or with no kind at all (older plans). */
export function workingSets(exercise: Pick<PlanExercise, 'setTypes'>, count: number): boolean[] {
  return Array.from({ length: count }, (_unused, index) => (exercise.setTypes?.[index] ?? 'NORMAL') === 'NORMAL')
}

/**
 * The rep target to judge last time by. When the coach wrote each set's target, the working sets' target if they share
 * one ("8-10" on every working set); the joined summary ("8-10-8-10-8-10") would read as nothing. Otherwise the
 * exercise's one target. Null when the working sets differ (a pyramid) or there is no usable target.
 */
export function repTargetOf(exercise: Pick<PlanExercise, 'reps' | 'setReps' | 'setTypes'>): string | null {
  const perSet = exercise.setReps ?? []
  if (perSet.length === 0) return parseRepRange(exercise.reps) ? exercise.reps : null
  const working = workingSets(exercise, perSet.length)
  const targets = [...new Set(perSet.filter((_target, index) => working[index]).map((target) => target.trim().replace(/\s+/g, '')))]
  return targets.length === 1 && parseRepRange(targets[0]) ? targets[0] : null
}

export interface NextLoad {
  name: string
  suggestion: LoadSuggestion
}

/**
 * For the coach: what each exercise of the active plan should be lifted at next, from the student's logs up to `date`,
 * in plan order, an exercise on several days once. Exercises with nothing to go on are left out.
 */
export function nextLoads(days: readonly PlanDay[], logs: readonly WorkoutLog[], date: string): NextLoad[] {
  // The day after, so a workout logged today counts as "last time".
  const later = shiftDay(date, 1)
  const seen = new Set<string>()
  const result: NextLoad[] = []
  for (const day of [...days].sort((a, b) => a.dayOrder - b.dayOrder)) {
    for (const exercise of [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)) {
      const key = exercise.exercise.name.trim().toLocaleLowerCase('tr-TR')
      if (seen.has(key)) continue
      seen.add(key)
      const ref = { planExerciseId: exercise.id, name: exercise.exercise.name }
      const previous = previousSets([...logs], ref, later)
      const suggestion = suggestLoad(previous, repTargetOf(exercise), sessionsBefore(logs, ref, later))
      if (suggestion.kind !== 'INSUFFICIENT') result.push({ name: exercise.exercise.name, suggestion })
    }
  }
  return result
}

