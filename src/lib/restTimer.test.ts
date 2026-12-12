import { describe, expect, it } from 'vitest'

import { DEFAULT_REST_SECONDS, clockText, parseRestSeconds, restProgress, secondsLeft } from './restTimer'

describe('parseRestSeconds', () => {
  it('shouldKeepALengthThatCanBePicked', () => {
    expect(parseRestSeconds('120')).toBe(120)
  })

  it('shouldFallBackToTheDefaultWhenNothingOrSomethingElseIsSaved', () => {
    expect(parseRestSeconds(null)).toBe(DEFAULT_REST_SECONDS)
    expect(parseRestSeconds('45')).toBe(DEFAULT_REST_SECONDS)
    expect(parseRestSeconds('abc')).toBe(DEFAULT_REST_SECONDS)
  })
})

describe('secondsLeft', () => {
  it('shouldRoundUpSoTheLastSecondIsStillShown', () => {
    expect(secondsLeft(10_000, 9_200)).toBe(1)
    expect(secondsLeft(90_000, 0)).toBe(90)
  })

  it('shouldNotGoBelowZeroOnceTheRestIsOver', () => {
    expect(secondsLeft(10_000, 15_000)).toBe(0)
  })
})

describe('clockText', () => {
  it('shouldWriteMinutesAndTwoDigitSeconds', () => {
    expect(clockText(90)).toBe('1:30')
    expect(clockText(5)).toBe('0:05')
    expect(clockText(180)).toBe('3:00')
    expect(clockText(-3)).toBe('0:00')
  })
})

describe('restProgress', () => {
  it('shouldGoFromZeroToOneOverTheRest', () => {
    expect(restProgress(60_000, 0, 60)).toBe(0)
    expect(restProgress(60_000, 30_000, 60)).toBe(0.5)
    expect(restProgress(60_000, 70_000, 60)).toBe(1)
  })
})
