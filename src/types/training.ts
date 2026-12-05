export const MUSCLE_GROUPS = [
  { value: 'GOGUS', label: 'Göğüs' },
  { value: 'SIRT', label: 'Sırt' },
  { value: 'OMUZ', label: 'Omuz' },
  { value: 'KOL', label: 'Kol' },
  { value: 'BACAK', label: 'Bacak' },
  { value: 'KARIN', label: 'Karın' },
  { value: 'KARDIYO', label: 'Kardiyo' },
  { value: 'TUM_VUCUT', label: 'Tüm Vücut' },
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]['value']

/** Empty for an exercise the coach only typed into a plan, which has no group. */
export function muscleGroupLabel(group: MuscleGroup | null): string {
  return group === null ? '' : (MUSCLE_GROUPS.find((entry) => entry.value === group)?.label ?? group)
}

/** The muscles of the muscle map, finer than the group; the server's `Muscle`. */
export const MUSCLES = [
  { value: 'GOGUS', label: 'Göğüs' },
  { value: 'TRAPEZ', label: 'Trapez' },
  { value: 'KANAT', label: 'Kanat (lat)' },
  { value: 'BEL', label: 'Bel' },
  { value: 'ON_OMUZ', label: 'Ön omuz' },
  { value: 'YAN_OMUZ', label: 'Yan omuz' },
  { value: 'ARKA_OMUZ', label: 'Arka omuz' },
  { value: 'BICEPS', label: 'Biceps' },
  { value: 'TRICEPS', label: 'Triceps' },
  { value: 'ON_KOL', label: 'Ön kol' },
  { value: 'KARIN', label: 'Karın' },
  { value: 'YAN_KARIN', label: 'Yan karın' },
  { value: 'KALCA', label: 'Kalça' },
  { value: 'ON_BACAK', label: 'Ön bacak' },
  { value: 'ARKA_BACAK', label: 'Arka bacak' },
  { value: 'IC_BACAK', label: 'İç bacak' },
  { value: 'BALDIR', label: 'Baldır' },
] as const

export type Muscle = (typeof MUSCLES)[number]['value']

export function muscleLabel(muscle: Muscle): string {
  return MUSCLES.find((entry) => entry.value === muscle)?.label ?? muscle
}

export interface Exercise {
  id: string
  name: string
  muscleGroup: MuscleGroup | null
  /** The address as stored; for an old entry that is not YouTube it is all there is. */
  videoUrl: string | null
  /** What the player is built from; null when there is no YouTube video. */
  video: ExerciseVideo | null
  note: string | null
  /** A demonstration image the coach uploaded; shown to the member at the start of the exercise. */
  hasImage: boolean
  /** When the image was last replaced; part of its address so a browser never shows an old one. */
  imageUpdatedAt: string | null
  /** How the coach split the exercise's work between muscles, in percent; empty when not set. */
  muscleShares?: MuscleShare[]
  /** What the muscle map counts: the coach's split, or what the name (failing that, the group) suggests. */
  effectiveMuscleShares?: MuscleShare[]
  muscleSource?: MuscleSource
}

/** One muscle's share of an exercise's work, in percent (an exercise's shares add up to 100). */
export interface MuscleShare {
  muscle: Muscle
  share: number
}

/** Where an exercise's split comes from: the coach, the exercise's name, its group, or nowhere. */
export type MuscleSource = 'NAMED' | 'NAME' | 'GROUP' | 'NONE'

export interface MuscleSuggestion {
  muscleShares: MuscleShare[]
  source: MuscleSource
}

export interface ExerciseVideo {
  id: string
  startSeconds: number
}

export interface UpsertExerciseInput {
  name: string
  muscleGroup: MuscleGroup | null
  videoUrl?: string | null
  note?: string | null
  /** Left out, the exercise keeps its split; an empty list hands it back to its name and group. */
  muscleShares?: MuscleShare[]
}

export interface SetLog {
  planExerciseId: string
  /** The exercise's name, sent with the set so a screen can name it without the plan at hand. */
  exerciseName: string
  setNumber: number
  reps: number
  weightKg: number | null
  rpe: number | null
}

