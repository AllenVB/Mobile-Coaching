/**
 * Reminders the phone gives by itself at the times the member picked, as the website's app did
 * (s2000Coaching → frontend/src/lib/localReminders.ts, deviceSettings.ts): training on the chosen days, the day's meals
 * and water. No server is involved and nothing about the member's health is in them; tapping one opens the screen.
 */

export interface ReminderSetting {
  enabled: boolean
  /** `HH:MM`, the phone's local time. */
  time: string
}

export interface ReminderSettings {
  /** Training days: 1 = Monday … 7 = Sunday. */
  workout: ReminderSetting & { days: number[] }
  meal: ReminderSetting
  water: ReminderSetting
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  workout: { enabled: false, time: '18:00', days: [1, 3, 5] },
  meal: { enabled: false, time: '21:00' },
  water: { enabled: false, time: '14:00' },
}

export const WEEKDAYS = [
  { value: 1, label: 'Pzt' },
  { value: 2, label: 'Sal' },
  { value: 3, label: 'Çar' },
  { value: 4, label: 'Per' },
  { value: 5, label: 'Cum' },
  { value: 6, label: 'Cmt' },
  { value: 7, label: 'Paz' },
] as const

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export function isTime(value: string): boolean {
  return TIME.test(value)
}

function reminder<T extends ReminderSetting>(value: unknown, fallback: T): T {
  if (!value || typeof value !== 'object') return fallback
  const raw = value as Partial<T>
  return { ...fallback, enabled: raw.enabled === true, time: typeof raw.time === 'string' && isTime(raw.time) ? raw.time : fallback.time }
}

/** Settings read back from storage; anything malformed falls back to the defaults (all off). */
export function parseReminderSettings(raw: string | null): ReminderSettings {
  try {
    const parsed = JSON.parse(raw ?? 'null') as Partial<ReminderSettings> | null
    const workout = reminder(parsed?.workout, DEFAULT_REMINDERS.workout)
    const days = Array.isArray(parsed?.workout?.days)
      ? [...new Set(parsed.workout.days.filter((day): day is number => Number.isInteger(day) && day >= 1 && day <= 7))].sort()
      : DEFAULT_REMINDERS.workout.days
    return { workout: { ...workout, days }, meal: reminder(parsed?.meal, DEFAULT_REMINDERS.meal), water: reminder(parsed?.water, DEFAULT_REMINDERS.water) }
  } catch {
    return DEFAULT_REMINDERS
  }
}

export interface ScheduledReminder {
  /** Stable, so turning a reminder off cancels exactly it. */
  identifier: string
  title: string
  body: string
  /** expo-notifications' weekday: 1 = Sunday … 7 = Saturday; absent for every day. */
  weekday?: number
  hour: number
  minute: number
  /** The screen to open when tapped. */
  route: string
}

/** Our Monday-first day (1 = Monday … 7 = Sunday) as the Sunday-first one the phone uses. */
export const phoneWeekday = (day: number) => (day % 7) + 1

function at(time: string) {
  const [hour, minute] = time.split(':').map(Number)
  return { hour, minute }
}

/** Every identifier this module may use, so applying new settings can cancel the old ones first. */
export const REMINDER_IDENTIFIERS = [1, 2, 3, 4, 5, 6, 7].map((day) => `workout-${day}`).concat('meal', 'water')

/** What should be scheduled for these settings; pure, so it is easy to check. */
export function scheduledReminders(settings: ReminderSettings): ScheduledReminder[] {
  const list: ScheduledReminder[] = []
  if (settings.workout.enabled) {
    for (const day of settings.workout.days) {
      list.push({
        identifier: `workout-${day}`,
        title: 'Antrenman zamanı',
        body: 'Bugünkü antrenmanın seni bekliyor. Bitirince kilolarını girmeyi unutma.',
        weekday: phoneWeekday(day),
        ...at(settings.workout.time),
        route: '/uye/planlar',
      })
    }
  }
  if (settings.meal.enabled) {
    list.push({ identifier: 'meal', title: 'Bugünün öğünleri', body: 'Öğün fotoğraflarını eklemeyi unutma.', ...at(settings.meal.time), route: '/takip/ogunler' })
  }
  if (settings.water.enabled) {
    list.push({ identifier: 'water', title: 'Su molası', body: 'Bir bardak su iç.', ...at(settings.water.time), route: '/uye' })
  }
  return list
}
