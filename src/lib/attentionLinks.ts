/**
 * Where a "Dikkat" reason is dealt with in the app, as on the website's panel (s2000Coaching →
 * frontend/src/lib/attentionLinks.ts): a message in its thread, a check-in in the student's weekly tab, and so on.
 * Anything else opens the student's file.
 */
export type StudentTab = 'ozet' | 'planlar' | 'bilgiler' | TrackingPart

/** The file's four sections; everything the student sends in (workouts, check-ins, measurements, photos, form videos) is under Takip. */
export type StudentSection = 'ozet' | 'planlar' | 'takip' | 'bilgiler'
export type TrackingPart = 'antrenman' | 'kas' | 'beslenme' | 'haftalik' | 'olcum' | 'veriler' | 'foto' | 'form' | 'analiz' | 'degisim'

const TRACKING_PARTS: readonly string[] = ['antrenman', 'kas', 'beslenme', 'haftalik', 'olcum', 'veriler', 'foto', 'form', 'analiz', 'degisim'] satisfies TrackingPart[]

/** Takip under five headings; each opens on its first part. */
export const TRACKING_GROUPS: { value: string; label: string; parts: { value: TrackingPart; label: string }[] }[] = [
  {
    value: 'antrenman',
    label: 'Antrenman',
    parts: [
      { value: 'antrenman', label: 'Kayıtlar' },
      { value: 'kas', label: 'Kas haritası' },
      { value: 'form', label: 'Form videoları' },
    ],
  },
  { value: 'beslenme', label: 'Beslenme', parts: [{ value: 'beslenme', label: 'Beslenme' }] },
  {
    value: 'olcum',
    label: 'Ölçüm',
    parts: [
      { value: 'olcum', label: 'Kilo ve ölçü' },
      { value: 'foto', label: 'Fotoğraflar' },
      { value: 'degisim', label: 'Değişimler' },
    ],
  },
  { value: 'haftalik', label: 'Haftalık', parts: [{ value: 'haftalik', label: 'Haftalık' }] },
  {
    value: 'analiz',
    label: 'Analiz',
    parts: [
      { value: 'analiz', label: 'Analiz' },
      { value: 'veriler', label: 'Tüm veriler' },
    ],
  },
]

export function groupOf(part: TrackingPart) {
  return TRACKING_GROUPS.find((group) => group.parts.some((entry) => entry.value === part)) ?? TRACKING_GROUPS[0]
}

/** Where a `?sekme=` link opens the file: a tracking part ("haftalik") opens Takip on that part. */
export function studentSectionOf(sekme?: string): { section: StudentSection; part: TrackingPart } {
  if (sekme && TRACKING_PARTS.includes(sekme)) return { section: 'takip', part: sekme as TrackingPart }
  if (sekme === 'planlar' || sekme === 'bilgiler' || sekme === 'takip') return { section: sekme, part: 'antrenman' }
  return { section: 'ozet', part: 'antrenman' }
}

export function studentRoute(memberId: string, tab: StudentTab = 'ozet'): string {
  return tab === 'ozet' ? `/ogrenci/${memberId}` : `/ogrenci/${memberId}?sekme=${tab}`
}

export function attentionRoute(code: string, memberId: string): string {
  switch (code) {
    case 'MESSAGE':
      return `/sohbet/${memberId}`
    case 'CHECK_IN':
      return studentRoute(memberId, 'haftalik')
    case 'FORM_CHECK':
      return studentRoute(memberId, 'form')
    case 'NO_WORKOUT':
      return studentRoute(memberId, 'antrenman')
    case 'NO_MEASUREMENT':
      return studentRoute(memberId, 'olcum')
    case 'NO_INTAKE':
      return studentRoute(memberId, 'beslenme')
    case 'MEMBERSHIP_ENDED':
    case 'MEMBERSHIP_ENDING':
      return studentRoute(memberId, 'bilgiler')
    default:
      return studentRoute(memberId)
  }
}

/** The colour of a reason by how urgent it is (1 worth a glance … 5 act today). */
export function severityTone(severity: number): 'error' | 'warning' | 'muted' {
  if (severity >= 4) return 'error'
  if (severity >= 2) return 'warning'
  return 'muted'
}
