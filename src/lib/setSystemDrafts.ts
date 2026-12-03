import { CLUSTER_REST_RANGE, type SetCluster, type SetDrop } from '@/types/training'

/** A drop as the form holds it: what the coach is typing, checked on save. */
export type DropDraft = SetDrop

/** A cluster as the form holds it: the boxes are text until saved. */
export interface ClusterDraft {
  fromSet: number
  toSet: number
  rest: string
  step: string
}

/** What a newly chosen drop set starts with: two drops, the set's own reps, 20 % lighter each time. */
export function defaultDrop(reps: string): DropDraft {
  return { count: 2, reps: reps.trim(), percent: 20 }
}

export function draftOfCluster(cluster: SetCluster): ClusterDraft {
  return {
    fromSet: cluster.fromSet,
    toSet: cluster.toSet,
    rest: String(cluster.restSeconds),
    step: cluster.repStep == null ? '' : String(cluster.repStep),
  }
}

/** "-2" → -2, "" → null, anything else → NaN (the form says so). */
export function parseStep(text: string): number | null {
  const trimmed = text.trim().replace('−', '-')
  if (trimmed === '') return null
  return /^[+-]?\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

/** The clusters ready to send, or the first thing wrong with them in words. */
export function clustersToSend(drafts: ClusterDraft[], sets: number): { clusters: SetCluster[] } | { error: string } {
  const clusters: SetCluster[] = []
  for (const draft of drafts) {
    const which = `${draft.fromSet}.–${draft.toSet}. set kümesi`
    if (draft.toSet > sets || draft.fromSet >= draft.toSet) {
      return { error: `${which}: en az iki ardışık, var olan seti seç.` }
    }
    const rest = Number(draft.rest.trim())
    if (draft.rest.trim() === '' || !Number.isInteger(rest) || rest < CLUSTER_REST_RANGE.min || rest > CLUSTER_REST_RANGE.max) {
      return { error: `${which}: aradaki dinlenmeyi ${CLUSTER_REST_RANGE.min}-${CLUSTER_REST_RANGE.max} saniye olarak yaz.` }
    }
    const step = parseStep(draft.step)
    if (Number.isNaN(step) || (step !== null && Math.abs(step) > 20)) {
      return { error: `${which}: tekrar farkını -20 ile +20 arasında tam sayı olarak yaz (örn. -2).` }
    }
    clusters.push({ fromSet: draft.fromSet, toSet: draft.toSet, restSeconds: rest, repStep: step })
  }
  return { clusters }
}

