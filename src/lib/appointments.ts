/**
 * Calls with the coach, after the website (s2000Coaching → frontend/src/api/appointmentsApi.ts, lib/ics.ts,
 * components/appointments/*): the coach opens times, a student takes one, the coach writes where they meet. Everything
 * here is plain logic on what the server sends; the queries are in appointmentQueries.ts.
 */

/** A time the coach opened, as the coach sees it. */
export interface CoachSlot {
  id: string
  startsAt: string
  durationMinutes: number
  memberId: string | null
  memberName: string | null
  bookedAt: string | null
  meetingLink: string | null
}

/** A free time, as a student sees it. */
export interface OpenSlot {
  id: string
  startsAt: string
  durationMinutes: number
}

/** The student's own booking. */
export interface MyBooking extends OpenSlot {
  meetingLink: string | null
}

export interface MyAppointments {
  open: OpenSlot[]
  mine: MyBooking[]
}

/** How long one call may be, as on the website's form. */
export const DURATIONS = [15, 20, 30, 45, 60] as const

/** The most times one "Saatleri aç" opens, as on the website. */
export const MAX_SLOTS_AT_ONCE = 50

const MINUTE = 60_000
const SOON_MS = 48 * 60 * MINUTE

/** "Perşembe, 19 Kasım" on the phone's clock. */
export function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "10:30" on the phone's clock. */
export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
}

/** Slots grouped under their day, keeping the order they came in (soonest first). */
export function byDay<T extends { startsAt: string }>(slots: readonly T[]): { day: string; slots: T[] }[] {
  const groups: { day: string; slots: T[] }[] = []
  for (const slot of slots) {
    const day = dayLabel(slot.startsAt)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.slots.push(slot)
    else groups.push({ day, slots: [slot] })
  }
  return groups
}

/** Only an https address becomes a link; anything else ("WhatsApp'tan arayacağım") is shown as text. */
export function isWebLink(value: string | null | undefined): value is string {
  return value != null && /^https:\/\/\S+$/i.test(value.trim())
}

/** "09:30" or "9.30" → minutes since midnight; null for anything else. */
export function minutesOf(time: string): number | null {
  const match = time.trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/**
 * The start times of back-to-back calls from `from` to `to` on `day` (YYYY-MM-DD, all on the phone's clock), each
 * `durationMinutes` long; the last one ends by `to`. At most {@link MAX_SLOTS_AT_ONCE}.
 */
export function slotTimes(day: string, from: string, to: string, durationMinutes: number): string[] {
  const date = day.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const start = minutesOf(from)
  const end = minutesOf(to)
  if (!date || start === null || end === null || durationMinutes <= 0) return []
  const times: string[] = []
  for (let at = start; at + durationMinutes <= end && times.length < MAX_SLOTS_AT_ONCE; at += durationMinutes) {
    times.push(new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3]), Math.floor(at / 60), at % 60).toISOString())
  }
  return times
}

/** Only the times still ahead: the server refuses a time in the past. */
export function futureTimes(times: readonly string[], now: number): string[] {
  return times.filter((iso) => new Date(iso).getTime() > now)
}

/** The student's booking that is still ahead or under way (one at a time), or null. */
export function upcomingBooking(mine: readonly MyBooking[], now: number): MyBooking | null {
  return mine.find((booking) => new Date(booking.startsAt).getTime() + booking.durationMinutes * MINUTE > now) ?? null
}

/** The booking worth a banner on Ana Menü: under way, or starting within two days. */
export function soonBooking(mine: readonly MyBooking[], now: number): MyBooking | null {
  const booking = upcomingBooking(mine, now)
  return booking && new Date(booking.startsAt).getTime() - now < SOON_MS ? booking : null
}

/** A booking can be called off until it starts. */
export function canCancel(booking: OpenSlot, now: number): boolean {
  return new Date(booking.startsAt).getTime() > now
}

