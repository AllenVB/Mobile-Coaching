import type { SetLog } from '@/types/training'

/**
 * One thing a member entered, as the coach's notification panel reads it. `recordedAt` is when
 * they saved it — what the panel sorts and counts by — while `performedOn` is the day they
 * trained; the two differ whenever a session is written up later.
 *
 * Not to be confused with `Activity` in `types/activity.ts`, which is the member's own
 * day-to-day activity level, a different thing entirely.
 */
export interface CoachActivity {
  id: string
  memberId: string
  memberName: string
  memberNumber: number
  dayName: string
  performedOn: string
  recordedAt: string
  note: string | null
  sets: SetLog[]
}
