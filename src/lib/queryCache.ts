import type { QueryClient, QueryKey } from '@tanstack/react-query'

import { settleInterrupted, type Outgoing } from '@/lib/outbox'
import type { Session } from '@/lib/session'

/**
 * The last answers kept on the phone, so the app opens filled in and refreshes behind it instead of starting from empty
 * spinners. Each answer is stored on its own (only a changed one is written again), under the account it belongs to.
 * They are personal, some of them health data: they stay in the app's own storage, which no other app reads and no
 * phone backup includes, and signing out removes every one of them.
 */
export interface CacheStore {
  getAllKeys(): Promise<readonly string[]>
  getMany(keys: string[]): Promise<readonly (readonly [string, string | null])[]>
  setItem(key: string, value: string): Promise<void>
  removeMany(keys: string[]): Promise<void>
}

const PREFIX = 's2000.answers.'
/** Older than this an answer is not shown again. */
export const MAX_AGE_MS = 7 * 24 * 3_600_000
/** Android gives one entry about 2 MB; a larger answer is simply fetched, as before. */
const MAX_CHARS = 900_000
const WRITE_DELAY_MS = 1500

interface SavedAnswer {
  key: QueryKey
  data: unknown
  at: number
  /** The app version that wrote it: another version may expect another shape. */
  version: string
}

const accountOf = (session: Session) => (session.role === 'member' ? `m.${session.member.id}` : `c.${session.coach.id}`)

const COACH_LISTS = ['members', 'member-overview', 'dashboard', 'attention', 'threads']

/**
 * What is worth having at once: everything of the member's own, and for the coach the panel and the lists. A single
 * student's file is not kept on the coach's phone. `pending-logs` is the phone's own already.
 */
export function isKept(key: QueryKey): boolean {
  const [area, name] = key
  if (area === 'member') return name !== 'pending-logs'
  if (area === 'thread') return name === 'me'
  // One's own unsent words, the coach's too: losing them would be worse than keeping them.
  if (area === 'outbox') return true
  if (area === 'coach') return key.length === 2 && COACH_LISTS.includes(String(name))
  return area === 'unread'
}

/** Fills the empty client before the first screen asks; what is older than half a minute is refreshed as it shows. */
export async function restoreAnswers(store: CacheStore, client: QueryClient, session: Session, version: string, now = Date.now()): Promise<number> {
  const mine = `${PREFIX}${accountOf(session)}.`
  const keys = (await store.getAllKeys()).filter((key) => key.startsWith(PREFIX))
  // Another account's leftovers have no business on this phone any more.
  const drop = keys.filter((key) => !key.startsWith(mine))
  let restored = 0
  for (const [storageKey, raw] of await store.getMany(keys.filter((key) => key.startsWith(mine)))) {
    const saved = parse(raw)
    const outdated = saved !== null && saved.key[0] !== 'outbox' && (saved.version !== version || now - saved.at > MAX_AGE_MS)
    if (!saved || outdated || !isKept(saved.key)) {
      drop.push(storageKey)
      continue
    }
    if (client.getQueryData(saved.key) !== undefined) continue
    const data = saved.key[0] === 'outbox' ? settleInterrupted(saved.data as Outgoing[]) : saved.data
    client.setQueryData(saved.key, data, { updatedAt: saved.at })
    restored++
  }
  if (drop.length > 0) await store.removeMany(drop)
  return restored
}

function parse(raw: string | null): SavedAnswer | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<SavedAnswer>
    return Array.isArray(value.key) && typeof value.at === 'number' && value.data !== undefined ? (value as SavedAnswer) : null
  } catch {
    return null
  }
}

/**
 * Writes new answers a moment after they arrive. Returns the way to stop: after it nothing more is written, so signing
 * out cannot be overtaken by a late write.
 */
export function keepAnswers(store: CacheStore, client: QueryClient, session: Session, version: string): () => void {
  const mine = `${PREFIX}${accountOf(session)}.`
  const waiting = new Map<string, SavedAnswer>()
  let timer: ReturnType<typeof setTimeout> | null = null

  const write = () => {
    timer = null
    for (const [hash, answer] of waiting) {
      const text = JSON.stringify(answer)
      const saved = text.length <= MAX_CHARS ? store.setItem(mine + hash, text) : store.removeMany([mine + hash])
      void saved.catch(() => undefined)
    }
    waiting.clear()
  }

  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    const { queryKey, queryHash, state } = event.query
    if (state.data === undefined || !isKept(queryKey)) return
    waiting.set(queryHash, { key: queryKey, data: state.data, at: state.dataUpdatedAt, version })
    timer ??= setTimeout(write, WRITE_DELAY_MS)
  })

  return () => {
    unsubscribe()
    if (timer) clearTimeout(timer)
    waiting.clear()
  }
}

export async function forgetAnswers(store: CacheStore): Promise<void> {
  const keys = (await store.getAllKeys()).filter((key) => key.startsWith(PREFIX))
  if (keys.length > 0) await store.removeMany(keys)
}
