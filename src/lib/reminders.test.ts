import { describe, expect, it } from 'vitest'

import { appRouteFor } from '@/lib/notificationLinks'
import { DEFAULT_REMINDERS, parseReminderSettings, phoneWeekday, scheduledReminders } from '@/lib/reminders'

describe('notification links', () => {
  it('opens the screen that matches the website path', () => {
    expect(appRouteFor('/uye/olcumlerim?sekme=haftalik')).toBe('/uye/takip?sekme=haftalik')
    expect(appRouteFor('/uye/olcumlerim?sekme=aylik')).toBe('/uye/takip?sekme=aylik')
    expect(appRouteFor('/uye/mesajlar?sekme=form')).toBe('/uye/mesajlar?sekme=form')
    expect(appRouteFor('/uye/mesajlar?sekme=randevu')).toBe('/uye/mesajlar?sekme=randevu')
    expect(appRouteFor('/uye/planlarim')).toBe('/uye/planlar')
    expect(appRouteFor('/uye/planlarim?sekme=antrenman')).toBe('/uye/planlar?sekme=antrenman')
    expect(appRouteFor('/uye/planlarim?sekme=beslenme')).toBe('/uye/planlar?sekme=beslenme')
    expect(appRouteFor('/uye/planlarim?sekme=beslenme&gorunum=gir')).toBe('/takip/beslenme')
    expect(appRouteFor('/uye/planlarim?sekme=kardiyo&gorunum=gecmis')).toBe('/takip/aktivite')
    expect(appRouteFor('/uye/planlarim?sekme=antrenman&gorunum=gecmis')).toBe('/gecmis/antrenman')
    expect(appRouteFor('/uye/gecmis')).toBe('/gecmis/antrenman')
    expect(appRouteFor('/uye/gunluk')).toBe('/takip/ogunler')
  })

  it('opens the coach’s screens for the panel’s paths', () => {
    expect(appRouteFor('/yonetim/mesajlar?uye=abc-123')).toBe('/sohbet/abc-123')
    expect(appRouteFor('/yonetim/mesajlar')).toBe('/koc/mesajlar')
    expect(appRouteFor('/yonetim/randevular')).toBe('/randevular')
    expect(appRouteFor('/yonetim/ogrenciler/u7/haftalik')).toBe('/ogrenci/u7?sekme=haftalik')
    expect(appRouteFor('/yonetim/ogrenciler/u7')).toBe('/ogrenci/u7')
    expect(appRouteFor('/yonetim/ogrenciler/u7/beslenme-kayitlari')).toBe('/ogrenci/u7?sekme=beslenme')
    expect(appRouteFor('/yonetim/ogrenciler/u7/degisimlerim')).toBe('/ogrenci/u7?sekme=degisim')
  })

  it('falls back to home for anything unknown or missing', () => {
    expect(appRouteFor('/sepet')).toBe('/uye')
    expect(appRouteFor(null)).toBe('/uye')
  })
})

describe('reminders', () => {
  it('reads stored settings and refuses anything malformed', () => {
    expect(parseReminderSettings(null)).toEqual(DEFAULT_REMINDERS)
    expect(parseReminderSettings('{bozuk')).toEqual(DEFAULT_REMINDERS)
    const parsed = parseReminderSettings(JSON.stringify({ workout: { enabled: true, time: '25:00', days: [5, 1, 1, 9] }, meal: { enabled: true, time: '20:30' } }))
    expect(parsed.workout).toEqual({ enabled: true, time: '18:00', days: [1, 5] })
    expect(parsed.meal).toEqual({ enabled: true, time: '20:30' })
    expect(parsed.water.enabled).toBe(false)
  })

  it('turns Monday-first days into the phone’s Sunday-first ones', () => {
    expect(phoneWeekday(1)).toBe(2) // Monday
    expect(phoneWeekday(7)).toBe(1) // Sunday
  })

  it('schedules one reminder per training day plus the daily ones that are on', () => {
    const list = scheduledReminders({
      workout: { enabled: true, time: '07:30', days: [1, 7] },
      meal: { enabled: false, time: '21:00' },
      water: { enabled: true, time: '14:00' },
    })
    expect(list.map((item) => [item.identifier, item.weekday, item.hour, item.minute])).toEqual([
      ['workout-1', 2, 7, 30],
      ['workout-7', 1, 7, 30],
      ['water', undefined, 14, 0],
    ])
    expect(scheduledReminders(DEFAULT_REMINDERS)).toEqual([])
  })
})
