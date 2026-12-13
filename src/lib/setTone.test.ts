import { describe, expect, it } from 'vitest'

import { setToneOf } from './setTone'

describe('setToneOf', () => {
  it('shouldGiveWarmUpAndFeelSetsThePaleShade', () => {
    expect(setToneOf('ISINMA')).toBe('soft')
    expect(setToneOf('HISSETME')).toBe('soft')
  })

  it('shouldGiveFailureAndDropSetsTheDeepShade', () => {
    expect(setToneOf('TUKENIS')).toBe('hard')
    expect(setToneOf('DROP')).toBe('hard')
  })

  it('shouldGiveWorkingAndBackOffSetsThePlainOrange', () => {
    expect(setToneOf('NORMAL')).toBe('work')
    expect(setToneOf('BACKOFF')).toBe('work')
    expect(setToneOf(undefined)).toBe('work')
  })
})
