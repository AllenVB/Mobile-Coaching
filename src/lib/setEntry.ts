import { parseRepRange } from '@/lib/loadSuggestion'
import { bestCell, bestSet } from '@/lib/oneRepMax'
import { kgText, previousSets, type Cell, type PreviousSets } from '@/lib/workout'
import type { PlanDay, SetType, WorkoutLog } from '@/types/training'

/**
 * Logging a set with as few taps as possible. Each set's boxes show, greyed, what a tap on its ✓ writes into them, so
 * a set done as planned is one tap; anything else is typed over.
 */
export interface SetFill {
  weightKg: string
  reps: string
}

export function setFill(input: {
  row: readonly Cell[]
  index: number
  /** The kind of each set of the exercise. */
  types: readonly SetType[]
  /** The coach's rep target for this set ("8-10", "12", "AMRAP"); null when there is none. */
  target: string | null
  previous: PreviousSets | null
  /** Today's suggested weight for the working sets (`suggestLoad`); null when there is none. */
  suggestedKg: number | null
}): SetFill {
  const { row, index, types, target, previous, suggestedKg } = input
  const type = types[index] ?? 'NORMAL'
  const last = previous?.sets.find((set) => set.setNumber === index + 1)

  // Weight: what the last set of the same kind got today, then the suggestion (working sets), then last time's.
  let weightKg = ''
  for (let at = index - 1; at >= 0; at -= 1) {
    if ((types[at] ?? 'NORMAL') === type && row[at].weightKg.trim() !== '') {
      weightKg = row[at].weightKg.trim()
      break
    }
  }
  if (weightKg === '' && type === 'NORMAL' && suggestedKg != null) weightKg = kgText(suggestedKg)
  if (weightKg === '' && last?.weightKg != null) weightKg = kgText(last.weightKg)

  // Reps: the target; in a range, last time's reps when they were in it, otherwise its bottom.
  const range = parseRepRange(target)
  let reps = ''
  if (range) {
    reps = String(last && last.reps >= range[0] && last.reps <= range[1] ? last.reps : range[0])
  } else if (last) {
    reps = String(last.reps)
  }
  return { weightKg, reps }
}

/** The set ticked: its empty boxes take the fill; what was typed stays. */
export function completeSet(row: readonly Cell[], index: number, fill: SetFill): Cell[] {
  return row.map((cell, at) =>
    at === index
      ? { weightKg: cell.weightKg.trim() === '' ? fill.weightKg : cell.weightKg, reps: cell.reps.trim() === '' ? fill.reps : cell.reps }
      : cell,
  )
}

/** A set counts as done once its reps are written. */
export function isSetDone(cell: Cell): boolean {
  return cell.reps.trim() !== ''
}

function number(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() === '' || !Number.isFinite(value) ? null : value
}

/** kg × reps over the sets written so far. */
export function volumeOf(cells: Record<string, readonly Cell[]>): number {
  let total = 0
  for (const row of Object.values(cells)) {
    for (const cell of row) {
      const weight = number(cell.weightKg)
      const reps = number(cell.reps)
      if (weight !== null && reps !== null) total += weight * reps
    }
  }
  return Math.round(total)
}

export interface WorkoutProgress {
  doneSets: number
  totalSets: number
  volumeKg: number
  /** The same day's volume the last time it was logged before this date; null the first time. */
  lastVolumeKg: number | null
  /** Exercises whose best set today beats their best set last time (estimated 1RM). */
  records: number
}

/** How today's workout stands while it is being written down, against the last time this day was done. */
export function workoutProgress(day: PlanDay, cells: Record<string, readonly Cell[]>, logs: readonly WorkoutLog[], date: string): WorkoutProgress {
  let doneSets = 0
  let totalSets = 0
  let records = 0
  for (const exercise of day.exercises) {
    const row = cells[exercise.id] ?? []
    totalSets += row.length
    doneSets += row.filter(isSetDone).length
    const today = bestCell([...row])
    const previous = previousSets([...logs], { planExerciseId: exercise.id, name: exercise.exercise.name }, date)
    const before = previous ? bestSet(previous.sets) : null
    if (today && before && today.estimateKg > before.estimateKg) records += 1
  }
  const lastLog = logs
    .filter((log) => log.dayId === day.id && log.performedOn < date)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))[0]
  const lastVolumeKg = lastLog ? Math.round(lastLog.sets.reduce((total, set) => total + (set.weightKg ?? 0) * set.reps, 0)) : null
  return { doneSets, totalSets, volumeKg: volumeOf(cells), lastVolumeKg, records }
}

/** "Geçen seferden 250 kg fazla" / "120 kg az" / "Geçen seferle aynı"; empty without a last time or a volume. */
export function volumeChangeText(progress: Pick<WorkoutProgress, 'volumeKg' | 'lastVolumeKg'>): string {
  if (progress.lastVolumeKg === null || progress.lastVolumeKg === 0 || progress.volumeKg === 0) return ''
  const change = progress.volumeKg - progress.lastVolumeKg
  if (change === 0) return 'Geçen seferle aynı'
  return change > 0 ? `Geçen seferden ${kgText(change)} kg fazla` : `Geçen seferden ${kgText(-change)} kg az`
}
