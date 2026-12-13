import {
  clusterText,
  dropText,
  setTypeName,
  supersetLabels,
  weightPercentText,
  type PlanDay,
  type PlanExercise,
  type SetType,
} from '@/types/training'

/** "90 sn", "2 dk", "2 dk 30 sn". */
export function restText(seconds: number): string {
  if (seconds < 60) return `${seconds} sn`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest === 0 ? `${minutes} dk` : `${minutes} dk ${rest} sn`
}

/** "10 tekrar" for plain numbers ("10", "8-12"); anything else ("max", "30 sn") as the coach wrote it. */
export function repsText(reps: string): string {
  return /^[\d\s\-–]+$/.test(reps.trim()) ? `${reps.trim()} tekrar` : reps.trim()
}

export interface SetRow {
  /** "1. set" */
  label: string
  reps: string
  /** "%70 (≈56 kg)" when the coach gave a share of the working weight. */
  weight: string | null
  /** "çalışma", "ısınma"… — every set is named. */
  kind: string
  type: SetType
  /** The drop set's instructions under the set. */
  drop: string | null
}

/** One row per set, in order, as the member reads them in the gym. The older single prescription is spread out. */
export function setRowsOf(exercise: PlanExercise): SetRow[] {
  const perSet = exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps : Array.from({ length: exercise.setCount }, () => exercise.reps)
  return perSet.map((reps, index) => {
    const percent = exercise.setWeightPercents?.[index]
    const drop = exercise.drops?.[index]
    return {
      label: `${index + 1}. set`,
      reps: repsText(reps || exercise.reps),
      weight: percent != null ? weightPercentText(percent, exercise.targetWeightKg) : null,
      kind: setTypeName(exercise.setTypes?.[index]),
      type: exercise.setTypes?.[index] ?? 'NORMAL',
      drop: drop ? dropText(drop) : null,
    }
  })
}

/** The day's exercises in order, each with its number ("01") or superset label ("A1") and its notes. */
export function exercisesOf(day: PlanDay) {
  const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)
  const labels = supersetLabels(exercises)
  return exercises.map((exercise, index) => {
    const next = exercise.supersetWithNext ? exercises[index + 1] : undefined
    const notes: { label: string; text: string }[] = []
    if (next) notes.push({ label: 'Süper set', text: `Bitirince dinlenmeden ${next.exercise.name} hareketine geç; dinlenmeyi ikisinden sonra ver.` })
    for (const cluster of exercise.clusters ?? []) notes.push({ label: 'Küme', text: `${clusterText(cluster).replace(' küme:', ':')}.` })
    if (exercise.note) notes.push({ label: 'Not', text: exercise.note })
    return {
      exercise,
      badge: labels.get(exercise.id) ?? String(index + 1).padStart(2, '0'),
      inSuperset: labels.has(exercise.id),
      sets: setRowsOf(exercise),
      rest: exercise.restSeconds ? restText(exercise.restSeconds) : null,
      notes,
    }
  })
}

/** "7 hareket · 22 set" */
export function daySummary(day: PlanDay): string {
  const sets = day.exercises.reduce((total, exercise) => total + (exercise.setReps?.length || exercise.setCount), 0)
  return `${day.exercises.length} hareket · ${sets} set`
}
