import type { TrackingPart } from '@/lib/attentionLinks'
import { bestSet } from '@/lib/oneRepMax'
import { decimalText } from '@/lib/tracking'
import { bodySeries } from '@/lib/trend'
import { kgText, shiftDay } from '@/lib/workout'
import type { CheckIn } from '@/types/checkIn'
import type { FormCheck } from '@/types/formCheck'
import type { Measurement } from '@/types/measurement'
import type { ProgressPhoto } from '@/types/member'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { WorkoutLog } from '@/types/training'

export interface WeekChange {
  label: string
  value: string
  /** The part of the file with the details. */
  part: TrackingPart
  /** Waits for the coach. */
  waiting?: boolean
}

/** Named one by one up to this many; the rest as a number. */
const RECORDS_NAMED = 2

/** What a student did and sent in the last seven days, for the top of their file; empty when nothing came in. */
export function weekChanges(
  data: {
    workouts: readonly WorkoutLog[]
    checkIns: readonly CheckIn[]
    measurements: readonly Measurement[]
    records: readonly MonthlyRecord[]
    photos: readonly ProgressPhoto[]
    formChecks: readonly FormCheck[]
  },
  today: string,
): WeekChange[] {
  const from = shiftDay(today, -6)
  const inWeek = (day: string) => day >= from && day <= today
  const changes: WeekChange[] = []

  const done = data.workouts.filter((log) => inWeek(log.performedOn))
  const before = data.workouts.filter((log) => log.performedOn >= shiftDay(from, -7) && log.performedOn < from)
  if (done.length > 0 || before.length > 0) changes.push({ label: 'Antrenman', value: `${done.length} (önceki hafta ${before.length})`, part: 'antrenman' })

  const records = newRecords(data.workouts, from, today)
  if (records.length > 0) changes.push({ label: records.length === 1 ? 'Yeni rekor' : `${records.length} yeni rekor`, value: records.length > RECORDS_NAMED ? `${records.slice(0, RECORDS_NAMED).join(', ')} ve ${records.length - RECORDS_NAMED} hareket daha` : records.join(', '), part: 'antrenman' })

  // Each figure entered this week against the one before it.
  const entered = (rows: { day: string }[]) => rows.some((row) => inWeek(row.day))
  if (entered([...data.measurements.map((row) => ({ day: row.measuredOn })), ...data.records.map((row) => ({ day: row.recordedOn }))])) {
    const old = bodySeries(data.measurements.filter((row) => row.measuredOn < from), data.records.filter((row) => row.recordedOn < from))
    const recent = bodySeries(data.measurements.filter((row) => inWeek(row.measuredOn)), data.records.filter((row) => inWeek(row.recordedOn)))
    for (const series of recent.filter((entry) => entry.key === 'weightKg' || entry.key === 'waistCm')) {
      const now = series.points[series.points.length - 1].value
      const was = old.find((entry) => entry.key === series.key)?.points.at(-1)?.value
      const change = was === undefined ? null : Math.round((now - was) * 10) / 10
      const sign = change === null || change === 0 ? '' : ` (${change > 0 ? '+' : '−'}${decimalText(Math.abs(change))})`
      changes.push({ label: series.label, value: was === undefined ? `${decimalText(now)} ${series.unit}` : `${decimalText(was)} → ${decimalText(now)} ${series.unit}${sign}`, part: 'olcum' })
    }
  }

  const photos = data.photos.filter((photo) => inWeek(photo.takenOn)).length
  if (photos > 0) changes.push({ label: 'Fotoğraf', value: `${photos} yeni`, part: 'foto' })

  // A check-in is for a week, so the one of the running or the last full week counts.
  const checkIn = [...data.checkIns].sort((a, b) => b.weekStart.localeCompare(a.weekStart)).find((entry) => shiftDay(entry.weekStart, 6) >= from && entry.weekStart <= today)
  if (checkIn) {
    const waiting = checkIn.note !== null && checkIn.coachReply === null
    changes.push({ label: 'Haftalık takip', value: waiting ? 'Notu yanıt bekliyor' : checkIn.note ? 'Notunu yanıtladın' : 'Girildi', part: 'haftalik', ...(waiting ? { waiting } : {}) })
  }

  const videos = data.formChecks.filter((check) => inWeek(check.createdAt.slice(0, 10)) || check.coachReply === null)
  if (videos.length > 0) {
    const waiting = videos.filter((check) => check.coachReply === null).length
    changes.push({ label: 'Form videosu', value: waiting > 0 ? `${waiting} yanıt bekliyor` : `${videos.length} yeni`, part: 'form', ...(waiting > 0 ? { waiting: true } : {}) })
  }
  return changes
}

/** Exercises whose best estimated 1RM of the week beats everything before it: "Bench Press 100 kg × 5". */
function newRecords(logs: readonly WorkoutLog[], from: string, today: string): string[] {
  const byName = new Map<string, { name: string; old: WorkoutLog['sets']; recent: WorkoutLog['sets'] }>()
  for (const log of logs) {
    if (log.performedOn > today) continue
    for (const set of log.sets) {
      const key = set.exerciseName.trim().toLocaleLowerCase('tr-TR')
      const entry = byName.get(key) ?? { name: set.exerciseName.trim(), old: [], recent: [] }
      ;(log.performedOn < from ? entry.old : entry.recent).push(set)
      byName.set(key, entry)
    }
  }
  return [...byName.values()].flatMap(({ name, old, recent }) => {
    const now = bestSet(recent)
    const was = bestSet(old)
    return now && was && now.estimateKg > was.estimateKg ? [`${name} ${kgText(now.weightKg)} kg × ${now.reps}`] : []
  })
}
