import type { Exercise, MuscleGroup, PlanExercise, TrainingPlan, UpsertPlanExerciseInput } from '@/types/training'
import { MAX_SETS } from '@/types/training'

/**
 * The member's own programmes (s2000Coaching `/api/member/own-training-plans`): written next to the coach's plan, with
 * exercises only from the coach's catalogue, and a simpler prescription than the coach's editor — so many sets of the
 * same rep target, a rest and a note.
 */

/** Same limits as the server. */
export const MAX_OWN_PLANS = 10
export const MAX_DAYS = 7
export const MAX_REST_SECONDS = 900

export interface OwnExerciseDraft {
  exerciseId: string | null
  sets: number
  /** "10", or a range "8-12". */
  reps: string
  /** Seconds, as typed; empty for none. */
  rest: string
  note: string
}

export function emptyOwnExercise(): OwnExerciseDraft {
  return { exerciseId: null, sets: 3, reps: '10', rest: '90', note: '' }
}

/** An exercise already in the programme, back into the form; a differing rep target per set keeps the first one. */
export function draftOfOwnExercise(exercise: PlanExercise): OwnExerciseDraft {
  const perSet = exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps : Array.from({ length: exercise.setCount }, () => exercise.reps)
  return {
    exerciseId: exercise.exercise.id,
    sets: Math.min(MAX_SETS, Math.max(1, perSet.length)),
    reps: perSet[0] ?? '10',
    rest: exercise.restSeconds != null ? String(exercise.restSeconds) : '',
    note: exercise.note ?? '',
  }
}

const REPS = /^(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/

/** The form as a request, or the first problem in Turkish. */
export function ownExerciseInput(draft: OwnExerciseDraft): { input: UpsertPlanExerciseInput } | { error: string } {
  if (!draft.exerciseId) return { error: 'Listeden bir hareket seç.' }
  if (!Number.isInteger(draft.sets) || draft.sets < 1 || draft.sets > MAX_SETS) return { error: `Set sayısı 1 ile ${MAX_SETS} arasında olmalı.` }
  const reps = draft.reps.trim()
  const match = REPS.exec(reps)
  if (!match) return { error: 'Tekrarı sayı (10) ya da aralık (8-12) olarak yaz.' }
  const low = Number(match[1])
  const high = match[2] === undefined ? low : Number(match[2])
  if (low < 1 || high < low || high > 100) return { error: 'Tekrar 1 ile 100 arasında, aralık küçükten büyüğe olmalı.' }
  const restText = draft.rest.trim()
  const rest = restText === '' ? null : Number(restText)
  if (rest !== null && !(Number.isInteger(rest) && rest >= 0 && rest <= MAX_REST_SECONDS)) {
    return { error: `Dinlenmeyi 0 ile ${MAX_REST_SECONDS} saniye arasında yaz.` }
  }
  const target = match[2] === undefined ? String(low) : `${low}-${high}`
  return {
    input: {
      exerciseId: draft.exerciseId,
      setReps: Array.from({ length: draft.sets }, () => target),
      restSeconds: rest,
      note: draft.note.trim() || null,
    },
  }
}

/** The catalogue narrowed by a typed name (Turkish letters either way) and a muscle group, in name order. */
export function filterCatalogue(exercises: Exercise[], query: string, group: MuscleGroup | null): Exercise[] {
  const words = [query.trim().toLocaleLowerCase('tr-TR'), query.trim().toLowerCase()]
  return exercises
    .filter((exercise) => group === null || exercise.muscleGroup === group)
    .filter((exercise) => {
      if (!words[0]) return true
      const name = [exercise.name.toLocaleLowerCase('tr-TR'), exercise.name.toLowerCase()]
      return name.some((candidate) => words.some((word) => candidate.includes(word)))
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
}

/** "3 gün · 12 hareket" */
export function ownPlanSummary(plan: Pick<TrainingPlan, 'days'>): string {
  const exercises = plan.days.reduce((total, day) => total + day.exercises.length, 0)
  return `${plan.days.length} gün · ${exercises} hareket`
}

/** "4 × 8-12 · 90 sn" */
export function prescriptionText(exercise: Pick<PlanExercise, 'setReps' | 'setCount' | 'reps' | 'restSeconds'>): string {
  const perSet = exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps : Array.from({ length: exercise.setCount }, () => exercise.reps)
  const same = perSet.every((reps) => reps === perSet[0])
  const sets = same ? `${perSet.length} × ${perSet[0]}` : perSet.join(' · ')
  return exercise.restSeconds != null ? `${sets} · ${exercise.restSeconds} sn` : sets
}