/** "Bugün", "Yarın", or the weekday and date. */
export function relativeDay(iso: string, now: Date): string {
  const start = new Date(iso)
  const days = Math.round(
    (new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      86_400_000,
  )
  if (days === 0) return 'Bugün'
  if (days === 1) return 'Yarın'
  return dayLabel(iso)
}

/** "Şu an" while the call is under way, otherwise "Yarın · 10:30". */
export function whenText(booking: OpenSlot, now: Date): string {
  return new Date(booking.startsAt).getTime() <= now.getTime() ? 'Şu an' : `${relativeDay(booking.startsAt, now)} · ${timeLabel(booking.startsAt)}`
}

function sameDay(iso: string, day: Date): boolean {
  const date = new Date(iso)
  return date.getFullYear() === day.getFullYear() && date.getMonth() === day.getMonth() && date.getDate() === day.getDate()
}

/** The coach's booked calls on `day`, in order. */
export function callsOn(slots: readonly CoachSlot[], day: Date): CoachSlot[] {
  return slots.filter((slot) => slot.memberId && sameDay(slot.startsAt, day))
}

/** Things sent at a time (scheduled messages) that go out on `day`. */
export function sendingOn<T extends { sendAt: string }>(items: readonly T[], day: Date): T[] {
  return items.filter((item) => sameDay(item.sendAt, day))
}

/** Whether a call is over. */
export function isOver(slot: OpenSlot, now: number): boolean {
  return new Date(slot.startsAt).getTime() + slot.durationMinutes * MINUTE < now
}

// ——— Calendar file (.ics, RFC 5545): one event, written by hand, so the phone's calendar holds it and reminds too. ———

export interface CalendarEvent {
  uid: string
  start: Date
  durationMinutes: number
  title: string
  description?: string
  location?: string
  /** Minutes before the start for the calendar's own alarm; none when absent. */
  alarmMinutesBefore?: number
}

/** 20261120T121500Z: the form every calendar reads without a time-zone table. */
export function icsTime(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

/** Commas, semicolons, backslashes and line breaks are special in a text value. */
export function icsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Lines longer than 75 octets are folded: a line break and one space, which readers join back. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const width = encoder.encode(char).length
    if (size + width > (parts.length === 0 ? 75 : 74)) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += char
    size += width
  }
  parts.push(current)
  return parts.join('\r\n ')
}

export function calendarFile(event: CalendarEvent, now: Date = new Date()): string {
  const end = new Date(event.start.getTime() + event.durationMinutes * MINUTE)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//S2000 Coaching//Randevu//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${icsTime(now)}`,
    `DTSTART:${icsTime(event.start)}`,
    `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(event.title)}`,
  ]
  if (event.description) lines.push(`DESCRIPTION:${icsText(event.description)}`)
  if (event.location) lines.push(`LOCATION:${icsText(event.location)}`)
  if (event.location && isWebLink(event.location)) lines.push(`URL:${event.location.trim()}`)
  if (event.alarmMinutesBefore != null) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(event.title)}`, `TRIGGER:-PT${event.alarmMinutesBefore}M`, 'END:VALARM')
  }
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

/** The booking as a calendar event, worded as on the website, with an alarm half an hour before. */
export function bookingEvent(booking: MyBooking): CalendarEvent {
  const place = booking.meetingLink?.trim() || undefined
  return {
    uid: `${booking.id}@s2000coaching.me`,
    start: new Date(booking.startsAt),
    durationMinutes: booking.durationMinutes,
    title: 'Koçunla görüşme',
    description: place ? (isWebLink(place) ? `Görüşme bağlantısı: ${place}` : place) : 'Görüşme bağlantısı uygulamada, Mesajlar → Randevu.',
    location: place,
    alarmMinutesBefore: 30,
  }
}

/** randevu-202611231631.ics for a call at 16:31 on the phone's clock. */
export function calendarFileName(startsAt: string): string {
  const start = new Date(startsAt)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `randevu-${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}${pad(start.getHours())}${pad(start.getMinutes())}.ics`
}
