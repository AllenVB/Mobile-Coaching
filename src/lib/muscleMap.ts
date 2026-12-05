import type { MuscleLoad } from '@/types/muscleLoad'
import { MUSCLES, muscleLabel, type Muscle, type MuscleShare } from '@/types/training'

/**
 * The 3D model's region nodes (assets/models/muscles.glb, adapted from Z-Anatomy) to the muscles the server counts.
 * Regions not listed here (neck, hands, feet, shins, deep and breathing muscles) are drawn in the plain muscle tone.
 */
export const MODEL_REGIONS: Readonly<Record<string, Muscle>> = {
  pec_major_upper: 'GOGUS',
  pec_major_lower: 'GOGUS',
  serratus_anterior: 'GOGUS',
  upper_traps: 'TRAPEZ',
  mid_traps: 'TRAPEZ',
  lower_traps: 'TRAPEZ',
  rhomboids: 'TRAPEZ',
  upper_lats: 'KANAT',
  lower_lats: 'KANAT',
  teres_major: 'KANAT',
  erector_spinae: 'BEL',
  anterior_delt: 'ON_OMUZ',
  lateral_delt: 'YAN_OMUZ',
  posterior_delt: 'ARKA_OMUZ',
  rotator_cuff: 'ARKA_OMUZ',
  biceps: 'BICEPS',
  brachialis: 'BICEPS',
  triceps_lateral: 'TRICEPS',
  triceps_long: 'TRICEPS',
  triceps_medial: 'TRICEPS',
  brachioradialis: 'ON_KOL',
  forearm_extensors: 'ON_KOL',
  forearm_flexors: 'ON_KOL',
  rectus_abdominis: 'KARIN',
  transverse_abdominis: 'KARIN',
  obliques: 'YAN_KARIN',
  glute_max: 'KALCA',
  glute_med: 'KALCA',
  rectus_femoris: 'ON_BACAK',
  vastus_group: 'ON_BACAK',
  hip_flexors: 'ON_BACAK',
  lateral_hamstrings: 'ARKA_BACAK',
  medial_hamstrings: 'ARKA_BACAK',
  adductors: 'IC_BACAK',
  gastrocnemius: 'BALDIR',
  soleus: 'BALDIR',
}

/** The head, bones, tendons and the see-through skin over hands and feet: drawn as they are, never picked. */
export const CONTEXT_NODES: ReadonlySet<string> = new Set(['body_context', 'context_bone', 'context_tendon', 'context_skin'])

/** The anatomy-book tone of a muscle nobody has worked, and of the regions the map does not count. */
export const MUSCLE_TONE = '#9a4a44'

/** Least worked → most worked. */
export const LOAD_STOPS = [
  { at: 0, color: '#3fb96b' },
  { at: 1 / 3, color: '#f2c94c' },
  { at: 2 / 3, color: '#f08a3c' },
  { at: 1, color: '#e0433f' },
] as const

function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function hexOf([red, green, blue]: [number, number, number]): string {
  return `#${[red, green, blue].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

/** The colour for a share of the most worked muscle (0…1), blended between the stops; null → not worked. */
export function loadColor(ratio: number | null): string {
  if (ratio === null || Number.isNaN(ratio)) return MUSCLE_TONE
  const value = Math.min(1, Math.max(0, ratio))
  const upper = LOAD_STOPS.findIndex((stop) => stop.at >= value)
  if (upper <= 0) return LOAD_STOPS[0].color
  const low = LOAD_STOPS[upper - 1]
  const high = LOAD_STOPS[upper]
  const mix = (value - low.at) / (high.at - low.at)
  const [a, b] = [channels(low.color), channels(high.color)]
  return hexOf([0, 1, 2].map((index) => a[index] + (b[index] - a[index]) * mix) as [number, number, number])
}

/** Each muscle's share of the most worked one; null for a muscle with no sets (or when nothing was logged). */
export function loadRatios(load: MuscleLoad | null | undefined): Map<Muscle, number | null> {
  const sets = new Map<Muscle, number>((load?.muscles ?? []).map((entry) => [entry.muscle, entry.sets]))
  const most = Math.max(0, ...sets.values())
  return new Map(MUSCLES.map(({ value }) => {
    const count = sets.get(value) ?? 0
    return [value, most > 0 && count > 0 ? count / most : null] as const
  }))
}

export interface MuscleRank {
  muscle: Muscle
  sets: number
}

/** The most worked muscles, and the ones left behind (not worked at all first, then the least worked). */
export function rankMuscles(load: MuscleLoad | null | undefined, count = 3): { most: MuscleRank[]; least: MuscleRank[] } {
  const all = MUSCLES.map(({ value }) => ({ muscle: value, sets: load?.muscles.find((entry) => entry.muscle === value)?.sets ?? 0 }))
  const worked = all.filter((entry) => entry.sets > 0).sort((a, b) => b.sets - a.sets)
  const least = [...all].sort((a, b) => a.sets - b.sets).slice(0, count)
  return { most: worked.slice(0, count), least: worked.length === 0 ? [] : least }
}

/** "12", "7,5": effective sets as the member reads them. */
export function setsText(sets: number): string {
  return Number.isInteger(sets) ? String(sets) : sets.toFixed(1).replace('.', ',')
}

/** "Göğüs %60 · Ön omuz %20 · Triceps %20": how an exercise's work splits between muscles, largest share first. */
export function sharesText(shares: readonly MuscleShare[] | undefined): string {
  return [...(shares ?? [])]
    .sort((a, b) => b.share - a.share)
    .map((entry) => `${muscleLabel(entry.muscle)} %${entry.share}`)
    .join(' · ')
}
