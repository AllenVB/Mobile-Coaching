import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { Platform } from 'react-native'

import { isNetworkError } from '@/lib/offline'
import { api } from '@/lib/client'
import { crashReport, parseWaiting, withReport } from '@/lib/crashReport'

/**
 * Keeps an error on the phone first and sends it after, because a crash can close the app before anything is sent:
 * what is left goes at the next opening. Reporting must never cause trouble of its own, so every failure ends here.
 * A crash inside the phone's native code does not pass through here; App Store Connect and Play Console list those.
 */

const WAITING_KEY = 's2000.crashReports'
/** How long a closing app is held open for the write. */
const WRITE_MS = 800

let segments: readonly string[] = []

/** The open screen, as the router names it. */
export function noteScreen(next: readonly string[]): void {
  segments = next
}

function appVersion(): string | null {
  const version = Constants.expoConfig?.version
  if (!version) return null
  return Constants.nativeBuildVersion ? `${version} (${Constants.nativeBuildVersion})` : version
}

async function keep(error: unknown, fatal: boolean): Promise<void> {
  const report = crashReport(error, { segments, platform: Platform.OS, appVersion: appVersion(), fatal })
  await AsyncStorage.setItem(WAITING_KEY, JSON.stringify(withReport(parseWaiting(await AsyncStorage.getItem(WAITING_KEY)), report)))
}

/** Sends what is waiting. Kept for the next opening only when the server could not be reached. */
export async function sendCrashReports(): Promise<void> {
  try {
    const waiting = parseWaiting(await AsyncStorage.getItem(WAITING_KEY))
    if (waiting.length === 0) return
    for (const report of waiting) {
      try {
        await api<void>('/api/client-errors', { method: 'POST', body: report })
      } catch (cause) {
        if (isNetworkError(cause)) return
      }
    }
    await AsyncStorage.removeItem(WAITING_KEY)
  } catch {
    // The phone's storage failed; there is nowhere left to put it.
  }
}

/** An error the app survived behind its error screen. */
export async function reportCrash(error: unknown): Promise<void> {
  if (__DEV__) return
  await keep(error, true).catch(() => undefined)
  await sendCrashReports()
}

interface GlobalErrors {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void
}

/** Errors outside of drawing (a tap, a timer): React Native closes the app for them, so they are written down first. */
export function watchForCrashes(): void {
  const errors = (globalThis as { ErrorUtils?: GlobalErrors }).ErrorUtils
  // While developing, the red error page is the better report.
  if (__DEV__ || !errors || Platform.OS === 'web') return
  const previous = errors.getGlobalHandler()
  errors.setGlobalHandler((error, isFatal) => {
    const written = keep(error, isFatal === true).catch(() => undefined)
    const limit = new Promise<void>((resolve) => setTimeout(resolve, WRITE_MS))
    void Promise.race([written, limit]).then(() => previous(error, isFatal))
  })
}
