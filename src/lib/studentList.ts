import { daysBetween } from '@/lib/liftProgress'
import { fold } from '@/lib/text'
import type { Member } from '@/types/member'
import type { MemberOverview } from '@/types/overview'

/**
 * The coach's student list: who to show and in what order. The figures come from the server's overview; one that does
 * not have it yet leaves the list as it was (search, newest first).
 */

/** The same limits as the server's "Dikkat" list (AttentionScorer). */
export const QUIET_DAYS = 7
export const ENDING_DAYS = 14

export type StudentFilter = 'hepsi' | 'dikkat' | 'sessiz' | 'uyelik' | 'plansiz' | 'onay'
export type StudentOrder = 'yeni' | 'isim' | 'antrenman' | 'uyelik'

export const STUDENT_ORDERS: { value: StudentOrder; label: string }[] = [
  { value: 'yeni', label: 'En yeni' },
  { value: 'isim', label: 'İsim' },
  { value: 'antrenman', label: 'Antrenmanı en eski' },
  { value: 'uyelik', label: 'Üyeliği önce biten' },
]

export interface StudentEntry {
  member: Member
  /** Undefined until it is loaded, and from a server without it. */
  overview?: MemberOverview
  needsAttention: boolean
}

export function studentEntries(members: readonly Member[], overview: readonly MemberOverview[] | null | undefined, attentionIds: readonly string[]): StudentEntry[] {
  const byId = new Map((overview ?? []).map((row) => [row.memberId, row]))
  const attention = new Set(attentionIds)
  return members.map((member) => ({ member, overview: byId.get(member.id), needsAttention: attention.has(member.id) }))
}

/** Days since the last workout, or since joining for someone who has not trained yet. */
export function quietDays({ member, overview }: StudentEntry, today: string): number | null {
  if (!overview) return null
  return Math.max(0, daysBetween(overview.lastWorkoutOn ?? (member.verifiedAt ?? member.createdAt).slice(0, 10), today))
}

function matches(entry: StudentEntry, filter: StudentFilter, today: string): boolean {
  const { member, overview } = entry
  const active = member.status === 'ACTIVE'
  switch (filter) {
    case 'hepsi':
      return true
    case 'dikkat':
      return entry.needsAttention
    case 'sessiz':
      // Nobody is chased for a workout they were never given.
      return active && overview?.hasTrainingPlan === true && (quietDays(entry, today) ?? 0) >= QUIET_DAYS
    case 'uyelik':
      return overview?.membershipEndsOn != null && daysBetween(today, overview.membershipEndsOn) <= ENDING_DAYS
    case 'plansiz':
      return active && overview?.hasTrainingPlan === false
    case 'onay':
      return !active
  }
}

const FILTER_LABELS: Record<StudentFilter, string> = {
  hepsi: 'Hepsi',
  dikkat: 'Dikkat',
  sessiz: `${QUIET_DAYS}+ gün antrenmansız`,
  uyelik: 'Üyeliği biten',
  plansiz: 'Antrenman planı yok',
  onay: 'Onay bekliyor',
}

/** The filters with how many each would show; an empty one is left out, unless it is the one in use. */
export function studentFilters(entries: readonly StudentEntry[], inUse: StudentFilter, today: string): { value: StudentFilter; label: string }[] {
  return (Object.keys(FILTER_LABELS) as StudentFilter[]).flatMap((value) => {
    const count = entries.filter((entry) => matches(entry, value, today)).length
    return count > 0 || value === inUse || value === 'hepsi' ? [{ value, label: `${FILTER_LABELS[value]} (${count})` }] : []
  })
}

/** Dates ascending with the missing ones where they belong: `first` puts them on top. */
function byDate(a: string | null | undefined, b: string | null | undefined, missing: 'first' | 'last'): number {
  if (a && b) return a.localeCompare(b)
  if (!a && !b) return 0
  return (a ? 1 : -1) * (missing === 'first' ? 1 : -1)
}

export function arrangeStudents(entries: readonly StudentEntry[], options: { query: string; filter: StudentFilter; order: StudentOrder; today: string }): StudentEntry[] {
  const needle = fold(options.query.trim())
  const shown = entries.filter(
    (entry) =>
      matches(entry, options.filter, options.today) &&
      (!needle || fold(`${entry.member.fullName} ${entry.member.email} ${entry.member.memberNumber}`).includes(needle)),
  )
  const name = (a: StudentEntry, b: StudentEntry) => a.member.fullName.localeCompare(b.member.fullName, 'tr-TR')
  switch (options.order) {
    case 'yeni':
      return shown
    case 'isim':
      return shown.sort(name)
    case 'antrenman':
      return shown.sort((a, b) => byDate(a.overview?.lastWorkoutOn, b.overview?.lastWorkoutOn, 'first') || name(a, b))
    case 'uyelik':
      return shown.sort((a, b) => byDate(a.overview?.membershipEndsOn, b.overview?.membershipEndsOn, 'last') || name(a, b))
  }
}

export interface StudentFact {
  text: string
  tone: 'plain' | 'warn' | 'bad'
}

/** Under the name: the last workout and the membership's end. */
export function studentFacts(entry: StudentEntry, today: string): StudentFact[] {
  const { member, overview } = entry
  if (!overview || member.status !== 'ACTIVE') return []
  const facts: StudentFact[] = []
  const quiet = quietDays(entry, today) ?? 0
  if (!overview.hasTrainingPlan) facts.push({ text: 'Antrenman planı yok', tone: 'warn' })
  if (overview.lastWorkoutOn) {
    const text = quiet === 0 ? 'Bugün antrenman yaptı' : quiet === 1 ? 'Dün antrenman yaptı' : `Son antrenman ${quiet} gün önce`
    facts.push({ text, tone: overview.hasTrainingPlan && quiet >= QUIET_DAYS * 2 ? 'bad' : overview.hasTrainingPlan && quiet >= QUIET_DAYS ? 'warn' : 'plain' })
  } else if (overview.hasTrainingPlan) {
    facts.push({ text: 'Henüz antrenman yok', tone: quiet >= QUIET_DAYS ? 'warn' : 'plain' })
  }
  if (overview.membershipEndsOn) {
    const left = daysBetween(today, overview.membershipEndsOn)
    const text = left < 0 ? `Üyelik ${-left} gün önce bitti` : left === 0 ? 'Üyelik bugün bitiyor' : `Üyelik ${left} gün`
    facts.push({ text, tone: left < 0 ? 'bad' : left <= ENDING_DAYS ? 'warn' : 'plain' })
  }
  return facts
}
