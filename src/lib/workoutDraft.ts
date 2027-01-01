import type { KeyValueStore } from '@/lib/offline'
import { setCountOf, type Cell } from '@/lib/workout'
import type { WorkoutClock } from '@/lib/workoutResult'
import type { PlanDay, SaveWorkoutLogInput } from '@/types/training'

/**
 * A workout being written down, kept on the phone after every change: closing the app, a phone call or the battery
 * dying mid-workout loses nothing, and the screen opens again where it was left.
 */
export interface WorkoutDraft {
  cells: Record<string, Cell[]>
  note: string
  /** When it was last changed (ms). */
  savedAt: number
  /** What the server last received for this day and date (`signatureOf`); null before the first send. */
  sentSignature: string | null
  /** When the first and the last set were ticked; missing for a past day and in drafts from before it was kept. */
  clock?: WorkoutClock | null
}

/** Drafts older than this are dropped the next time one is written. */
export const DRAFT_KEEP_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

const draftsKey = (memberId: string) => `s2000.workoutDrafts.${memberId}`
const entryKey = (dayId: string, date: string) => `${dayId}|${date}`

async function readAll(store: KeyValueStore, memberId: string): Promise<Record<string, WorkoutDraft>> {
  const raw = await store.getItem(draftsKey(memberId))
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, WorkoutDraft>) : {}
  } catch {
    return {}
  }
}

export async function readDraft(store: KeyValueStore, memberId: string, dayId: string, date: string): Promise<WorkoutDraft | null> {
  return (await readAll(store, memberId))[entryKey(dayId, date)] ?? null
}

export async function writeDraft(store: KeyValueStore, memberId: string, dayId: string, date: string, draft: WorkoutDraft, now = Date.now()): Promise<void> {
  const all = await readAll(store, memberId)
  all[entryKey(dayId, date)] = draft
  for (const [key, entry] of Object.entries(all)) {
    if (now - entry.savedAt > DRAFT_KEEP_DAYS * DAY_MS) delete all[key]
  }
  await store.setItem(draftsKey(memberId), JSON.stringify(all))
}

export async function removeDraft(store: KeyValueStore, memberId: string, dayId: string, date: string): Promise<void> {
  const all = await readAll(store, memberId)
  if (!(entryKey(dayId, date) in all)) return
  delete all[entryKey(dayId, date)]
  await store.setItem(draftsKey(memberId), JSON.stringify(all))
}

/**
 * Whether a draft should open the screen. One the server already received whose log is no longer there was deleted
 * (Kayıtlarım) and must not come back; a draft never sent (or waiting offline) always opens.
 */
export function draftStillWanted(draft: WorkoutDraft, serverHasLog: boolean): boolean {
  return draft.sentSignature === null || serverHasLog
}

/**
 * The draft's boxes laid over the day as the plan stands now: an exercise the coach removed is dropped, a new one or an
 * added set starts empty, so a draft from before a plan change never breaks the screen.
 */
export function fitDraft(day: PlanDay, cells: Record<string, Cell[]>): Record<string, Cell[]> {
  const fitted: Record<string, Cell[]> = {}
  for (const exercise of day.exercises) {
    fitted[exercise.id] = Array.from({ length: setCountOf(exercise) }, (_unused, index) => {
      const kept = cells[exercise.id]?.[index]
      return { reps: kept?.reps ?? '', weightKg: kept?.weightKg ?? '' }
    })
  }
  return fitted
}

/** No set and no note written: nothing worth keeping or sending. */
export function isBlank(cells: Record<string, Cell[]>, note: string): boolean {
  return note.trim() === '' && Object.values(cells).every((row) => row.every((cell) => cell.reps.trim() === '' && cell.weightKg.trim() === ''))
}

/** What a save would send, as text: the same text means the server already has it. */
export function signatureOf(input: SaveWorkoutLogInput): string {
  return JSON.stringify(input)
}
