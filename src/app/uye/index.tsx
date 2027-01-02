import { router } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { FirstStepsCard } from '@/components/FirstStepsCard'
import { RenewalNotice, TodayTiles, UpcomingAppointmentStrip, WeekStrip } from '@/components/home'
import { MuscleEmblem } from '@/components/muscle/MuscleEmblem'
import { NotificationBell } from '@/components/NotificationBell'
import { Text } from '@/components/Text'
import { Button, Loading, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { DISPLAY } from '@/lib/fonts'
import { emblemCaption, weekTints } from '@/lib/muscleVolume'
import { showOnWidget } from '@/lib/phone'
import { daySummary } from '@/lib/plan'
import { useMuscleLoad, useTodayWorkout } from '@/lib/queries'
import { useRefreshAll } from '@/lib/refresh'
import { firstName } from '@/lib/session'
import { weekStreak } from '@/lib/streak'
import { colors, radius, space } from '@/lib/theme'
import { widgetLines, workoutsThisWeek } from '@/lib/widgetData'

/**
 * "Ana Menü": where the app opens. One question, one answer: what to do today. Today's workout large with the muscle
 * figure beside it (coloured by the last week, a tap opens the muscle map) and one button; under it the week's circles
 * with the streak (a tap opens Özetim), and today's calories and the weight. Everything else is in the tabs below:
 * programmes and the rest timer in Planlar, photos in Ölçüm, the calculators and Özetim in Profil. What needs attention
 * (the period's end, a call with the coach, a new member's first steps) stands above. What reads health data waits for
 * the consent.
 */
export default function Home() {
  const session = useMemberSession()
  const today = useTodayWorkout()
  const load = useMuscleLoad(7)
  const tints = useMemo(() => weekTints(load.data), [load.data])
  const { refreshing, refresh } = useRefreshAll()
  const consented = Boolean(session?.member.healthDataConsentAt)

  // The home-screen widget shows the same next day; it is refreshed whenever the app works it out again.
  const dayName = today.day?.name ?? null
  const weekWorkouts = workoutsThisWeek(today.logs, today.today)
  const plannedDays = today.plan?.days.length ?? 0
  useEffect(() => {
    if (today.loading) return
    showOnWidget(widgetLines({ dayName, loggedToday: today.loggedToday, weekWorkouts, plannedDays }))
  }, [today.loading, dayName, today.loggedToday, weekWorkouts, plannedDays])

  const openToday = () => {
    if (today.day) router.push({ pathname: '/kayit/[dayId]', params: { dayId: today.day.id, tarih: today.today } })
    else router.push('/uye/planlar')
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={refreshing} onRefresh={refresh} />}
      >
        <View style={styles.header}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
            <Title>Merhaba {session ? firstName(session.member.fullName) : ''}</Title>
          </View>
          <NotificationBell />
        </View>

        <RenewalNotice />
        <UpcomingAppointmentStrip />
        <FirstStepsCard onLog={openToday} />

        <View style={{ gap: space.md }}>
          <View style={styles.hero}>
            <View style={styles.heroText}>
              {today.loading ? (
                <Loading />
              ) : (
                <>
                  <Text style={[styles.heroKicker, today.loggedToday && { color: colors.success }]}>{today.loggedToday ? '✓ Bugün tamam' : 'Bugün'}</Text>
                  <Text accessibilityRole="header" style={styles.heroTitle}>
                    {today.day ? today.day.name : 'Programın hazırlanıyor'}
                  </Text>
                  <Text style={styles.heroHint}>{today.day ? daySummary(today.day) : 'Koçun hazırlayınca burada görünür.'}</Text>
                </>
              )}
            </View>
            <MuscleEmblem tints={tints} caption={emblemCaption(load.data)} onPress={() => router.push('/kas-haritasi')} />
          </View>
          <Button
            label={!today.day ? 'Planlarıma bak' : today.loggedToday ? 'Kaydını aç' : 'Antrenmana başla'}
            variant={today.loggedToday ? 'secondary' : 'primary'}
            onPress={openToday}
          />
        </View>

        {consented && today.logs.length > 0 ? <WeekStrip logs={today.logs} today={today.today} streak={weekStreak(today.logs, today.today, plannedDays)} /> : null}
        {consented ? <TodayTiles /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surfaceElevated, borderRadius: radius.lg, paddingLeft: space.xl, paddingRight: space.sm, paddingVertical: space.lg, minHeight: 268 },
  heroText: { flex: 1, flexBasis: 0, minWidth: 0, gap: space.sm },
  heroKicker: { color: colors.primary, fontSize: 15, fontWeight: '800' },
  heroTitle: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5 },
  heroHint: { color: colors.textSecondary, fontSize: 15, lineHeight: 20 },
})
