/** The coach's weekly report (GET /api/admin/reports/weekly?week=yyyy-mm-dd), one row per active member. */
export interface WeeklyReport {
  /** The week's Monday. */
  weekStart: string
  /** The week's Sunday. */
  weekEnd: string
  totals: WeeklyReportTotals
  rows: WeeklyReportRow[]
}

export interface WeeklyReportTotals {
  members: number
  workouts: number
  /** Members who sent that week's check-in. */
  checkIns: number
  /** New personal records (exercises whose best estimated 1RM went up that week). */
  records: number
  /** Members with no workout that week. */
  idle: number
}

export interface WeeklyReportRow {
  memberId: string
  fullName: string
  workouts: number
  /** Days in the active plan the coach wrote; null without one. */
  plannedDays: number | null
  checkInSent: boolean
  /** The week's last weight; null when none was entered that week. */
  weightKg: number | null
  /** That weight against the last one before the week; null when either is missing. */
  weightChangeKg: number | null
  records: number
  /** The newest workout up to the week's end. */
  lastWorkoutOn: string | null
}
