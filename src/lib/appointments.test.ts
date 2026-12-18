import { describe, expect, it } from 'vitest'

import {
  bookingEvent,
  byDay,
  calendarFile,
  calendarFileName,
  callsOn,
  canCancel,
  futureTimes,
  icsText,
  icsTime,
  isOver,
  isWebLink,
  minutesOf,
  relativeDay,
  sendingOn,
  slotTimes,
  soonBooking,
  upcomingBooking,
  whenText,
  type CoachSlot,
  type MyBooking,
} from '@/lib/appointments'

/** An ISO time from the phone's own clock, so the tests hold in any time zone. */
const local = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).toISOString()
const hhmm = (iso: string) => new Date(iso).toTimeString().slice(0, 5)

const booking = (startsAt: string, extra: Partial<MyBooking> = {}): MyBooking => ({ id: 'b1', startsAt, durationMinutes: 30, meetingLink: null, ...extra })

describe('slotTimes', () => {
  it('should fill the window back to back and stop when the next call would run past the end', () => {
    const times = slotTimes('2026-11-19', '10:00', '11:45', 30)
    expect(times.map(hhmm)).toEqual(['10:00', '10:30', '11:00'])
  })

  it('should accept a dot between hours and minutes', () => {
    expect(slotTimes('2026-11-19', '9.00', '10.00', 20).map(hhmm)).toEqual(['09:00', '09:20', '09:40'])
  })

  it('should be empty for a missing or malformed field or a window shorter than one call', () => {
    expect(slotTimes('', '10:00', '11:00', 30)).toEqual([])
    expect(slotTimes('2026-11-19', '25:00', '26:00', 30)).toEqual([])
    expect(slotTimes('2026-11-19', '10:00', '10:20', 30)).toEqual([])
    expect(slotTimes('2026-11-19', '10:00', '11:00', 0)).toEqual([])
  })

  it('should never make more than 50 at once', () => {
    expect(slotTimes('2026-11-19', '00:00', '23:59', 10)).toHaveLength(50)
  })
})

describe('minutesOf', () => {
  it('should read HH:MM and refuse anything else', () => {
    expect(minutesOf('09:30')).toBe(570)
    expect(minutesOf(' 7:05 ')).toBe(425)
    expect(minutesOf('24:00')).toBeNull()
    expect(minutesOf('ten')).toBeNull()
  })
})

describe('futureTimes', () => {
  it('should drop the times already past', () => {
    const now = new Date(2026, 10, 19, 10, 15).getTime()
    expect(futureTimes([local(2026, 11, 19, 10), local(2026, 11, 19, 10, 30)], now)).toEqual([local(2026, 11, 19, 10, 30)])
  })
})

describe('isWebLink', () => {
  it('should accept https addresses only', () => {
    expect(isWebLink('https://meet.google.com/abc-defg-hij')).toBe(true)
    expect(isWebLink(' https://zoom.us/j/1 ')).toBe(true)
    expect(isWebLink("WhatsApp'tan arayacağım")).toBe(false)
    expect(isWebLink('javascript:alert(1)')).toBe(false)
    expect(isWebLink('http://example.com')).toBe(false)
    expect(isWebLink(null)).toBe(false)
  })
})

describe('byDay', () => {
  it('should group consecutive slots of the same day', () => {
    const groups = byDay([{ startsAt: local(2026, 11, 19, 10) }, { startsAt: local(2026, 11, 19, 11) }, { startsAt: local(2026, 11, 20, 10) }])
    expect(groups.map((group) => group.slots.length)).toEqual([2, 1])
  })
})

