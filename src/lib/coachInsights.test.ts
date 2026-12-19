import { describe, expect, it } from 'vitest'

import type { CoachActivity } from '@/types/coachActivity'
import type { SetLog } from '@/types/training'

import {
  dateTimeText,
  daysSince,
  formatMinutes,
  percentText,
  placeOf,
  reachSteps,
  relativeTime,
  summariseSets,
  telUrl,
  testMailText,
  unreadCount,
  whatsappUrl,
  withHidden,
} from './coachInsights'

const NOW = Date.parse('2026-12-19T12:00:00Z')
const set = (exerciseName: string, reps: number, weightKg: number | null) => ({ exerciseName, reps, weightKg }) as SetLog
const entry = (id: string, recordedAt: string) => ({ id, recordedAt }) as CoachActivity

describe('coach insights', () => {
  it('should write minutes as minutes, hours and days', () => {
    expect(formatMinutes(45)).toBe('45 dk')
    expect(formatMinutes(120)).toBe('2 sa')
    expect(formatMinutes(200)).toBe('3 sa 20 dk')
    expect(formatMinutes(48 * 60)).toBe('2 gün')
    expect(formatMinutes(52 * 60 + 10)).toBe('2 gün 4 sa')
  })

  it('should give a percent or a dash', () => {
    expect(percentText(2, 5)).toBe('%40')
    expect(percentText(0, 0)).toBe('—')
  })

  it('should count days and say how long ago', () => {
    expect(daysSince('2026-12-12T12:00:00Z', NOW)).toBe(7)
    expect(daysSince('2026-12-20T12:00:00Z', NOW)).toBe(0)
    expect(relativeTime('2026-12-19T11:59:40Z', NOW)).toBe('şimdi')
    expect(relativeTime('2026-12-19T11:20:00Z', NOW)).toBe('40 dk önce')
    expect(relativeTime('2026-12-19T09:00:00Z', NOW)).toBe('3 saat önce')
    expect(relativeTime('2026-12-18T10:00:00Z', NOW)).toBe('dün')
    expect(relativeTime('2026-12-15T12:00:00Z', NOW)).toBe('4 gün önce')
    expect(relativeTime('nonsense', NOW)).toBe('')
  })

  it('should sum up sets by exercise with the heaviest set', () => {
    expect(summariseSets([])).toBe('Set girilmemiş')
    expect(summariseSets([set('Bench', 10, 60), set('Bench', 8, 82.5), set('Şınav', 15, null)])).toBe('Bench 2×8×82,5 kg · Şınav 1×15×vücut ağırlığı')
  })

  it('should count what arrived after the last look', () => {
    const entries = [entry('b', '2026-12-19T10:00:00Z'), entry('a', '2026-12-18T10:00:00Z')]
    expect(unreadCount(entries, null)).toBe(2)
    expect(unreadCount(entries, '2026-12-18T10:00:00Z')).toBe(1)
    expect(unreadCount(entries, '2026-12-19T10:00:00Z')).toBe(0)
  })

  it('should keep the newest hidden ids without repeats', () => {
    expect(withHidden(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c'])
    expect(withHidden(['a', 'b'], ['c'], 2)).toEqual(['b', 'c'])
  })

  it('should build call and WhatsApp links from a written number', () => {
    expect(whatsappUrl('0555 111 22 33')).toBe('https://wa.me/905551112233')
    expect(whatsappUrl('+90 555 111 22 33')).toBe('https://wa.me/905551112233')
    expect(telUrl('+90 (555) 111-22-33')).toBe('tel:+905551112233')
  })

  it('should leave the sales steps out of the reach and give shares of visitors', () => {
    const steps = reachSteps({ visitors: 200, viewedPackages: 80, addedPackage: 20, openedCheckout: 10, leads: 5, registrations: 3, paidOrders: 2 })
    expect(steps.map((step) => [step.label, step.value, step.share])).toEqual([
      ['Siteye gelen', 200, '%100'],
      ['Ön değerlendirme isteyen', 5, '%2,5'],
      ['Kayıt olan', 3, '%1,5'],
    ])
    expect(reachSteps({ visitors: 1, viewedPackages: 0, addedPackage: 0, openedCheckout: 0, leads: 1, registrations: 3, paidOrders: 0 })[2]!.share).toBe('')
    expect(reachSteps({ visitors: 0, viewedPackages: 0, addedPackage: 0, openedCheckout: 0, leads: 1, registrations: 0, paidOrders: 0 })[1]!.share).toBe('')
  })

  it('should name the place or say it is unknown', () => {
    expect(placeOf({ city: null, region: null, country: null })).toBe('Konum bilinmiyor')
    expect(placeOf({ city: 'İstanbul', region: null, country: null })).toBe('İstanbul')
    expect(placeOf({ city: null, region: 'Marmara', country: 'TR' })).toMatch(/^Marmara, (Türkiye|TR)$/)
  })

  it('should write a moment in Istanbul time', () => {
    expect(dateTimeText('2026-12-19T11:05:00Z')).toBe('19 Aralık 2026 · 14:05')
  })

  it('should say what the test e-mail did', () => {
    expect(testMailText({ delivery: 'SENT', to: 'koc@example.com', detail: null })).toMatchObject({ tone: 'success' })
    expect(testMailText({ delivery: 'SENT', to: 'koc@example.com', detail: null }).text).toContain('koc@example.com')
    expect(testMailText({ delivery: 'NOT_CONFIGURED', to: 'koc@example.com', detail: null }).tone).toBe('warning')
    const failed = testMailText({ delivery: 'FAILED', to: 'koc@example.com', detail: '535 Authentication failed' })
    expect(failed.tone).toBe('error')
    expect(failed.text).toContain('535 Authentication failed')
  })
})
