import { describe, expect, it } from 'vitest'

import type { Lift } from '@/lib/liftProgress'
import { liftCards, liftChange, neighbours, percentLabel, sparkMarks, strengthFilters, strengthRoster, studentStrength } from '@/lib/strength'
import type { StrengthRow } from '@/types/overview'

const lift = (exerciseName: string, previousKg: number | null, recentKg: number | null) => ({ exerciseId: exerciseName, exerciseName, previousKg, recentKg, lastOn: '2026-12-28' })
const row = (fullName: string, ...lifts: StrengthRow['lifts']): StrengthRow => ({ memberId: fullName, fullName, lifts })

describe('liftChange', () => {
  it('calls a small move the same strength', () => {
    expect(liftChange(100, 102)).toEqual({ state: 'flat', percent: 2 })
    expect(liftChange(100, 102.5)).toEqual({ state: 'up', percent: 2.5 })
    expect(liftChange(100, 97.5)).toEqual({ state: 'down', percent: -2.5 })
  })

  it('has no percentage without both sides', () => {
    expect(liftChange(null, 80)).toEqual({ state: 'new', percent: null })
    expect(liftChange(80, null)).toEqual({ state: 'stopped', percent: null })
  })

  it('writes the percentage the Turkish way', () => {
    expect(percentLabel(4.2)).toBe('+%4,2')
    expect(percentLabel(-3)).toBe('−%3')
    expect(percentLabel(0)).toBe('%0')
  })
})

describe('strengthRoster', () => {
  const falling = row('Zeki', lift('Bench', 100, 90), lift('Squat', 100, 104), lift('Row', 80, 80), lift('Curl', null, 30))
  const rising = row('Ayşe', lift('Bench', 50, 55))
  const nothing = row('Can', lift('Bench', null, 50))

  it('counts what went up and down and averages it', () => {
    expect(studentStrength(falling)).toMatchObject({
      up: 1,
      flat: 1,
      down: 1,
      compared: 3,
      average: -2,
      state: 'flat',
      best: { name: 'Squat', percent: 4 },
      worst: { name: 'Bench', percent: -10 },
    })
    expect(studentStrength(nothing)).toMatchObject({ compared: 0, average: null, state: null, best: null, worst: null })
  })

  it('puts the ones losing strength first and those with nothing to compare last', () => {
    const roster = strengthRoster([nothing, rising, falling])
    expect(roster.map((student) => student.fullName)).toEqual(['Zeki', 'Ayşe', 'Can'])
    expect(strengthFilters(roster).map((filter) => filter.label)).toEqual(['Hepsi (3)', 'Gerileyen (0)', 'Aynı kalan (1)', 'Yükselen (1)'])
  })
})

describe('liftCards', () => {
  const lifts = (name: string, ...points: [string, number, number?][]): Lift => ({
    id: name,
    name,
    points: points.map(([on, estimatedOneRepMaxKg, reps]) => ({ on, estimatedOneRepMaxKg, reps, weightKg: 50 })),
  })
  // Today is 29 Dec: the last 28 days start on 2 Dec, the 28 before them on 4 Nov (as the server counts them).
  const cards = liftCards(
    [
      lifts('Yükselen', ['2026-11-04', 100], ['2026-12-01', 104], ['2026-12-02', 110]),
      lifts('Gerileyen', ['2026-11-20', 100], ['2026-12-20', 92], ['2026-12-28', 140, 15]),
      lifts('Eski', ['2026-11-03', 100]),
      lifts('Yeni', ['2026-12-28', 60]),
      lifts('Bırakılan', ['2026-11-10', 60]),
    ],
    '2026-12-29',
    28,
  )

  it('compares the bests of the same two stretches as the server and puts the falling ones first', () => {
    expect(cards.map((card) => [card.lift.name, card.change.state, card.previousKg, card.recentKg])).toEqual([
      ['Gerileyen', 'down', 100, 92],
      ['Yükselen', 'up', 104, 110],
      ['Yeni', 'new', null, 60],
      ['Bırakılan', 'stopped', 60, null],
    ])
  })

  it('keeps every workout of both stretches for the chart', () => {
    expect(cards[0].points.map((point) => point.on)).toEqual(['2026-11-20', '2026-12-20', '2026-12-28'])
    expect(cards[0].recentFrom).toBe('2026-12-02')
  })
})

describe('sparkMarks', () => {
  const card = (kg: number[]) =>
    liftCards([{ id: 'a', name: 'A', points: kg.map((estimatedOneRepMaxKg, index) => ({ on: ['2026-11-04', '2026-12-01', '2026-12-29'][index], estimatedOneRepMaxKg })) }], '2026-12-29', 28)[0]
  const box = { today: '2026-12-29', days: 28, width: 112, height: 44 }

  it('spans both stretches from edge to edge and stays inside the box', () => {
    const { marks, previousY, recentX } = sparkMarks(card([50, 80, 120]), box)
    expect(marks[0]).toEqual({ x: 6, y: 38 })
    expect(marks[2]).toEqual({ x: 106, y: 6 })
    expect(previousY).toBeCloseTo(marks[1].y)
    expect(recentX).toBeGreaterThan(marks[1].x)
  })

  it('keeps a small wobble small', () => {
    const { marks } = sparkMarks(card([100, 101, 100]), box)
    expect(Math.abs(marks[1].y - marks[0].y)).toBeLessThan(2)
  })
})

describe('neighbours', () => {
  const roster = strengthRoster([row('A', lift('x', 100, 90)), row('B', lift('x', 100, 100)), row('C', lift('x', 100, 110))])

  it('steps through the list and stops at its ends', () => {
    expect(neighbours(roster, 'B')).toMatchObject({ previous: { memberId: 'A' }, next: { memberId: 'C' } })
    expect(neighbours(roster, 'A').previous).toBeNull()
    expect(neighbours(roster, 'yok')).toEqual({ previous: null, next: null })
  })
})
