import { describe, expect, it } from 'vitest'

import { localDay, sendAtFrom } from '@/lib/schedule'

describe('scheduled messages', () => {
  const now = new Date(2026, 11, 3, 10, 0) // 3 December 2026, 10:00 on the phone

  it('turns the picked day and time into an instant', () => {
    expect(sendAtFrom('2026-12-04', '09:30', now)).toEqual({ iso: new Date(2026, 11, 4, 9, 30).toISOString() })
    expect(sendAtFrom('2026-12-03', '18.05', now)).toEqual({ iso: new Date(2026, 11, 3, 18, 5).toISOString() })
  })

  it('refuses the past, the next minute and more than 60 days ahead', () => {
    expect(sendAtFrom('2026-12-03', '09:00', now)).toEqual({ error: 'Gönderim zamanı en az 1 dakika sonrası olmalı.' })
    expect(sendAtFrom('2026-12-03', '10:00', now)).toHaveProperty('error')
    expect(sendAtFrom('2027-03-01', '10:00', now)).toEqual({ error: 'En fazla 60 gün sonrasına zamanlayabilirsin.' })
  })

  it('asks for a day and a proper time', () => {
    expect(sendAtFrom('', '09:00', now)).toEqual({ error: 'Bir gün seç.' })
    expect(sendAtFrom('2026-12-04', '25:00', now)).toEqual({ error: 'Saati SS:DD olarak yaz (örn. 09:30).' })
  })

  it('writes the phone’s days for the picker', () => {
    expect(localDay(now)).toBe('2026-12-03')
    expect(localDay(now, 30)).toBe('2027-01-02')
  })
})
