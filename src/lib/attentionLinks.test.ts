import { describe, expect, it } from 'vitest'

import { attentionRoute, groupOf, severityTone, studentRoute, studentSectionOf, TRACKING_GROUPS } from '@/lib/attentionLinks'

describe('attention links', () => {
  it('sends each reason where it is dealt with', () => {
    expect(attentionRoute('MESSAGE', 'u1')).toBe('/sohbet/u1')
    expect(attentionRoute('CHECK_IN', 'u1')).toBe('/ogrenci/u1?sekme=haftalik')
    expect(attentionRoute('NO_MEASUREMENT', 'u1')).toBe('/ogrenci/u1?sekme=olcum')
    expect(attentionRoute('NO_INTAKE', 'u1')).toBe('/ogrenci/u1?sekme=beslenme')
    expect(attentionRoute('MEMBERSHIP_ENDING', 'u1')).toBe('/ogrenci/u1?sekme=bilgiler')
    expect(attentionRoute('SOMETHING_NEW', 'u1')).toBe('/ogrenci/u1')
  })

  it('opens the overview without a tab', () => {
    expect(studentRoute('u1')).toBe('/ogrenci/u1')
  })

  it('colours reasons by urgency', () => {
    expect(severityTone(5)).toBe('error')
    expect(severityTone(3)).toBe('warning')
    expect(severityTone(1)).toBe('muted')
  })
})

describe('tracking headings', () => {
  it('has every part under one of five headings', () => {
    const parts = TRACKING_GROUPS.flatMap((group) => group.parts.map((part) => part.value))
    expect(TRACKING_GROUPS).toHaveLength(5)
    expect([...parts].sort()).toEqual(['analiz', 'antrenman', 'beslenme', 'degisim', 'form', 'foto', 'haftalik', 'kas', 'olcum', 'veriler'])
    expect(groupOf('foto').label).toBe('Ölçüm')
    expect(groupOf('form').label).toBe('Antrenman')
  })
})

describe('studentSectionOf', () => {
  it('opens a tracking part under Takip', () => {
    expect(studentSectionOf('haftalik')).toEqual({ section: 'takip', part: 'haftalik' })
    expect(studentSectionOf('form')).toEqual({ section: 'takip', part: 'form' })
    expect(studentSectionOf('kas')).toEqual({ section: 'takip', part: 'kas' })
    expect(studentSectionOf('degisim')).toEqual({ section: 'takip', part: 'degisim' })
  })
  it('keeps the other sections and falls back to Özet', () => {
    expect(studentSectionOf('bilgiler')).toEqual({ section: 'bilgiler', part: 'antrenman' })
    expect(studentSectionOf('planlar').section).toBe('planlar')
    expect(studentSectionOf(undefined).section).toBe('ozet')
    expect(studentSectionOf('bilinmeyen').section).toBe('ozet')
  })
})