export interface PlanExercise {
  id: string
  exercise: Exercise
  displayOrder: number
  setCount: number
  /** Free text: "8-10", "AMRAP", "30-25-20" — the per-set targets joined when there are some. */
  reps: string
  /**
   * The rep target of each set as the coach wrote them; empty for an exercise written with
   * one free-text reps. A plan cached on a phone before this existed has no such field at all.
   */
  setReps?: string[]
  /** The kind of each set, as long as {@link setReps}. Absent from plans cached before set kinds existed. */
  setTypes?: SetType[]
  /** As long as {@link setReps}: each set's weight as a percentage of the working weight, null where none. */
  setWeightPercents?: (number | null)[]
  /** As long as {@link setReps}: how each drop set drops, null for the other sets. Absent from older plans. */
  drops?: (SetDrop | null)[]
  /** Groups of consecutive sets done as clusters. Absent from older plans. */
  clusters?: SetCluster[]
  /** Done back to back with the next exercise of the day (a superset). */
  supersetWithNext?: boolean
  targetWeightKg: number | null
  restSeconds: number | null
  note: string | null
  /** What the member recorded last time; empty on the coach side. */
  lastPerformed: SetLog[]
  /** Top weight of each of the member's sessions of this exercise, oldest first; at most ten. */
  weightHistory?: WeightEntry[]
}

export interface WeightEntry {
  /** Counts the member's sessions of this exercise from 1, and keeps counting past ten. */
  sessionNumber: number
  performedOn: string
  /** Null when the sets were recorded without a weight. */
  topWeightKg: number | null
}

/** Most sets one exercise can have; the server enforces the same number. */
export const MAX_SETS = 10

/** A programme has between one and seven training days. */
export const MAX_DAYS = 7

export interface PlanDay {
  id: string
  dayOrder: number
  name: string
  note: string | null
  lastPerformedOn: string | null
  exercises: PlanExercise[]
}

export interface TrainingPlan {
  id: string
  name: string
  note: string | null
  template: boolean
  active: boolean
  updatedAt: string
  days: PlanDay[]
}

export interface UpsertPlanInput {
  name: string
  note?: string | null
}

export interface UpsertPlanExerciseInput {
  /** Either an exercise already in the catalogue … */
  exerciseId?: string
  /** … or its name as the coach typed it (found or created in the catalogue). */
  exerciseName?: string
  /** The rep target of each set, up to ten; blank cells after the last filled one are fine, gaps are not. */
  setReps: string[]
  /** The kind of each set, in the same order; a missing one is a working set. */
  setTypes?: SetType[]
  /** For each set in order: its weight as a percentage of the working weight (1-200), or null. */
  setWeightPercents?: (number | null)[]
  /** For each set in order: how a drop set drops; null for the others. */
  drops?: (SetDrop | null)[]
  clusters?: SetCluster[]
  supersetWithNext?: boolean
  setCount?: number
  reps?: string
  targetWeightKg?: number | null
  restSeconds?: number | null
  note?: string | null
}

export interface WorkoutLog {
  id: string
  dayId: string
  dayName: string
  performedOn: string
  note: string | null
  sets: SetLog[]
  /** The coach's reaction (an emoji) and one-line comment on this workout; null when the coach has not answered. */
  coachReaction?: string | null
  coachComment?: string | null
  coachReactedAt?: string | null
}

/** The reactions a coach can leave on a workout; the server accepts these only. */
export const WORKOUT_REACTIONS = ['👍', '🔥', '💪', '👏', '🎯'] as const

export interface SaveWorkoutLogInput {
  dayId: string
  performedOn: string
  note?: string | null
  sets: {
    planExerciseId: string
    setNumber: number
    reps: number
    weightKg?: number | null
    /** Perceived effort 1–10; left out when the member did not say. */
    rpe?: number | null
  }[]
}

/** Mirrors the backend's training statistics; every suggestion carries its own reasoning. */
export interface TrainingStats {
  exercises: ExerciseStats[]
  weeklyVolume: WeekVolume[]
}

export interface ExerciseStats {
  exerciseId: string
  name: string
  sessions: number
  lastSessionOn: string
  lastTopWeightKg: number | null
  /** Null when no set qualified: no weight logged, or only sets above 12 reps. */
  best: { estimatedOneRepMaxKg: number; weightKg: number; reps: number; on: string } | null
  newRecordInLastSession: boolean
  suggestion: { kind: 'INCREASE' | 'HOLD' | 'INSUFFICIENT'; nextWeightKg: number | null; text: string }
  /**
   * Each session's progress record, oldest first: its set with the highest estimated 1RM. `weightKg` and `reps` are
   * that set; servers before s2000Coaching `feat/session-best-set` leave them out.
   */
  progress: { on: string; estimatedOneRepMaxKg: number; weightKg?: number; reps?: number }[]
}

export interface WeekVolume {
  weekStart: string
  sets: number
  volumeKg: number
}

/** What a set is for: a working set, or one of the kinds the coach marks. */
export type SetType = 'NORMAL' | 'ISINMA' | 'HISSETME' | 'TUKENIS' | 'BACKOFF' | 'DROP'

