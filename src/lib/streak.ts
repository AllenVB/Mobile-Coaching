import { mondayOf } from '@/lib/tracking'
import { shiftDay } from '@/lib/workout'

/**
 * "Haftalık seri": weeks in a row with enough training. Two days make a week count (one, when the plan itself has a
 * single day), so a missed day never breaks it; and the running week only ever adds, it is not lost before it is over.
 */
export interface WeekStreak {
  weeks: number
  /** Training days this week so far, and how many make it count. */
  thisWeek: number
  needed: number
}

export function weekStreak(logs: readonly { performedOn: string }[], today: string, plannedDays: number): WeekStreak {
  const needed = plannedDays === 1 ? 1 : 2
  const daysByWeek = new Map<string, Set<string>>()
  for (const { performedOn } of logs) {
    if (performedOn > today) continue
    const monday = mondayOf(performedOn)
    const days = daysByWeek.get(monday) ?? new Set<string>()
    daysByWeek.set(monday, days.add(performedOn))
  }
  const daysIn = (monday: string) => daysByWeek.get(monday)?.size ?? 0

  const current = mondayOf(today)
  let weeks = 0
  for (let monday = shiftDay(current, -7); daysIn(monday) >= needed; monday = shiftDay(monday, -7)) weeks++
  const thisWeek = daysIn(current)
  if (thisWeek >= needed) weeks++
  return { weeks, thisWeek, needed }
}

/** The line under the number: what keeps the streak going. */
export function streakHint({ weeks, thisWeek, needed }: WeekStreak): string {
  if (thisWeek >= needed) return 'Bu hafta tamam, eline sağlık.'
  const left = needed - thisWeek
  return weeks > 0 ? `Seriyi sürdürmek için bu hafta ${left} antrenman daha.` : `Bu hafta ${left} antrenman yap, serin başlasın.`
}

/** The streak in one line: "8 haftalık seri. Bu hafta tamam." */
export function streakLine(streak: WeekStreak): string {
  if (streak.weeks === 0) return streakHint(streak)
  return `${streak.weeks} haftalık seri. ${streak.thisWeek >= streak.needed ? 'Bu hafta tamam.' : `Bu hafta ${streak.needed - streak.thisWeek} antrenman daha.`}`
}
