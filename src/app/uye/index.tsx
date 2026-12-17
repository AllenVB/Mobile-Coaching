import { Ionicons } from '@expo/vector-icons'
import { router, type Href } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { MonthSummary, RecentRecords, RenewalNotice, TodayCards } from '@/components/home/HomeCards'
import { NotificationBell } from '@/components/NotificationBell'
import { RestTimer } from '@/components/RestTimer'
import { MuscleEmblem } from '@/components/muscle/MuscleEmblem'
import { Eyebrow, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { emblemCaption, weekTints } from '@/lib/muscleVolume'
import { useMuscleLoad, useTodayWorkout, useUnread } from '@/lib/queries'
import { showOnWidget } from '@/lib/phone'
import { firstName } from '@/lib/session'
import { colors, radius, space } from '@/lib/theme'
import { widgetLines, workoutsThisWeek } from '@/lib/widgetData'

type IconName = keyof typeof Ionicons.glyphMap

/**
 * "Ana Menü": where the app opens. Only a signpost: a greeting, the muscle figure as the app's emblem (coloured by the
 * last week, a tap opens the muscle map), and one tile per section. Details live on the screens they lead to.
 */
export default function Home() {
  const session = useMemberSession()
  const today = useTodayWorkout()
  const load = useMuscleLoad(7)
  const unread = useUnread().data?.unread ?? 0
  const consented = Boolean(session?.member.healthDataConsentAt)
  const tints = useMemo(() => weekTints(load.data), [load.data])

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
    { title: 'Antrenmanı kaydet', hint: todayHint, icon: 'add-circle-outline', onPress: openToday },
    { title: 'Planlarım', hint: 'Antrenman ve beslenme', icon: 'barbell-outline', href: '/uye/planlar' },
    { title: 'Ölçümlerim', hint: 'Kilo ve vücut ölçüleri', icon: 'pulse-outline', href: '/uye/takip' },
    { title: 'Fotoğraflarım', hint: 'İlerleme fotoğrafları', icon: 'camera-outline', href: '/uye/takip?sekme=fotograf' },
    { title: 'Mesajlar', hint: 'Koçuna yaz', icon: 'chatbubbles-outline', href: '/uye/mesajlar', badge: unread },
    { title: 'Profil', hint: 'Bilgilerin ve ayarlar', icon: 'person-outline', href: '/uye/profil' },
  ]

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={false} onRefresh={() => void load.refetch()} />}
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

        <MuscleEmblem tints={tints} caption={emblemCaption(load.data)} onPress={() => router.push('/kas-haritasi')} />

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
                <Ionicons name={tile.icon} size={22} color={colors.primary} />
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

        {consented ? (
          <>
            <TodayCards />
            <RecentRecords today={today.today} />
            <MonthSummary today={today.today} />
          </>
        ) : null}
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
