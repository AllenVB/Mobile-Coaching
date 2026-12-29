/**
 * What the app tells its own server when something breaks (POST /api/client-errors): the error, the route's pattern
 * and the build. Nothing about who was using it, and no outside service. Plain TypeScript, tested in Node;
 * `crashReporter.ts` wires it to the phone.
 */

export interface CrashReport {
  message: string
  stack: string | null
  screen: string | null
  platform: string
  appVersion: string | null
  /** The app closed or had to show its error screen. */
  fatal: boolean
}

const MAX_MESSAGE = 500
const MAX_STACK = 4000
/** Waiting on the phone for a connection; more than a handful says nothing new. */
export const MAX_WAITING = 5

export function crashReport(error: unknown, about: { segments: readonly string[]; platform: string; appVersion: string | null; fatal: boolean }): CrashReport {
  const known = error instanceof Error
  const text = known ? `${error.name}: ${error.message}` : String(error)
  return {
    message: text.slice(0, MAX_MESSAGE) || 'Bilinmeyen hata',
    stack: known && error.stack ? error.stack.slice(0, MAX_STACK) : null,
    // The router's segments are the file names ("ogrenci/[memberId]"), so no id is in them.
    screen: about.segments.join('/') || null,
    platform: about.platform,
    appVersion: about.appVersion,
    fatal: about.fatal,
  }
}

/** The reports still to send, read back from the phone; anything malformed is dropped. */
export function parseWaiting(raw: string | null): CrashReport[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is CrashReport => typeof (entry as CrashReport | null)?.message === 'string' && typeof (entry as CrashReport).platform === 'string')
  } catch {
    return []
  }
}

/** Adds one, once: a screen that fails over and over is one problem. The oldest makes room. */
export function withReport(waiting: readonly CrashReport[], report: CrashReport): CrashReport[] {
  if (waiting.some((entry) => entry.message === report.message && entry.stack === report.stack)) return [...waiting]
  return [...waiting, report].slice(-MAX_WAITING)
}
