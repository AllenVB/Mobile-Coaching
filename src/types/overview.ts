/** One student in the coach's list (GET /api/admin/member-overview); dates are null when there is nothing on record. */
export interface MemberOverview {
  memberId: string
  lastWorkoutOn: string | null
  membershipEndsOn: string | null
  hasTrainingPlan: boolean
  hasNutritionPlan: boolean
}

/**
 * Every active student's estimated 1RMs, now and before (GET /api/admin/reports/strength?days=): per exercise the best
 * of the last `days` days and the best of the `days` days before them, null when it was not done then.
 */
export interface StrengthReport {
  days: number
  previousFrom: string
  recentFrom: string
  to: string
  members: StrengthRow[]
}

export interface StrengthRow {
  memberId: string
  fullName: string
  lifts: { exerciseId: string; exerciseName: string; previousKg: number | null; recentKg: number | null; lastOn: string }[]
}

/** An error the app ran into, counted (GET /api/admin/client-errors). It does not say who had it. */
export interface ClientError {
  id: string
  message: string
  stack: string | null
  screen: string | null
  platform: string
  appVersion: string | null
  fatal: boolean
  occurrences: number
  firstSeenAt: string
  lastSeenAt: string
}
