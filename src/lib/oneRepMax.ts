import { kgText, type Cell } from '@/lib/workout'

/** Beyond this many reps a one-rep-max estimate is guesswork; the server leaves such sets out too. */
export const MAX_REPS_FOR_1RM = 12

/**
 * Epley's estimated one-rep max, kg × (1 + reps / 30), to one decimal — the same number the server keeps
 * (s2000Coaching `TrainingStatsCalculator.estimate`). A single counts at its own weight. Null for a set without
 * weight, without reps, or above {@link MAX_REPS_FOR_1RM} reps.
 */
export function estimateOneRepMax(weightKg: number | null, reps: number): number | null {
  if (weightKg === null || !(weightKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS_FOR_1RM) return null
  const estimate = reps === 1 ? weightKg : weightKg * (1 + reps / 30)
  return Math.round(estimate * 10 + 1e-9) / 10
}

export interface BestSet {
  /** Where it is in the list given, from 0. */
  index: number
  weightKg: number
  reps: number
  estimateKg: number
}

/**
 * A workout's progress record for one exercise: the set with the highest estimated one-rep max. Of 10 kg × 10
 * (13,3) and 20 kg × 6 (24) it is the second. On a tie the earlier set stays, as on the server.
 */
export function bestSet(sets: { weightKg: number | null; reps: number }[]): BestSet | null {
  let best: BestSet | null = null
  sets.forEach((set, index) => {
    const estimate = estimateOneRepMax(set.weightKg, set.reps)
    if (estimate !== null && (best === null || estimate > best.estimateKg)) {
      best = { index, weightKg: set.weightKg as number, reps: set.reps, estimateKg: estimate }
    }
  })
  return best
}

/** The same, read from the boxes being filled in on the log screen ("62,5" and "8"). */
export function bestCell(cells: Cell[]): BestSet | null {
  return bestSet(
    cells.map((cell) => {
      const weightText = cell.weightKg.trim().replace(',', '.')
      return { weightKg: weightText === '' ? null : Number(weightText), reps: cell.reps.trim() === '' ? 0 : Number(cell.reps.trim()) }
    }),
  )
}

/** "20 kg × 6 · 1RM ≈ 24 kg" */
export function bestSetText(best: Pick<BestSet, 'weightKg' | 'reps' | 'estimateKg'>): string {
  return `${kgText(best.weightKg)} kg × ${best.reps} · 1RM ≈ ${kgText(best.estimateKg)} kg`
}
