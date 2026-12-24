/** A training system from the coach's library (6'lı set, piramit, A-B-A ...): the principle and its steps in order. Copy of the site's type. */
export interface TrainingSystem {
  id: string
  name: string
  principle: string
  steps: string[]
}

export interface SaveTrainingSystemInput {
  name: string
  principle: string
  steps: string[]
}

export const MAX_SYSTEM_STEPS = 12

/** "Piramit: 12 tekrar · 10 tekrar · 8 tekrar." — the system on one line (paper, notes). */
export function systemText(system: Pick<TrainingSystem, 'name' | 'steps'>): string {
  return `${system.name}: ${system.steps.join(' · ')}.`
}
