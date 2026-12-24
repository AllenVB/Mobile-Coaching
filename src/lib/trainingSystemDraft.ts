import { MAX_SYSTEM_STEPS, type SaveTrainingSystemInput } from '@/types/trainingSystem'

/** What the system form sends: trimmed, blank steps dropped, with the site's rules (name, principle, 1–12 steps). */
export function systemInput(draft: { name: string; principle: string; steps: string[] }): { input: SaveTrainingSystemInput } | { error: string } {
  const name = draft.name.trim()
  const principle = draft.principle.trim()
  const steps = draft.steps.map((step) => step.trim()).filter(Boolean)
  if (name === '') return { error: 'Sistemin adını yaz.' }
  if (name.length > 80) return { error: 'Ad en fazla 80 karakter olabilir.' }
  if (principle === '') return { error: 'Sistemin ilkesini birkaç cümleyle yaz.' }
  if (principle.length > 1000) return { error: 'İlke en fazla 1000 karakter olabilir.' }
  if (steps.length === 0) return { error: 'En az bir adım yaz.' }
  if (steps.length > MAX_SYSTEM_STEPS) return { error: `En fazla ${MAX_SYSTEM_STEPS} adım yazabilirsin.` }
  return { input: { name, principle, steps } }
}
