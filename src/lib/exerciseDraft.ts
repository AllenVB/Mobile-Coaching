import { clustersToSend, defaultDrop, draftOfCluster, type ClusterDraft } from '@/lib/setSystemDrafts'
import {
  DEFAULT_WEIGHT_PERCENT,
  MAX_DROPS,
  MAX_SETS,
  MAX_WEIGHT_PERCENT,
  type PlanExercise,
  type SetDrop,
  type SetType,
  type UpsertPlanExerciseInput,
} from '@/types/training'

/**
 * An exercise as the coach edits it on the phone: one row per set (reps, kind, weight share and, for a drop set, how it
 * drops), clusters, superset, target weight, rest and a note. The checks are the server's (SetSystems,
 * UpsertPlanExerciseRequest) and the website's editor (s2000Coaching → components/training/PlanEditor.tsx), so a save
 * the phone allows is one the server takes.
 */

export interface SetDraft {
  reps: string
  type: SetType
  /** "70" for 70 % of the working weight; empty for none. */
  weight: string
  drop: SetDrop | null
}

export interface ExerciseDraft {
  name: string
  sets: SetDraft[]
  clusters: ClusterDraft[]
  supersetWithNext: boolean
  targetWeight: string
  rest: string
  note: string
}

export function emptySet(reps = ''): SetDraft {
  return { reps, type: 'NORMAL', weight: '', drop: null }
}

export function emptyExerciseDraft(): ExerciseDraft {
  return { name: '', sets: [emptySet('10'), emptySet('10'), emptySet('10')], clusters: [], supersetWithNext: false, targetWeight: '', rest: '90', note: '' }
}

/** The draft of an exercise already in the plan; one written the older way (count + reps) becomes that many rows. */
export function draftOfExercise(exercise: PlanExercise): ExerciseDraft {
  const perSet = exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps : Array.from({ length: exercise.setCount }, () => exercise.reps)
  return {
    name: exercise.exercise.name,
    sets: perSet.map((reps, index) => ({
      reps,
      type: exercise.setTypes?.[index] ?? 'NORMAL',
      weight: exercise.setWeightPercents?.[index] != null ? String(exercise.setWeightPercents[index]) : '',
      drop: exercise.drops?.[index] ?? null,
    })),
    clusters: (exercise.clusters ?? []).map(draftOfCluster),
    supersetWithNext: exercise.supersetWithNext === true,
    targetWeight: exercise.targetWeightKg != null ? String(exercise.targetWeightKg).replace('.', ',') : '',
    rest: exercise.restSeconds != null ? String(exercise.restSeconds) : '',
    note: exercise.note ?? '',
  }
}

/**
 * Picking a kind for a set: an empty weight box gets that kind's usual share (warm-up 80 %, feeling 50 %, backoff
 * 70 %), and a drop set starts with two drops of the set's own reps, 20 % lighter each time.
 */
export function withSetType(set: SetDraft, type: SetType): SetDraft {
  const suggested = DEFAULT_WEIGHT_PERCENT[type]
  return {
    ...set,
    type,
    weight: set.weight.trim() === '' && suggested != null && type !== 'NORMAL' ? String(suggested) : set.weight,
    drop: type === 'DROP' ? (set.drop ?? defaultDrop(set.reps)) : null,
  }
}

export function addSet(draft: ExerciseDraft): ExerciseDraft {
  if (draft.sets.length >= MAX_SETS) return draft
  const last = draft.sets[draft.sets.length - 1]
  return { ...draft, sets: [...draft.sets, emptySet(last?.reps ?? '')] }
}

/** Removing a set also drops a cluster that no longer fits. */
export function removeSet(draft: ExerciseDraft, index: number): ExerciseDraft {
  if (draft.sets.length <= 1) return draft
  const sets = draft.sets.filter((_set, at) => at !== index)
  return { ...draft, sets, clusters: draft.clusters.filter((cluster) => cluster.toSet <= sets.length) }
}

