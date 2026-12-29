import { router, type Href } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { MonthSummaryCard, RecentRecordsCard, RenewalNotice, TodayCard, UpcomingAppointmentStrip } from '@/components/home'
import { FirstStepsCard } from '@/components/FirstStepsCard'
import { Icon, type IconName } from '@/components/icons'
import { Text } from '@/components/Text'
import { NotificationBell } from '@/components/NotificationBell'
import { RestTimer } from '@/components/RestTimer'
import { StreakCard } from '@/components/StreakCard'
import { MuscleEmblem } from '@/components/muscle/MuscleEmblem'
import { Eyebrow, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { emblemCaption, weekTints } from '@/lib/muscleVolume'
import { useMuscleLoad, useTodayWorkout, useUnread } from '@/lib/queries'
import { showOnWidget } from '@/lib/phone'
import { useRefreshAll } from '@/lib/refresh'
import { firstName } from '@/lib/session'
import { weekStreak } from '@/lib/streak'
import { colors, radius, space } from '@/lib/theme'
import { widgetLines, workoutsThisWeek } from '@/lib/widgetData'


/**
 * "Ana Menü": where the app opens (website: MemberHomePage). A greeting, the period's end when it is near, a call with
 * the coach within two days, the muscle figure as the app's emblem (coloured by the last week, a tap opens the muscle
 * map), today's workout and calories with the week's circles, one tile per section, and the last days' records. The
 * cards that read health data wait for the consent.
 */
export default function Home() {
  const session = useMemberSession()
  const today = useTodayWorkout()
  const load = useMuscleLoad(7)
  const unread = useUnread().data?.unread ?? 0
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

  const todayHint = !today.day ? 'Plan hazırlanıyor' : today.loggedToday ? 'Bugünkü kaydın hazır ✓' : `Sıradaki: ${today.day.name}`

  const tiles: { title: string; hint: string; icon: IconName; href?: Href; onPress?: () => void; badge?: number }[] = [
    { title: 'Antrenmanı kaydet', hint: todayHint, icon: 'plusCircle', onPress: openToday },
    { title: 'Planlarım', hint: 'Antrenman ve beslenme', icon: 'dumbbell', href: '/uye/planlar' },
    { title: 'Programlarım', hint: 'Kendi yazdığın programlar', icon: 'clipboard', href: '/programlarim' },
    { title: 'Ölçümlerim', hint: 'Kilo ve vücut ölçüleri', icon: 'pulse', href: '/uye/takip' },
    { title: 'Fotoğraflarım', hint: 'İlerleme fotoğrafları', icon: 'camera', href: '/uye/takip?sekme=fotograf' },
    { title: 'Mesajlar', hint: 'Koçuna yaz', icon: 'chat', href: '/uye/mesajlar', badge: unread },
    { title: 'Hesapla', hint: '1RM, protein, kalori', icon: 'calculator', href: '/hesapla' },
    { title: 'Profil', hint: 'Bilgilerin ve ayarlar', icon: 'user', href: '/uye/profil' },
  ]

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={refreshing} onRefresh={refresh} />}
      >
        <RestTimer />

        <View style={styles.header}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
            <Eyebrow>Ana Menü</Eyebrow>
            <Title>Merhaba {session ? firstName(session.member.fullName) : ''}</Title>
          </View>
          <NotificationBell />
        </View>

        <RenewalNotice />
        <UpcomingAppointmentStrip />
        <FirstStepsCard onLog={openToday} />

        <MuscleEmblem tints={tints} caption={emblemCaption(load.data)} onPress={() => router.push('/kas-haritasi')} />

        {consented ? (
          <TodayCard nextDayName={today.loggedToday ? null : (today.day?.name ?? null)} loggedDayName={today.loggedToday ? (today.day?.name ?? null) : null} onLog={openToday} />
        ) : null}
        {today.logs.length > 0 ? <StreakCard streak={weekStreak(today.logs, today.today, plannedDays)} /> : null}

        <View style={styles.grid}>
          {tiles.map((tile) => (
            <Pressable
              key={tile.title}
              accessibilityRole="button"
              accessibilityLabel={tile.badge ? `${tile.title}, ${tile.badge} okunmamış` : tile.title}
              onPress={() => (tile.onPress ? tile.onPress() : router.push(tile.href!))}
              style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
            >
              <View style={styles.tileIcon}>
                <Icon name={tile.icon} size={22} color={colors.primary} />
              </View>
              <View style={{ gap: 2 }}>
                <Text style={styles.tileTitle}>{tile.title}</Text>
                <Text style={styles.tileHint} numberOfLines={1}>{tile.hint}</Text>
              </View>
              {tile.badge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{tile.badge > 9 ? '9+' : tile.badge}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>

        {consented ? <RecentRecordsCard /> : null}
        {consented ? <MonthSummaryCard onLog={openToday} /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { width: '47%', flexGrow: 1, minHeight: 104, justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.md, gap: space.sm },
  tileIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(255, 107, 44, 0.12)', alignItems: 'center', justifyContent: 'center' },
  tileTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  tileHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 16 },
  badge: { position: 'absolute', top: space.md, right: space.md, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primaryDeep, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.canvas, fontSize: 12, fontWeight: '900' },
})
