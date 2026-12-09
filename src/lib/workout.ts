import type { PlanDay, PlanExercise, SaveWorkoutLogInput, WorkoutLog } from '@/types/training'

/** The coach and the members are in Türkiye: "today" is the date on an Istanbul wall clock, wherever the phone is. */
export function todayIso(now: Date = new Date(), timeZone = 'Europe/Istanbul'): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** `iso` moved by `days` (negative is earlier). */
export function shiftDay(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** "1 Aralık Pazartesi", or "Bugün" / "Dün". */
export function dateLabel(iso: string, today: string): string {
  if (iso === today) return 'Bugün'
  if (iso === shiftDay(today, -1)) return 'Dün'
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' })
}

/** "18 Kas" */
export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** "62,5" — weights the Turkish way. */
export function kgText(weight: number): string {
  return weight.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
}

export interface Cell {
  reps: string
  weightKg: string
}

/** How many boxes an exercise gets: one per written set, or the older count. */
export function setCountOf(exercise: PlanExercise): number {
  return exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps.length : exercise.setCount
}

/** The boxes for a day, filled from what was already recorded for that date (if anything). */
export function seedCells(day: PlanDay, existing?: WorkoutLog): Record<string, Cell[]> {
  const cells: Record<string, Cell[]> = {}
  for (const exercise of day.exercises) {
    cells[exercise.id] = Array.from({ length: setCountOf(exercise) }, (_unused, index) => {
      const recorded = existing?.sets.find((set) => set.planExerciseId === exercise.id && set.setNumber === index + 1)
      return {
        reps: recorded ? String(recorded.reps) : '',
        weightKg: recorded?.weightKg != null ? kgText(recorded.weightKg) : '',
      }
    })
  }
  return cells
}

export interface PreviousSets {
  performedOn: string
  sets: { setNumber: number; reps: number; weightKg: number | null; rpe?: number | null }[]
}

/**
 * What was done on this exercise the last time before `date`: first by the plan's exercise, then (after a plan change)
 * by its name. Same rule as the website.
 */
export function previousSets(logs: WorkoutLog[], exercise: { planExerciseId: string; name: string }, date: string): PreviousSets | null {
  const name = exercise.name.trim().toLocaleLowerCase('tr-TR')
  const earlier = logs.filter((log) => log.performedOn < date).sort((a, b) => b.performedOn.localeCompare(a.performedOn))
  for (const match of [
    (set: WorkoutLog['sets'][number]) => set.planExerciseId === exercise.planExerciseId,
    (set: WorkoutLog['sets'][number]) => set.exerciseName.trim().toLocaleLowerCase('tr-TR') === name,
  ]) {
    for (const log of earlier) {
      const sets = log.sets.filter(match)
      if (sets.length > 0) {
        return {
          performedOn: log.performedOn,
          sets: sets.map(({ setNumber, reps, weightKg, rpe }) => ({ setNumber, reps, weightKg, ...(rpe != null ? { rpe } : {}) })).sort((a, b) => a.setNumber - b.setNumber),
        }
      }
    }
  }
  return null
}

/** "12 × 60 kg · 10 × 62,5 kg · 8" */
export function previousText(previous: PreviousSets): string {
  return previous.sets.map((set) => (set.weightKg != null ? `${set.reps} × ${kgText(set.weightKg)} kg` : `${set.reps}`)).join(' · ')
}

/** Last time's weights written into the empty kg boxes (a filled box is never overwritten). */
export function copyWeights(cells: Cell[], previous: PreviousSets): Cell[] {
  return cells.map((cell, index) => {
    if (cell.weightKg.trim() !== '') return cell
    const weight = previous.sets.find((set) => set.setNumber === index + 1)?.weightKg
    return weight != null ? { ...cell, weightKg: kgText(weight) } : cell
  })
}

/**
 * The boxes as a request. A set with no reps was not done and is left out. Returns the first problem in Turkish
 * instead when a box holds something the server would refuse.
 */
export function buildWorkout(
  day: PlanDay,
  date: string,
  cells: Record<string, Cell[]>,
  note: string | null,
): { input: SaveWorkoutLogInput } | { error: string } {
  const sets: SaveWorkoutLogInput['sets'] = []
  for (const exercise of [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)) {
    for (const [index, cell] of (cells[exercise.id] ?? []).entries()) {
      if (cell.reps.trim() === '') continue
      const reps = Number(cell.reps.trim())
      const weightText = cell.weightKg.trim().replace(',', '.')
      const weight = weightText === '' ? null : Number(weightText)
      if (!Number.isInteger(reps) || reps < 0 || reps > 1000) {
        return { error: `${exercise.exercise.name} ${index + 1}. set: tekrar sayısını tam sayı olarak yaz.` }
      }
      if (weight !== null && !(Number.isFinite(weight) && weight >= 0 && weight <= 999)) {
        return { error: `${exercise.exercise.name} ${index + 1}. set: kiloyu 0 ile 999 arasında yaz (örn. 62,5).` }
      }
      sets.push({ planExerciseId: exercise.id, setNumber: index + 1, reps, weightKg: weight })
    }
  }
  if (sets.length === 0) return { error: 'En az bir setin tekrar sayısını yaz.' }
  return { input: { dayId: day.id, performedOn: date, note: note?.trim() ? note.trim() : null, sets } }
}

/**
 * The plan day "+" opens on, as on the website (s2000Coaching → frontend/src/lib/workoutStats.ts): the one already
 * logged on `date` if there is one, otherwise the day after the most recently logged one (wrapping round to the
 * first), otherwise the first day. Only days of the plan count.
 */
export function suggestedDayId(dayIds: string[], logs: Pick<WorkoutLog, 'dayId' | 'performedOn'>[], date: string): string | null {
  if (dayIds.length === 0) return null
  const own = logs.filter((log) => dayIds.includes(log.dayId) && log.performedOn <= date)
  const sameDay = own.find((log) => log.performedOn === date)
  if (sameDay) return sameDay.dayId
  const last = own.reduce<Pick<WorkoutLog, 'dayId' | 'performedOn'> | null>((latest, log) => (!latest || log.performedOn > latest.performedOn ? log : latest), null)
  if (!last) return dayIds[0]
  return dayIds[(dayIds.indexOf(last.dayId) + 1) % dayIds.length]
}

/** "2 hareket · 9 set · 4.250 kg toplam" */
export function workoutSummary(log: WorkoutLog): string {
  const exercises = new Set(log.sets.map((set) => set.planExerciseId)).size
  const volume = log.sets.reduce((total, set) => total + (set.weightKg ?? 0) * set.reps, 0)
  return `${exercises} hareket · ${log.sets.length} set${volume > 0 ? ` · ${kgText(Math.round(volume))} kg toplam` : ''}`
}
