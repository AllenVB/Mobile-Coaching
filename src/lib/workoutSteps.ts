import { isSetDone } from '@/lib/setEntry'
import type { Cell } from '@/lib/workout'

/**
 * Logging a workout one exercise at a time. A step is what fills the screen: a single exercise, or the exercises of a
 * superset together, as their sets are done in turn.
 */
type StepExercise = { id: string; supersetWithNext?: boolean; restSeconds?: number | null }

/** `items` in the day's order, cut into steps. */
export function workoutSteps<T extends { exercise: StepExercise }>(items: readonly T[]): T[][] {
  const steps: T[][] = []
  items.forEach((item, index) => {
    if (index > 0 && items[index - 1].exercise.supersetWithNext) steps[steps.length - 1].push(item)
    else steps.push([item])
  })
  return steps
}

type Step = readonly { exercise: StepExercise }[]
type Cells = Record<string, readonly Cell[]>

export function stepSets(step: Step, cells: Cells): { done: number; total: number } {
  const rows = step.flatMap(({ exercise }) => cells[exercise.id] ?? [])
  return { done: rows.filter(isSetDone).length, total: rows.length }
}

/** Where the screen opens: the first step not finished yet; the first one when nothing, or everything, is written. */
export function firstOpenStep(steps: readonly Step[], cells: Cells): number {
  const sets = steps.map((step) => stepSets(step, cells))
  if (sets.every(({ done }) => done === 0)) return 0
  return Math.max(0, sets.findIndex(({ done, total }) => done < total))
}

/**
 * The rest after ticking set `index` of `exerciseId`, in `cells` as they are with the tick. Null when none is due: in a
 * superset until its other exercises have this set too, and after the workout's very last set. `seconds` is null when
 * the coach gave no rest (the timer then uses the length picked on it).
 */
export function restDue(steps: readonly Step[], at: number, exerciseId: string, index: number, cells: Cells): { seconds: number | null } | null {
  const step = steps[at]
  const roundDone = step.every(({ exercise }) => {
    const cell = cells[exercise.id]?.[index]
    return cell === undefined || isSetDone(cell)
  })
  if (!roundDone) return null
  if (steps.every((each) => stepSets(each, cells).done === stepSets(each, cells).total)) return null
  const ticked = step.find(({ exercise }) => exercise.id === exerciseId)
  return { seconds: step[step.length - 1].exercise.restSeconds ?? ticked?.exercise.restSeconds ?? null }
}
