import { dayOf } from '@/lib/chat'

/**
 * Daily steps from the phone's health app, as the website's app imported them
 * (s2000Coaching → frontend/src/lib/stepsSync.ts): only the step count, the last 7 days, sent to
 * /api/member/activity/steps at most every half hour. Typed cardio minutes are never touched.
 */

export const STEP_DAYS = 7
export const MIN_SYNC_INTERVAL_MS = 30 * 60 * 1000
export const MAX_DAILY_STEPS = 200_000

/** Buckets as days: the Istanbul date a bucket starts on (read at its noon), totals rounded, same day summed. */
export function dailyTotals(samples: readonly { startDate: string; value: number }[]): { date: string; steps: number }[] {
  const days = new Map<string, number>()
  for (const sample of samples) {
    if (!Number.isFinite(sample.value) || sample.value <= 0) continue
    // Noon of the bucket's start: a midnight bucket in the phone's zone never lands on the day before in Istanbul.
    const noon = new Date(new Date(sample.startDate).getTime() + 12 * 60 * 60 * 1000).toISOString()
    const date = dayOf(noon)
    days.set(date, (days.get(date) ?? 0) + Math.round(sample.value))
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, steps]) => ({ date, steps: Math.min(steps, MAX_DAILY_STEPS) }))
}

export interface StepsSetting {
  enabled: boolean
  /** When the last import went through (ms), so opening the app ten times an hour does not send ten. */
  lastSyncAt: number | null
}

export function parseStepsSetting(raw: string | null): StepsSetting {
  try {
    const parsed = JSON.parse(raw ?? 'null') as Partial<StepsSetting> | null
    return { enabled: parsed?.enabled === true, lastSyncAt: typeof parsed?.lastSyncAt === 'number' ? parsed.lastSyncAt : null }
  } catch {
    return { enabled: false, lastSyncAt: null }
  }
}

/** Whether to read and send now: on, and not done in the last half hour unless forced. */
export function syncDue(setting: StepsSetting, now: number, force = false): boolean {
  if (!setting.enabled) return false
  return force || setting.lastSyncAt === null || now - setting.lastSyncAt >= MIN_SYNC_INTERVAL_MS
}

/** Midnight (phone time) `STEP_DAYS - 1` days before `now`: where the week being read starts. */
export function weekStart(now: Date): Date {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (STEP_DAYS - 1))
  return start
}
