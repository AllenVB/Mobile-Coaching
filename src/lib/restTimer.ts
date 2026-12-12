/**
 * The rest timer on Ana Menü: pick a length, tap, and it counts down. It runs on the time it ends at, not on a
 * ticking counter, so it stays right while the phone is locked or the app is in the background.
 */

/** The lengths to pick from, in seconds. */
export const REST_LENGTHS = [60, 90, 120, 180] as const

export const DEFAULT_REST_SECONDS = 90

/** A saved length read back; anything else falls back to the default. */
export function parseRestSeconds(raw: string | null): number {
  const value = Number(raw)
  return (REST_LENGTHS as readonly number[]).includes(value) ? value : DEFAULT_REST_SECONDS
}

/** Whole seconds left until `endsAt` (ms), never below zero; rounded up so "0:01" is still shown for its last second. */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000))
}

/** 90 → "1:30", 5 → "0:05". */
export function clockText(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** How far through the rest it is, 0 at the start, 1 at the end. */
export function restProgress(endsAt: number, now: number, length: number): number {
  if (length <= 0) return 1
  return Math.min(1, Math.max(0, 1 - (endsAt - now) / (length * 1000)))
}
