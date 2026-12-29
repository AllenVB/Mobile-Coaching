import type { Outgoing } from '@/lib/outbox'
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
  /** One of mine that is still on its way, or could not be sent. */
  | { kind: 'outgoing'; key: string; entry: Outgoing }

/**
 * The thread as rows to draw, oldest first: a day separator before each new day, and "Görüldü" under the newest of
 * my messages the other side has read. What is still on its way stands at the end.
 */
export function chatRows(messages: Message[], me: MessageSender, outgoing: readonly Outgoing[] = []): ChatRow[] {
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
  for (const entry of outgoing) {
    const day = dayOf(entry.at)
    if (previousDay === null || day > previousDay) {
      rows.push({ kind: 'day', key: `day-${day}`, day })
      previousDay = day
    }
    rows.push({ kind: 'outgoing', key: entry.key, entry })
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

/** Where a message's photo or voice note is served; the member and the coach each read through their own side. */
export function attachmentPath(messageId: string, me: MessageSender): string {
  return me === 'COACH' ? `/api/admin/messages/${messageId}/attachment` : `/api/member/messages/${messageId}/attachment`
}

/** Where a photo or voice note is sent: the member's own thread, or one member's thread for the coach. */
export function attachmentUploadPath(memberId?: string): string {
  return memberId ? `/api/admin/members/${memberId}/messages/attachments` : '/api/member/messages/attachments'
}

/** The server takes voice notes up to 90 seconds (and 3 MB). */
export const MAX_VOICE_SECONDS = 90

/** "0:07", "1:30" */
export function durationText(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** The id and start time of a YouTube link, as the server reads it; null for anything else. */
export function youtubeVideo(url: string): { id: string; startSeconds: number } | null {
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }
  const host = parsed.hostname.replace(/^www\.|^m\./, '')
  let id: string | null = null
  if (host === 'youtu.be') id = parsed.pathname.slice(1).split('/')[0] || null
  else if (host === 'youtube.com' || host === 'music.youtube.com') {
    if (parsed.pathname === '/watch') id = parsed.searchParams.get('v')
    else {
      const match = parsed.pathname.match(/^\/(shorts|embed|live)\/([^/]+)/)
      id = match ? match[2] : null
    }
  }
  if (!id || !/^[\w-]{6,20}$/.test(id)) return null
  const t = parsed.searchParams.get('t') ?? parsed.searchParams.get('start') ?? '0'
  const startSeconds = Number.parseInt(t.replace(/s$/, ''), 10)
  return { id, startSeconds: Number.isFinite(startSeconds) ? startSeconds : 0 }
}

/**
 * The text to show under a photo or voice note. The server fills an attachment's body with "📷 Fotoğraf" or
 * "🎤 Sesli mesaj" when there is no caption, which the bubble already shows as a picture or a player.
 */
export function captionOf(message: Pick<Message, 'body' | 'attachment'>): string | null {
  const body = message.body.trim()
  if (!message.attachment) return body || null
  const placeholder = message.attachment.kind === 'IMAGE' ? '📷 Fotoğraf' : '🎤 Sesli mesaj'
  return body && body !== placeholder ? body : null
}
