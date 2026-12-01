import type { Message, MessageSender } from '@/types/message'

/** "14:05" in Istanbul time. */
export function timeText(iso: string, timeZone = 'Europe/Istanbul'): string {
  return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone })
}

/** The calendar day of an instant on an Istanbul clock, `YYYY-MM-DD`. */
export function dayOf(iso: string, timeZone = 'Europe/Istanbul'): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso))
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** What a message shows when it carries a photo or a voice note but no text. */
export function bodyOf(message: Pick<Message, 'body' | 'attachment'>): string {
  if (message.body.trim()) return message.body
  if (message.attachment?.kind === 'IMAGE') return '📷 Fotoğraf'
  if (message.attachment?.kind === 'AUDIO') return '🎤 Sesli mesaj'
  return ''
}

export type ChatRow =
  | { kind: 'day'; key: string; day: string }
  | { kind: 'message'; key: string; message: Message; mine: boolean; seen: boolean }

/**
 * The thread as rows to draw, oldest first: a day separator before each new day, and "Görüldü" under the newest of
 * my messages the other side has read.
 */
export function chatRows(messages: Message[], me: MessageSender): ChatRow[] {
  const sorted = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const lastSeenMine = [...sorted].reverse().find((message) => message.sender === me && message.readAt)
  const rows: ChatRow[] = []
  let previousDay: string | null = null
  for (const message of sorted) {
    const day = dayOf(message.createdAt)
    if (day !== previousDay) {
      rows.push({ kind: 'day', key: `day-${day}`, day })
      previousDay = day
    }
    rows.push({ kind: 'message', key: message.id, message, mine: message.sender === me, seen: message.id === lastSeenMine?.id })
  }
  return rows
}

/** "Bugün", "Dün" or "28 Kasım". */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Bugün'
  const yesterday = new Date(`${today}T12:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  if (day === yesterday.toISOString().slice(0, 10)) return 'Dün'
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' })
}

export const MAX_MESSAGE_LENGTH = 4000
