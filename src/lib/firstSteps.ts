/** A new member's first three things on Ana Menü, ticked off as they are done. */
export interface FirstStep {
  id: 'consent' | 'measurement' | 'workout'
  title: string
  hint: string
  done: boolean
  /** Cannot be done yet (no plan written). */
  waiting: boolean
}

/** Accounts older than this never see the list. */
export const FIRST_STEPS_DAYS = 30

export function firstSteps(input: {
  createdAt: string
  consented: boolean
  /** Undefined while it is not known yet: nothing is shown until it is. */
  measurements: number | undefined
  workouts: number | undefined
  hasPlan: boolean
  now: number
}): FirstStep[] | null {
  const age = input.now - Date.parse(input.createdAt)
  if (!(age <= FIRST_STEPS_DAYS * 86_400_000)) return null
  if (input.workouts === undefined || (input.consented && input.measurements === undefined)) return null
  const steps: FirstStep[] = [
    { id: 'consent', title: 'Sağlık verisi rızası', hint: 'İsteğe bağlı; ölçüm ve fotoğraf bölümlerini açar.', done: input.consented, waiting: false },
    { id: 'measurement', title: 'İlk ölçünü gir', hint: 'Boy, kilo ve çevre ölçülerin; ilerlemen buradan başlar.', done: (input.measurements ?? 0) > 0, waiting: false },
    {
      id: 'workout',
      title: 'İlk antrenmanını kaydet',
      hint: input.hasPlan ? 'Sıradaki antrenmanını aç, setleri işaretle.' : 'Koçun planını yazınca açılacak.',
      done: input.workouts > 0,
      waiting: !input.hasPlan,
    },
  ]
  return steps.every((step) => step.done) ? null : steps
}
