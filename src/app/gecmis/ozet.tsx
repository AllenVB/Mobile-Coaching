import { MonthSummaryCard, RecentRecordsCard, WeekTracker } from '@/components/home'
import { HealthConsent } from '@/components/HealthConsent'
import { Body, Screen } from '@/components/ui'
import { router } from 'expo-router'
import { useMemberSession } from '@/lib/auth'
import { useTodayWorkout } from '@/lib/queries'

/** "Özetim" (Ana Menü → the week's circles, Profil): the weeks, the last thirty days and the last records in one place. */
export default function Summary() {
  const session = useMemberSession()
  const today = useTodayWorkout()
  if (!session) return null
  if (!session.member.healthDataConsentAt) {
    return (
      <Screen underHeader>
        <Body muted>Özetin sağlık verilerinden çıkar; önce açık rızan gerekiyor.</Body>
        <HealthConsent />
      </Screen>
    )
  }
  const openToday = () => {
    if (today.day) router.push({ pathname: '/kayit/[dayId]', params: { dayId: today.day.id, tarih: today.today } })
    else router.push('/uye/planlar')
  }
  return (
    <Screen underHeader>
      <WeekTracker />
      <MonthSummaryCard onLog={openToday} />
      <RecentRecordsCard />
    </Screen>
  )
}
