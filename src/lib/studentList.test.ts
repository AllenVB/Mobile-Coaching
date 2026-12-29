import { describe, expect, it } from 'vitest'

import { arrangeStudents, studentEntries, studentFacts, studentFilters, type StudentFilter, type StudentOrder } from '@/lib/studentList'
import type { Member } from '@/types/member'
import type { MemberOverview } from '@/types/overview'

const TODAY = '2026-12-29'

function member(id: string, fullName: string, extra: Partial<Member> = {}): Member {
  return { id, fullName, email: `${id}@example.com`, memberNumber: 10000, status: 'ACTIVE', createdAt: '2026-10-01T09:00:00Z', verifiedAt: '2026-10-01T10:00:00Z', ...extra } as Member
}
function overview(memberId: string, extra: Partial<MemberOverview> = {}): MemberOverview {
  return { memberId, lastWorkoutOn: '2026-12-28', membershipEndsOn: '2027-03-01', hasTrainingPlan: true, hasNutritionPlan: true, ...extra }
}

const members = [
  member('yeni', 'Şule Yeni', { verifiedAt: '2026-12-27T10:00:00Z', createdAt: '2026-12-27T09:00:00Z' }),
  member('sessiz', 'Çağrı Sessiz'),
  member('biten', 'Ayşe Biten'),
  member('plansiz', 'Zeki Plansız'),
  member('bekleyen', 'Ali Bekleyen', { status: 'PENDING_VERIFICATION', verifiedAt: null }),
]
const figures = [
  overview('yeni', { lastWorkoutOn: null, membershipEndsOn: null }),
  overview('sessiz', { lastWorkoutOn: '2026-12-22' }),
  overview('biten', { membershipEndsOn: '2027-01-12' }),
  overview('plansiz', { hasTrainingPlan: false, lastWorkoutOn: null }),
  overview('bekleyen', { hasTrainingPlan: false, lastWorkoutOn: null, membershipEndsOn: null }),
]
const entries = studentEntries(members, figures, ['biten', 'sessiz'])
const ids = (filter: StudentFilter, order: StudentOrder = 'yeni', query = '') =>
  arrangeStudents(entries, { filter, order, query, today: TODAY }).map((entry) => entry.member.id)

describe('studentList', () => {
  it('shows only the students a filter is about', () => {
    expect(ids('dikkat')).toEqual(['sessiz', 'biten'])
    // Two days after joining is no silence yet, and without a plan nobody is chased.
    expect(ids('sessiz')).toEqual(['sessiz'])
    expect(ids('uyelik')).toEqual(['biten'])
    expect(ids('plansiz')).toEqual(['plansiz'])
    expect(ids('onay')).toEqual(['bekleyen'])
  })

  it('counts each filter and hides an empty one unless it is in use', () => {
    const all = studentFilters(entries, 'hepsi', TODAY)
    expect(all.map((filter) => filter.label)).toEqual(['Hepsi (5)', 'Dikkat (2)', '7+ gün antrenmansız (1)', 'Üyeliği biten (1)', 'Antrenman planı yok (1)', 'Onay bekliyor (1)'])
    const calm = studentEntries([members[2]], [overview('biten')], [])
    expect(studentFilters(calm, 'dikkat', TODAY).map((filter) => filter.value)).toEqual(['hepsi', 'dikkat'])
  })

  it('orders by name in Turkish, by the oldest workout and by the first membership to end', () => {
    expect(ids('hepsi')).toEqual(['yeni', 'sessiz', 'biten', 'plansiz', 'bekleyen'])
    expect(ids('hepsi', 'isim')).toEqual(['bekleyen', 'biten', 'sessiz', 'yeni', 'plansiz'])
    // Those who never trained come first, then the longest away.
    expect(ids('hepsi', 'antrenman')).toEqual(['bekleyen', 'yeni', 'plansiz', 'sessiz', 'biten'])
    // Those without a membership come last.
    expect(ids('hepsi', 'uyelik')).toEqual(['biten', 'sessiz', 'plansiz', 'bekleyen', 'yeni'])
  })

  it('searches inside the filter', () => {
    expect(ids('hepsi', 'yeni', 'cagri')).toEqual(['sessiz'])
    expect(ids('uyelik', 'yeni', 'cagri')).toEqual([])
  })

  it('says when they last trained and when the membership ends', () => {
    const facts = (extra: Partial<MemberOverview>) => studentFacts(studentEntries([members[1]], [overview('sessiz', extra)], [])[0], TODAY)
    expect(facts({ lastWorkoutOn: TODAY })).toEqual([{ text: 'Bugün antrenman yaptı', tone: 'plain' }, { text: 'Üyelik 62 gün', tone: 'plain' }])
    expect(facts({ lastWorkoutOn: '2026-12-22', membershipEndsOn: '2026-12-27' })).toEqual([
      { text: 'Son antrenman 7 gün önce', tone: 'warn' },
      { text: 'Üyelik 2 gün önce bitti', tone: 'bad' },
    ])
    expect(facts({ lastWorkoutOn: null, hasTrainingPlan: false, membershipEndsOn: TODAY })).toEqual([
      { text: 'Antrenman planı yok', tone: 'warn' },
      { text: 'Üyelik bugün bitiyor', tone: 'warn' },
    ])
  })

  it('stays a plain list with a server that has no overview', () => {
    const plain = studentEntries(members, null, [])
    expect(arrangeStudents(plain, { filter: 'hepsi', order: 'yeni', query: '', today: TODAY })).toHaveLength(5)
    expect(studentFacts(plain[0], TODAY)).toEqual([])
    expect(studentFilters(plain, 'hepsi', TODAY).map((filter) => filter.value)).toEqual(['hepsi', 'onay'])
  })
})
