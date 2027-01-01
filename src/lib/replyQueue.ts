import type { ReplyQueueItem } from '@/types/replyQueue'

export const REPLY_KIND_LABELS: Record<ReplyQueueItem['kind'], string> = { MESSAGE: 'Mesaj', CHECK_IN: 'Haftalık not', FORM_CHECK: 'Form videosu' }

/** The same item across refreshes. A student who writes again after the answer is a new item. */
export const itemKey = (item: ReplyQueueItem) => `${item.kind}|${item.id}|${item.waitingSince}`

/** What is next: longest waiting first as the server gives it, without what was answered or put off just now. */
export function nextItem(queue: readonly ReplyQueueItem[], handled: ReadonlySet<string>): ReplyQueueItem | null {
  return queue.find((item) => !handled.has(itemKey(item))) ?? null
}

/** The newest message on the screen, as the server wrote it: only up to there is marked as read. */
export function seenUntil(item: ReplyQueueItem): string | null {
  return (item.messages ?? []).reduce<string | null>((newest, message) => (newest === null || message.createdAt > newest ? message.createdAt : newest), null)
}

/** "12 dakikadır", "5 saattir", "3 gündür bekliyor" */
export function waitingText(since: string, now: number): string {
  const minutes = Math.max(1, Math.round((now - Date.parse(since)) / 60_000))
  if (minutes < 60) return `${minutes} dakikadır bekliyor`
  const hours = Math.round(minutes / 60)
  return hours < 24 ? `${hours} saattir bekliyor` : `${Math.round(hours / 24)} gündür bekliyor`
}