describe('bookings', () => {
  const now = new Date(2026, 10, 19, 10, 0).getTime()

  it('should keep a booking that is under way and drop one that is over', () => {
    expect(upcomingBooking([booking(local(2026, 11, 19, 9, 0))], now)).toBeNull()
    expect(upcomingBooking([booking(local(2026, 11, 19, 9, 45))], now)?.id).toBe('b1')
  })

  it('should show the banner only within two days', () => {
    expect(soonBooking([booking(local(2026, 11, 21, 9, 0))], now)?.id).toBe('b1')
    expect(soonBooking([booking(local(2026, 11, 22, 10, 30))], now)).toBeNull()
  })

  it('should allow cancelling only before the start', () => {
    expect(canCancel(booking(local(2026, 11, 19, 10, 30)), now)).toBe(true)
    expect(canCancel(booking(local(2026, 11, 19, 9, 45)), now)).toBe(false)
  })

  it('should say today, tomorrow or the date, and "Şu an" while under way', () => {
    const today = new Date(now)
    expect(relativeDay(local(2026, 11, 19, 18), today)).toBe('Bugün')
    expect(relativeDay(local(2026, 11, 20, 8), today)).toBe('Yarın')
    expect(relativeDay(local(2026, 11, 23, 8), today)).toContain('23')
    expect(whenText(booking(local(2026, 11, 19, 9, 45)), today)).toBe('Şu an')
    expect(whenText(booking(local(2026, 11, 20, 8, 30)), today)).toBe('Yarın · 08:30')
  })
})

describe('coach agenda', () => {
  const slot = (startsAt: string, memberId: string | null): CoachSlot => ({
    id: startsAt,
    startsAt,
    durationMinutes: 30,
    memberId,
    memberName: memberId ? 'Ayşe' : null,
    bookedAt: null,
    meetingLink: null,
  })

  it('should list only the booked calls of the day', () => {
    const day = new Date(2026, 10, 19, 8)
    const calls = callsOn([slot(local(2026, 11, 19, 10), 'm1'), slot(local(2026, 11, 19, 11), null), slot(local(2026, 11, 20, 10), 'm2')], day)
    expect(calls.map((call) => call.memberId)).toEqual(['m1'])
  })

  it('should pick the messages that go out on the day', () => {
    const day = new Date(2026, 10, 19, 8)
    expect(sendingOn([{ sendAt: local(2026, 11, 19, 21) }, { sendAt: local(2026, 11, 20, 9) }], day)).toHaveLength(1)
  })

  it('should tell when a call is over', () => {
    expect(isOver(slot(local(2026, 11, 19, 9), 'm1'), new Date(2026, 10, 19, 9, 31).getTime())).toBe(true)
    expect(isOver(slot(local(2026, 11, 19, 9), 'm1'), new Date(2026, 10, 19, 9, 20).getTime())).toBe(false)
  })
})

describe('calendar file', () => {
  it('should write UTC times without separators', () => {
    expect(icsTime(new Date('2026-11-20T12:15:00.000Z'))).toBe('20261120T121500Z')
  })

  it('should escape the special characters of a text value', () => {
    expect(icsText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne')
  })

  it('should hold one event with an alarm and the meeting link', () => {
    const text = calendarFile(
      bookingEvent(booking('2026-11-20T12:00:00.000Z', { meetingLink: 'https://meet.google.com/abc-defg-hij' })),
      new Date('2026-11-19T08:00:00.000Z'),
    )
    expect(text).toContain('DTSTART:20261120T120000Z')
    expect(text).toContain('DTEND:20261120T123000Z')
    expect(text).toContain('SUMMARY:Koçunla görüşme')
    expect(text).toContain('URL:https://meet.google.com/abc-defg-hij')
    expect(text).toContain('TRIGGER:-PT30M')
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true)
    // Every line within 75 octets once folded.
    for (const line of text.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })

  it('should say where the link will be when there is none yet, and put a plain place as text', () => {
    expect(bookingEvent(booking('2026-11-20T12:00:00.000Z')).description).toContain('Mesajlar → Randevu')
    const phone = bookingEvent(booking('2026-11-20T12:00:00.000Z', { meetingLink: "WhatsApp'tan arayacağım" }))
    expect(phone.description).toBe("WhatsApp'tan arayacağım")
    expect(calendarFile(phone)).not.toContain('URL:')
  })

  it('should name the file by the local start time', () => {
    expect(calendarFileName(local(2026, 11, 23, 16, 31))).toBe('randevu-202611231631.ics')
  })
})
