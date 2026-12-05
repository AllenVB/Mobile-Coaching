import { describe, expect, it } from 'vitest'

import { CONTEXT_NODES, LOAD_STOPS, MODEL_REGIONS, MUSCLE_TONE, loadColor, loadRatios, rankMuscles, setsText, sharesText } from '@/lib/muscleMap'
import type { MuscleLoad } from '@/types/muscleLoad'
import { MUSCLES } from '@/types/training'

const load = (muscles: MuscleLoad['muscles']): MuscleLoad => ({ days: 7, from: '2026-11-28', to: '2026-12-04', workouts: 2, muscles })

describe('MODEL_REGIONS', () => {
  it('gives every muscle the server counts at least one region of the model', () => {
    const mapped = new Set(Object.values(MODEL_REGIONS))
    expect(MUSCLES.filter(({ value }) => !mapped.has(value))).toEqual([])
  })

  it('never colours a context node', () => {
    expect(Object.keys(MODEL_REGIONS).filter((name) => CONTEXT_NODES.has(name))).toEqual([])
  })
})

describe('loadColor', () => {
  it('runs from green for the least worked to red for the most', () => {
    expect(loadColor(0)).toBe(LOAD_STOPS[0].color)
    expect(loadColor(1 / 3)).toBe(LOAD_STOPS[1].color)
    expect(loadColor(2 / 3)).toBe(LOAD_STOPS[2].color)
    expect(loadColor(1)).toBe(LOAD_STOPS[3].color)
  })

  it('blends between two stops and keeps out-of-range values at the ends', () => {
    expect(loadColor(1 / 6)).toBe('#99c15c')
    expect(loadColor(-2)).toBe(LOAD_STOPS[0].color)
    expect(loadColor(5)).toBe(LOAD_STOPS[3].color)
  })

  it('leaves a muscle nobody worked in the plain muscle tone', () => {
    expect(loadColor(null)).toBe(MUSCLE_TONE)
  })
})

describe('loadRatios', () => {
  it('measures each muscle against the most worked one', () => {
    const ratios = loadRatios(load([{ muscle: 'GOGUS', sets: 10 }, { muscle: 'TRICEPS', sets: 5 }, { muscle: 'BALDIR', sets: 0 }]))
    expect(ratios.get('GOGUS')).toBe(1)
    expect(ratios.get('TRICEPS')).toBe(0.5)
    expect(ratios.get('BALDIR')).toBeNull()
    expect(ratios.get('KALCA')).toBeNull()
  })

  it('has nothing to measure when nothing was logged', () => {
    expect([...loadRatios(undefined).values()].every((ratio) => ratio === null)).toBe(true)
  })
})

describe('rankMuscles', () => {
  it('lists the most worked and the ones left behind', () => {
    const { most, least } = rankMuscles(load([{ muscle: 'GOGUS', sets: 10 }, { muscle: 'TRICEPS', sets: 5 }, { muscle: 'ON_OMUZ', sets: 2.5 }, { muscle: 'KANAT', sets: 1 }]), 2)
    expect(most.map((entry) => entry.muscle)).toEqual(['GOGUS', 'TRICEPS'])
    expect(least.every((entry) => entry.sets === 0)).toBe(true)
  })

  it('names no muscle as left behind when there is no workout at all', () => {
    expect(rankMuscles(load([]))).toEqual({ most: [], least: [] })
  })
})

describe('setsText', () => {
  it('writes halves with a Turkish comma', () => {
    expect(setsText(12)).toBe('12')
    expect(setsText(7.5)).toBe('7,5')
  })
})

describe('sharesText', () => {
  it('names the largest share first', () => {
    expect(
      sharesText([
        { muscle: 'TRICEPS', share: 20 },
        { muscle: 'GOGUS', share: 60 },
        { muscle: 'ON_OMUZ', share: 20 },
      ]),
    ).toBe('Göğüs %60 · Triceps %20 · Ön omuz %20')
  })

  it('is empty without a split, so the caller can fall back on the group', () => {
    expect(sharesText(undefined)).toBe('')
    expect(sharesText([])).toBe('')
  })
})
