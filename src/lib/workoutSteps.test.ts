import { describe, expect, it } from 'vitest'

import { firstOpenStep, restDue, stepSets, workoutSteps } from '@/lib/workoutSteps'

const item = (id: string, supersetWithNext = false, restSeconds: number | null = null) => ({ exercise: { id, supersetWithNext, restSeconds } })
const done = { weightKg: '60', reps: '8' }
const open = { weightKg: '', reps: '' }
const ids = (steps: { exercise: { id: string } }[][]) => steps.map((step) => step.map((entry) => entry.exercise.id))

describe('workoutSteps', () => {
  it('gives every exercise its own step', () => {
    expect(ids(workoutSteps([item('a'), item('b')]))).toEqual([['a'], ['b']])
  })

  it('keeps a superset on one step', () => {
    expect(ids(workoutSteps([item('a'), item('b', true), item('c', true), item('d'), item('e')]))).toEqual([['a'], ['b', 'c', 'd'], ['e']])
  })

  it('has no step for a day without exercises', () => {
    expect(workoutSteps([])).toEqual([])
  })
})

describe('firstOpenStep', () => {
  const steps = workoutSteps([item('a'), item('b')])

  it('opens on the first exercise before anything is written', () => {
    expect(firstOpenStep(steps, { a: [open], b: [open] })).toBe(0)
  })

  it('opens where a half-written workout was left', () => {
    expect(firstOpenStep(steps, { a: [done, done], b: [open] })).toBe(1)
    expect(firstOpenStep(steps, { a: [done, open], b: [done] })).toBe(0)
  })

  it('opens a finished workout from its start', () => {
    expect(firstOpenStep(steps, { a: [done], b: [done] })).toBe(0)
  })
})

describe('restDue', () => {
  it('rests after a set, with the exercise\'s own length', () => {
    const steps = workoutSteps([item('a', false, 120), item('b')])
    expect(restDue(steps, 0, 'a', 0, { a: [done, open], b: [open] })).toEqual({ seconds: 120 })
    expect(restDue(steps, 1, 'b', 0, { a: [open, open], b: [done] })).toEqual({ seconds: null })
  })

  it('rests after the last set of an exercise, before the next one', () => {
    const steps = workoutSteps([item('a', false, 120), item('b')])
    expect(restDue(steps, 0, 'a', 1, { a: [done, done], b: [open] })).toEqual({ seconds: 120 })
  })

  it('does not rest after the last set of the workout', () => {
    const steps = workoutSteps([item('a'), item('b', false, 90)])
    expect(restDue(steps, 1, 'b', 0, { a: [done], b: [done] })).toBeNull()
  })

  it('rests in a superset only when its exercises have the set too', () => {
    const steps = workoutSteps([item('a', true, 30), item('b', false, 90)])
    expect(restDue(steps, 0, 'a', 0, { a: [done, open], b: [open, open] })).toBeNull()
    expect(restDue(steps, 0, 'b', 0, { a: [done, open], b: [done, open] })).toEqual({ seconds: 90 })
    // A shorter partner has no such set, so there is nothing to wait for.
    expect(restDue(steps, 0, 'a', 2, { a: [done, done, done, open], b: [done, done] })).toEqual({ seconds: 90 })
  })
})

describe('stepSets', () => {
  it('counts the sets written in all exercises of the step', () => {
    const [step] = workoutSteps([item('a', true), item('b')])
    expect(stepSets(step, { a: [done, open], b: [done] })).toEqual({ done: 2, total: 3 })
  })
})
