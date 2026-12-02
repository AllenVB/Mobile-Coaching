import { ApiError } from '@/lib/api'
import type { SaveWorkoutLogInput, TrainingPlan } from '@/types/training'

/**
 * What lets the member keep training where there is no signal (a gym basement), as the website's app did
 * (s2000Coaching → frontend/src/lib/offline.ts): the last plan they loaded stays readable, and a finished workout is
 * held on the phone until it can be sent. Everything is keyed by member id, so a phone passed between two people never
 * posts one person's workout under the other's account. The storage is passed in (AsyncStorage on the phone, a map in
 * tests).
 */

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

const QUEUE_KEY = 's2000.pendingWorkoutLogs'
const planKey = (memberId: string) => `s2000.cachedPlan.${memberId}`
const logsKey = (memberId: string) => `s2000.cachedLogs.${memberId}`

/** No connection: the API client reports it as status 0, unlike an answer from the server. */
export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 0
}

export interface PendingWorkoutLog {
  memberId: string
  input: SaveWorkoutLogInput
  queuedAt: string
}

export async function readPendingLogs(store: KeyValueStore): Promise<PendingWorkoutLog[]> {
  const raw = await store.getItem(QUEUE_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as PendingWorkoutLog[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function writePendingLogs(store: KeyValueStore, items: PendingWorkoutLog[]): Promise<void> {
  if (items.length === 0) await store.removeItem(QUEUE_KEY)
  else await store.setItem(QUEUE_KEY, JSON.stringify(items))
}

export async function pendingLogsOf(store: KeyValueStore, memberId: string): Promise<PendingWorkoutLog[]> {
  return (await readPendingLogs(store)).filter((item) => item.memberId === memberId)
}

/**
 * Holds a finished workout. The server replaces a day's log for the same date, so saving the same day again offline
 * replaces the queued copy rather than stacking a second one.
 */
export async function enqueueWorkoutLog(store: KeyValueStore, memberId: string, input: SaveWorkoutLogInput, now = new Date()): Promise<void> {
  const rest = (await readPendingLogs(store)).filter(
    (item) => !(item.memberId === memberId && item.input.dayId === input.dayId && item.input.performedOn === input.performedOn),
  )
  await writePendingLogs(store, [...rest, { memberId, input, queuedAt: now.toISOString() }])
}

/**
 * Sends the member's queued workouts in order. A network error stops and leaves the rest queued; a workout the server
 * refuses (say the plan day was deleted meanwhile) is dropped, because retrying it would block every one behind it.
 *
 * @return how many left the queue
 */
export async function flushPendingLogs(store: KeyValueStore, memberId: string, send: (input: SaveWorkoutLogInput) => Promise<unknown>): Promise<number> {
  let delivered = 0
  for (const item of await pendingLogsOf(store, memberId)) {
    try {
      await send(item.input)
    } catch (error) {
      if (isNetworkError(error)) return delivered
      // Refused by the server: not coming back, so it must not block the rest.
    }
    const remaining = (await readPendingLogs(store)).filter(
      (entry) => !(entry.memberId === item.memberId && entry.queuedAt === item.queuedAt && entry.input.dayId === item.input.dayId),
    )
    await writePendingLogs(store, remaining)
    delivered += 1
  }
  return delivered
}

export async function cachePlan(store: KeyValueStore, memberId: string, plan: TrainingPlan | null): Promise<void> {
  if (plan) await store.setItem(planKey(memberId), JSON.stringify(plan))
}

export async function readCachedPlan(store: KeyValueStore, memberId: string): Promise<TrainingPlan | null> {
  const raw = await store.getItem(planKey(memberId))
  if (!raw) return null
  try {
    return JSON.parse(raw) as TrainingPlan
  } catch {
    return null
  }
}

/**
 * On sign-out the cached plan should not stay readable on a shared phone. Unsent workouts are kept on purpose: they
 * belong to that member and go the next time they sign in.
 */
export async function clearCachedPlan(store: KeyValueStore, memberId: string): Promise<void> {
  await store.removeItem(planKey(memberId))
  await store.removeItem(logsKey(memberId))
}

/** The member's past workouts, kept so logging offline still shows last time's numbers. */
export async function cacheLogs<T>(store: KeyValueStore, memberId: string, logs: T[]): Promise<void> {
  await store.setItem(logsKey(memberId), JSON.stringify(logs))
}

export async function readCachedLogs<T>(store: KeyValueStore, memberId: string): Promise<T[] | null> {
  const raw = await store.getItem(logsKey(memberId))
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as T[]
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}
