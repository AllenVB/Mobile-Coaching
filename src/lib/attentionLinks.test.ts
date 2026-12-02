import { describe, expect, it } from 'vitest'

import { attentionRoute, severityTone, studentRoute } from '@/lib/attentionLinks'

describe('attention links', () => {
  it('sends each reason where it is dealt with', () => {
    expect(attentionRoute('MESSAGE', 'u1')).toBe('/sohbet/u1')
    expect(attentionRoute('CHECK_IN', 'u1')).toBe('/ogrenci/u1?sekme=haftalik')
    expect(attentionRoute('NO_MEASUREMENT', 'u1')).toBe('/ogrenci/u1?sekme=olcum')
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