function decimal(text: string): number {
  const trimmed = text.trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

export function exerciseInput(draft: ExerciseDraft): { input: UpsertPlanExerciseInput } | { error: string } {
  const name = draft.name.trim()
  if (!name) return { error: 'Hareketin adını yaz.' }
  if (name.length > 120) return { error: 'Hareket adı en fazla 120 karakter olabilir.' }
  if (draft.sets.length === 0 || draft.sets.length > MAX_SETS) return { error: `1 ile ${MAX_SETS} arasında set olmalı.` }

  const setReps: string[] = []
  const setWeightPercents: (number | null)[] = []
  const drops: (SetDrop | null)[] = []
  for (const [index, set] of draft.sets.entries()) {
    const which = `${index + 1}. set`
    const reps = set.reps.trim()
    if (!reps) return { error: `${which}: tekrarı yaz (örn. 8-10).` }
    if (reps.length > 16) return { error: `${which}: tekrar en fazla 16 karakter olabilir.` }
    setReps.push(reps)

    const weight = set.weight.trim()
    if (weight === '') setWeightPercents.push(null)
    else {
      const percent = Number(weight.replace('%', ''))
      if (!Number.isInteger(percent) || percent < 1 || percent > MAX_WEIGHT_PERCENT) {
        return { error: `${which}: ağırlık yüzdesi 1 ile ${MAX_WEIGHT_PERCENT} arasında tam sayı olmalı.` }
      }
      setWeightPercents.push(percent)
    }

    if (set.type === 'DROP') {
      const drop = set.drop
      if (!drop || !drop.reps.trim()) return { error: `${which} drop set: düşüş sayısını, düşüş tekrarını ve ağırlık yüzdesini gir.` }
      if (!Number.isInteger(drop.count) || drop.count < 1 || drop.count > MAX_DROPS) return { error: `${which} drop set: düşüş sayısı 1 ile ${MAX_DROPS} arasında olmalı.` }
      if (!Number.isInteger(drop.percent) || drop.percent < 5 || drop.percent > 60) return { error: `${which} drop set: ağırlık düşüşü %5 ile %60 arasında olmalı.` }
      if (drop.reps.trim().length > 16 || /[|:;]/.test(drop.reps)) return { error: `${which} drop set: düşüş tekrarı en fazla 16 karakter olmalı (| : ; olmadan).` }
      drops.push({ count: drop.count, reps: drop.reps.trim(), percent: drop.percent })
    } else drops.push(null)
  }

  const clusters = clustersToSend(
    [...draft.clusters].sort((a, b) => a.fromSet - b.fromSet),
    draft.sets.length,
  )
  if ('error' in clusters) return clusters
  for (let at = 1; at < clusters.clusters.length; at += 1) {
    if (clusters.clusters[at].fromSet <= clusters.clusters[at - 1].toSet) return { error: 'Kümeler aynı seti paylaşamaz.' }
  }

  let targetWeightKg: number | null = null
  if (draft.targetWeight.trim()) {
    targetWeightKg = decimal(draft.targetWeight)
    if (Number.isNaN(targetWeightKg) || targetWeightKg > 999) return { error: 'Hedef ağırlığı kilogram olarak yaz (en fazla 999).' }
  }
  let restSeconds: number | null = null
  if (draft.rest.trim()) {
    restSeconds = Number(draft.rest.trim())
    if (!Number.isInteger(restSeconds) || restSeconds < 0 || restSeconds > 900) return { error: 'Dinlenmeyi 0 ile 900 saniye arasında yaz.' }
  }
  if (draft.note.length > 2000) return { error: 'Not en fazla 2000 karakter olabilir.' }

  return {
    input: {
      exerciseName: name,
      setReps,
      setTypes: draft.sets.map((set) => set.type),
      setWeightPercents,
      drops,
      clusters: clusters.clusters,
      supersetWithNext: draft.supersetWithNext,
      targetWeightKg,
      restSeconds,
      note: draft.note.trim() || null,
    },
  }
}