/** How a drop set goes on after its main set: `count` drops of `reps` each, the weight `percent` lower every time. */
export interface SetDrop {
  count: number
  reps: string
  percent: number
}

/** Sets `fromSet`–`toSet` (1-based) done as one cluster: `restSeconds` apart, each `repStep` reps more (or fewer). */
export interface SetCluster {
  fromSet: number
  toSet: number
  restSeconds: number
  repStep: number | null
}

/** The limits the server checks too. */
export const MAX_DROPS = 5
export const DROP_PERCENTS = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60] as const
export const CLUSTER_REST_RANGE = { min: 5, max: 180 } as const

/** Each kind with its name, the word shown beside a set, and what the member is told to do in it. */
export const SET_TYPES: { value: SetType; label: string; short: string; description: string }[] = [
  {
    value: 'NORMAL',
    label: 'Çalışma seti',
    short: '',
    description: 'Efor yüksek olsun. Formu bozmadan RIR 1 civarına (1 tekrar daha yapabilecek kadar) yaklaşmak için tüm eforunu ver.',
  },
  {
    value: 'ISINMA',
    label: 'Isınma seti',
    short: 'ısınma',
    description: 'Çalışma setinden %20 daha hafif ağırlıkla yap. Yorulmadan sadece kasını harekete alıştır.',
  },
  {
    value: 'HISSETME',
    label: 'Kası hissetme seti',
    short: 'hissetme',
    description: 'Çalışma setindeki ağırlığın yarısıyla yap. Yorulmadan harekete adapte ol.',
  },
  {
    value: 'TUKENIS',
    label: 'Tükeniş seti',
    short: 'tükeniş',
    description: 'Son tekrarlarda formun bozulabilir. Çalışma setinden daha ağır kiloyla çalışmaya özen göster.',
  },
  {
    value: 'BACKOFF',
    label: 'Backoff set',
    short: 'backoff',
    description: 'Formu asla bozma. Çalışma setinden %30 hafif ağırlıkla yap ve RIR 2’ye (2 tekrar daha yapabilecek kadar) gelene kadar devam et.',
  },
  {
    value: 'DROP',
    label: 'Drop set',
    short: 'drop',
    description:
      'Seti yazılan tekrara kadar yap, dinlenmeden ağırlığı koçunun yazdığı oranda azaltıp düşüş tekrarını yap; düşüş sayısı kadar sürdür.',
  },
]

/** The word for a set's kind wherever every set is named, a working set included: "çalışma", "ısınma"… */
export function setTypeName(type: string | undefined): string {
  return setTypeShort(type) || 'çalışma'
}

/** "2 düşüş × 8-10 tekrar, her düşüşte %20 hafiflet". */
export function dropText(drop: SetDrop): string {
  const reps = /^[\d\s\-–]+$/.test(drop.reps) ? `${drop.reps} tekrar` : drop.reps
  return `${drop.count} düşüş × ${reps}, her düşüşte ağırlığı %${drop.percent} azalt`
}

/** "1.–2. set küme: aralarında 15 sn dinlen, her sette 2 tekrar az". */
export function clusterText(cluster: SetCluster): string {
  const step =
    cluster.repStep == null || cluster.repStep === 0
      ? ''
      : `, her sette ${Math.abs(cluster.repStep)} tekrar ${cluster.repStep < 0 ? 'az' : 'fazla'}`
  return `${cluster.fromSet}.–${cluster.toSet}. set küme: aralarında ${cluster.restSeconds} sn dinlen${step}`
}

/** The cluster set `index` (0-based) belongs to, if any. */
export function clusterOfSet(exercise: Pick<PlanExercise, 'clusters'>, index: number): SetCluster | undefined {
  return (exercise.clusters ?? []).find((cluster) => index + 1 >= cluster.fromSet && index + 1 <= cluster.toSet)
}

/**
 * Superset labels for a day's exercises in order: linked ones get A1, A2 (then B1, B2…), the rest nothing. An exercise
 * marked to go with the next one at the end of the day has nobody to go with and gets no label.
 */
export function supersetLabels(exercises: readonly Pick<PlanExercise, 'id' | 'supersetWithNext'>[]): Map<string, string> {
  const labels = new Map<string, string>()
  let group = 0
  let index = 0
  while (index < exercises.length) {
    let end = index
    while (end < exercises.length - 1 && exercises[end].supersetWithNext) end += 1
    if (end > index) {
      const letter = String.fromCharCode(65 + (group % 26))
      for (let at = index; at <= end; at += 1) labels.set(exercises[at].id, `${letter}${at - index + 1}`)
      group += 1
    }
    index = end + 1
  }
  return labels
}

