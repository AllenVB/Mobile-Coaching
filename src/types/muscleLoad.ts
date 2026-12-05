import type { Muscle } from './training'

/** One exercise's part in a muscle's load: its sets, the muscle's share of it (%), and what that came to. */
export interface MuscleContribution {
  exerciseId: string
  name: string
  sets: number
  share: number
  effectiveSets: number
}

/**
 * The member's muscle map over the last `days` days (`from` … `to`): every muscle with its effective sets — a set
 * counts fully for the exercise's focus muscle and for the others by their share of it — most worked first.
 * `lastTrained` and `exercises` come from servers with s2000Coaching `feat/muscle-detail`.
 */
export interface MuscleLoad {
  days: number
  from: string
  to: string
  workouts: number
  muscles: { muscle: Muscle; sets: number; lastTrained?: string | null; exercises?: MuscleContribution[] }[]
}

/** Effective sets per muscle week by week (Monday–Sunday), oldest first; unworked muscles are left out of `sets`. */
export interface MuscleWeeks {
  weeks: { from: string; to: string; workouts: number; sets: Partial<Record<Muscle, number>> }[]
}
