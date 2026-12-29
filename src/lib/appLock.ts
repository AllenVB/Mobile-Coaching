/** Away longer than this and the app asks for the face or finger again; short enough breaks (a set, a message) do not. */
export const LOCK_AFTER_MS = 15 * 60_000

/** `leftAt` is when the app went to the background; null when it has not. */
export function awayTooLong(leftAt: number | null, now: number): boolean {
  return leftAt !== null && now - leftAt >= LOCK_AFTER_MS
}
