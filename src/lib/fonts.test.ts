import { describe, expect, it } from 'vitest'

import { DISPLAY, fontOf, weightOf } from '@/lib/fonts'

describe('weightOf', () => {
  it('should round to the weights that are loaded', () => {
    expect(weightOf(undefined)).toBe(400)
    expect(weightOf(null)).toBe(400)
    expect(weightOf('normal')).toBe(400)
    expect(weightOf('bold')).toBe(700)
    expect(weightOf('900')).toBe(800)
    expect(weightOf('300')).toBe(400)
    expect(weightOf(650)).toBe(700)
    expect(weightOf('nonsense')).toBe(400)
  })
})

describe('fontOf', () => {
  it('should give body text the Plus Jakarta Sans file of its weight', () => {
    expect(fontOf({ fontWeight: '700' })).toEqual({ fontFamily: 'PlusJakartaSans_700Bold', fontWeight: 'normal' })
    expect(fontOf({})).toEqual({ fontFamily: 'PlusJakartaSans_400Regular', fontWeight: 'normal' })
  })

  it('should use the italic file and drop the slant for italic text', () => {
    expect(fontOf({ fontStyle: 'italic', fontWeight: '600' })).toEqual({
      fontFamily: 'PlusJakartaSans_600SemiBold_Italic',
      fontWeight: 'normal',
      fontStyle: 'normal',
    })
  })

  it('should give display text Bricolage Grotesque', () => {
    expect(fontOf({ fontFamily: DISPLAY, fontWeight: '800' })).toEqual({ fontFamily: 'BricolageGrotesque_800ExtraBold', fontWeight: 'normal' })
  })

  it('should leave a family of its own alone', () => {
    expect(fontOf({ fontFamily: 'Menlo', fontWeight: '700' })).toBeNull()
  })
})
