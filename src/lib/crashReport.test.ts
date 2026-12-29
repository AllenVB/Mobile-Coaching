import { describe, expect, it } from 'vitest'

import { MAX_WAITING, crashReport, parseWaiting, withReport } from '@/lib/crashReport'

const about = { segments: ['ogrenci', '[memberId]'], platform: 'ios', appVersion: '2.0.0 (6)', fatal: true }

describe('crashReport', () => {
  it('says what broke, where and in which build', () => {
    const error = new TypeError('x is not a function')
    expect(crashReport(error, about)).toEqual({
      message: 'TypeError: x is not a function',
      stack: error.stack,
      screen: 'ogrenci/[memberId]',
      platform: 'ios',
      appVersion: '2.0.0 (6)',
      fatal: true,
    })
  })

  it('takes anything that was thrown and cuts what is long', () => {
    expect(crashReport('boş', { ...about, segments: [] })).toMatchObject({ message: 'boş', stack: null, screen: null })
    expect(crashReport('', about).message).toBe('Bilinmeyen hata')
    expect(crashReport('a'.repeat(900), about).message).toHaveLength(500)
  })

  it('keeps each problem once and only the newest few', () => {
    const first = crashReport('0', about)
    expect(withReport([first], { ...first })).toHaveLength(1)
    const many = Array.from({ length: MAX_WAITING + 2 }, (_, index) => crashReport(String(index), about))
    const kept = many.reduce<ReturnType<typeof withReport>>((waiting, report) => withReport(waiting, report), [])
    expect(kept.map((report) => report.message)).toEqual(['2', '3', '4', '5', '6'])
  })

  it('reads them back, and nothing from a broken store', () => {
    const report = crashReport('x', about)
    expect(parseWaiting(JSON.stringify([report, null, { message: 1 }]))).toEqual([report])
    expect(parseWaiting('{')).toEqual([])
    expect(parseWaiting(null)).toEqual([])
    expect(parseWaiting('{"a":1}')).toEqual([])
  })
})