/**
 * The reps of a cluster's later sets worked out from its first: 10 with a step of -2 makes 10, 8, 6. Only when the
 * first is a plain number; otherwise the sets are left as they are.
 */
export function applyRepStep(sets: readonly string[], cluster: Pick<SetCluster, 'fromSet' | 'toSet' | 'repStep'>): string[] {
  const first = sets[cluster.fromSet - 1]?.trim() ?? ''
  if (cluster.repStep == null || !/^\d+$/.test(first)) return [...sets]
  const base = Number(first)
  return sets.map((rep, index) => {
    const position = index + 1
    if (position <= cluster.fromSet || position > cluster.toSet) return rep
    return String(Math.max(1, base + cluster.repStep! * (position - cluster.fromSet)))
  })
}

/** "ısınma", "tükeniş"…; empty for a working set (or an unknown value from a newer server). */
export function setTypeShort(type: string | undefined): string {
  return SET_TYPES.find((entry) => entry.value === type)?.short ?? ''
}

/** What the member is told to do in a set of this kind; a working set's when the kind is unknown. */
export function setTypeDescription(type: string | undefined): string {
  return (SET_TYPES.find((entry) => entry.value === type) ?? SET_TYPES[0]).description
}

/** "4 × 8-10 · 80 kg · 90 sn" — how a line of a programme is read. */
export function prescriptionOf(exercise: PlanExercise): string {
  const perSet = exercise.setReps ?? []
  const kinds = exercise.setTypes ?? []
  let sets: string
  if (perSet.length > 0 && kinds.some((kind) => kind && kind !== 'NORMAL')) {
    // "15 (ısınma) / 8 / 8 / 6 (tükeniş)"
    sets = perSet.map((rep, index) => (setTypeShort(kinds[index]) ? `${rep} (${setTypeShort(kinds[index])})` : rep)).join(' / ')
  } else if (perSet.length > 0) {
    sets = perSet.every((rep) => rep === perSet[0]) ? `${perSet.length} × ${perSet[0]}` : perSet.join(' / ')
  } else {
    sets = `${exercise.setCount} × ${exercise.reps}`
  }
  const parts = [sets]
  if (exercise.targetWeightKg != null) parts.push(`${String(exercise.targetWeightKg).replace('.', ',')} kg`)
  if (exercise.restSeconds != null) parts.push(`${exercise.restSeconds} sn`)
  return parts.join(' · ')
}

/** "Drop: 4.set 2×8-10 %20 · Küme: 1–2 (15 sn, -2)" — one line for the coach's list; empty without either. */
export function setSystemsSummary(exercise: Pick<PlanExercise, 'drops' | 'clusters' | 'setWeightPercents'>): string {
  const parts: string[] = []
  const weights = exercise.setWeightPercents ?? []
  if (weights.some((percent) => percent != null)) {
    parts.push(`Ağırlık: ${weights.map((percent) => (percent != null ? `%${percent}` : '–')).join(' / ')}`)
  }
  ;(exercise.drops ?? []).forEach((drop, index) => {
    if (drop) parts.push(`Drop: ${index + 1}.set ${drop.count}×${drop.reps} %${drop.percent}`)
  })
  for (const cluster of exercise.clusters ?? []) {
    const step = cluster.repStep ? `, ${cluster.repStep > 0 ? '+' : ''}${cluster.repStep}` : ''
    parts.push(`Küme: ${cluster.fromSet}–${cluster.toSet} (${cluster.restSeconds} sn${step})`)
  }
  return parts.join(' · ')
}

/** Highest weight percentage a set may have; the server checks the same. */
export const MAX_WEIGHT_PERCENT = 200

/**
 * What the weight box starts with when the coach picks a kind for a set with an empty box, from the kinds' own
 * descriptions: a working set at 100 %, warm-up 20 % lighter, feeling the muscle at half, backoff 30 % lighter.
 * Failure sets (heavier than working) and drop sets are left for the coach to write.
 */
export const DEFAULT_WEIGHT_PERCENT: Partial<Record<SetType, number>> = {
  NORMAL: 100,
  ISINMA: 80,
  HISSETME: 50,
  BACKOFF: 70,
}

/** "%70" — or "%70 (≈56 kg)" when the coach also wrote a target weight. */
export function weightPercentText(percent: number, targetWeightKg?: number | null): string {
  if (targetWeightKg == null || targetWeightKg <= 0) return `%${percent}`
  const kg = Math.round(((targetWeightKg * percent) / 100) * 2) / 2
  return `%${percent} (≈${String(kg).replace('.', ',')} kg)`
}
