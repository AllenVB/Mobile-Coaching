/**
 * Where a "Dikkat" reason is dealt with in the app, as on the website's panel (s2000Coaching →
 * frontend/src/lib/attentionLinks.ts): a message in its thread, a check-in in the student's weekly tab, and so on.
 * Anything else opens the student's file.
 */
export type StudentTab = 'ozet' | 'planlar' | 'antrenman' | 'haftalik' | 'olcum' | 'foto' | 'form' | 'bilgiler'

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
