import { mondayOf } from '@/lib/tracking'

/**
 * What the home-screen widget shows. The widget runs on its own, outside the app, and can only draw what it is given,
 * so every line is worked out here and handed over as plain text.
 */
export interface WidgetLines {
  /** The small line above the title: what the title is. */
  kicker: string
  title: string
  detail: string
}

export const SIGNED_OUT_LINES: WidgetLines = { kicker: 'KoçHub', title: 'Giriş yap', detail: 'Antrenmanın burada görünür' }

/** Workouts logged from this week's Monday up to today. */
export function workoutsThisWeek(logs: readonly { performedOn: string }[], today: string): number {
  const monday = mondayOf(today)
  return logs.filter((log) => log.performedOn >= monday && log.performedOn <= today).length
}

export function widgetLines(input: {
  /** The suggested day's name; null without a plan. */
  dayName: string | null
  loggedToday: boolean
  weekWorkouts: number
  /** Days in the plan; 0 without one. */
  plannedDays: number
}): WidgetLines {
  const week = input.plannedDays > 0 ? `Bu hafta ${input.weekWorkouts}/${input.plannedDays} antrenman` : `Bu hafta ${input.weekWorkouts} antrenman`
  if (!input.dayName) return { kicker: 'Planın', title: 'Hazırlanıyor', detail: 'Koçun planını yazıyor' }
  if (input.loggedToday) return { kicker: 'Bugün', title: 'Kaydın hazır ✓', detail: week }
  return { kicker: 'Sıradaki antrenman', title: input.dayName, detail: week }
}
