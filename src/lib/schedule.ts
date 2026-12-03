/**
 * When a scheduled message goes, from the day and time the coach picked on the phone (its own clock), checked the
 * way the server checks it: at least a minute ahead, at most 60 days away.
 */
export const MAX_SCHEDULE_DAYS = 60

export function sendAtFrom(day: string, time: string, now = new Date()): { iso: string } | { error: string } {
  const dayMatch = day.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const timeMatch = time.trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/)
  if (!dayMatch) return { error: 'Bir gün seç.' }
  if (!timeMatch) return { error: 'Saati SS:DD olarak yaz (örn. 09:30).' }
  const when = new Date(Number(dayMatch[1]), Number(dayMatch[2]) - 1, Number(dayMatch[3]), Number(timeMatch[1]), Number(timeMatch[2]))
  if (when.getTime() < now.getTime() + 60_000) return { error: 'Gönderim zamanı en az 1 dakika sonrası olmalı.' }
  if (when.getTime() > now.getTime() + MAX_SCHEDULE_DAYS * 24 * 60 * 60 * 1000) return { error: `En fazla ${MAX_SCHEDULE_DAYS} gün sonrasına zamanlayabilirsin.` }
  return { iso: when.toISOString() }
}

/** "3 Aralık Perşembe 09:30" on the phone's clock. */
export function sendAtLabel(iso: string): string {
  const date = new Date(iso)
  const day = date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })
  const time = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  return `${day} ${time}`
}

/** The phone's own date `days` from now as YYYY-MM-DD, for the day chips. */
export function localDay(now: Date, days = 0): string {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
