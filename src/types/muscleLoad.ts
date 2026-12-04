import type { Muscle } from './training'

/**
 * The member's muscle map over the last `days` days (`from` … `to`): every muscle with its effective sets — a set
 * counts 1 for the exercise's main muscles and 0.5 for its helpers — most worked first.
 */
export interface MuscleLoad {
  days: number
  from: string
  to: string
  workouts: number
  muscles: { muscle: Muscle; sets: number }[]
}
