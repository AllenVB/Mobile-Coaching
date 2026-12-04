import { Ionicons } from '@expo/vector-icons'
import { router, type Href } from 'expo-router'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { NotificationBell } from '@/components/NotificationBell'
import { Eyebrow, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { useNutritionPlan, useTodayWorkout, useUnread } from '@/lib/queries'
import { firstName } from '@/lib/session'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { dateLabel, workoutSummary } from '@/lib/workout'
import { targetsOf } from '@/types/nutrition'

type IconName = keyof typeof Ionicons.glyphMap

/**
 * "Ana Menü": where the app opens, as on the website. A greeting, today's workout with one button to log it, every
 * section as a big tile, and the last workouts. Nothing else, to keep it plain.
 */
export default function Home() {
  const session = useMemberSession()
  const today = useTodayWorkout()
  const nutrition = useNutritionPlan()
  const unread = useUnread().data?.unread ?? 0
  const kcal = nutrition.data ? targetsOf(nutrition.data, 'TRAINING').calories : null
  const recent = [...today.logs].sort((a, b) => b.performedOn.localeCompare(a.performedOn)).slice(0, 3)

  const openToday = () => {
    if (today.day) router.push({ pathname: '/kayit/[dayId]', params: { dayId: today.day.id, tarih: today.today } })
    else router.push('/uye/planlar')
  }

  const tiles: { title: string; hint: string; icon: IconName; href?: Href; onPress?: () => void; badge?: number }[] = [
    { title: 'Planlarım', hint: 'Antrenman, beslenme, kardiyo', icon: 'barbell-outline', href: '/uye/planlar' },
    { title: 'Bugünü gir', hint: 'Antrenman kilo ve tekrarların', icon: 'add-circle-outline', onPress: openToday },
    { title: 'Ölçümlerim', hint: 'Kilo, vücut ölçüleri', icon: 'pulse-outline', href: '/uye/takip' },
    { title: 'Kas haritam', hint: 'Hangi kasın ne kadar çalıştı', icon: 'body-outline', href: '/kas-haritasi' },
    { title: 'Fotoğraflarım', hint: 'İlerleme fotoğrafları', icon: 'camera-outline', href: '/uye/takip?sekme=fotograf' },
    { title: 'Mesajlar', hint: 'Koçuna yaz', icon: 'chatbubbles-outline', href: '/uye/mesajlar', badge: unread },
    { title: 'Profil', hint: 'Bilgilerin ve hesabın', icon: 'person-outline', href: '/uye/profil' },
  ]

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={false} onRefresh={() => void nutrition.refetch()} />}
      >
        <View style={styles.header}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
            <Eyebrow>Ana Menü</Eyebrow>
            <Title>Merhaba {session ? firstName(session.member.fullName) : ''}</Title>
          </View>
          <NotificationBell />
        </View>

        <View style={styles.today}>
          <Text style={styles.todayLabel}>{upper('Bugünün antrenmanı')}</Text>
          {today.loading ? (
            <Text style={styles.todayText}>Yükleniyor…</Text>
          ) : !today.plan || !today.day ? (
            <Text style={styles.todayText}>Koçun antrenman planını hazırlıyor; hazır olunca burada görünür.</Text>
          ) : (
            <>
              <Text style={styles.todayDay}>{today.day.name}</Text>
              <Text style={styles.todayText}>{today.loggedToday ? 'Bugünkü kaydın hazır ✓' : 'Bugün için kayıt yok · sıradaki gün bu'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={today.loggedToday ? 'Bugünkü kaydı aç' : 'Antrenmanı kaydet'} onPress={openToday} style={styles.todayButton}>
                <Ionicons name={today.loggedToday ? 'create-outline' : 'add'} size={20} color={colors.canvas} />
                <Text style={styles.todayButtonText}>{upper(today.loggedToday ? 'Kaydı aç' : 'Antrenmanı kaydet')}</Text>
              </Pressable>
            </>
          )}
          {kcal ? <Text style={styles.todayKcal}>Antrenman günü hedefin: {kcal.toLocaleString('tr-TR')} kcal</Text> : null}
        </View>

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
                <Text style={styles.tileHint}>{tile.hint}</Text>
              </View>
              {tile.badge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{tile.badge > 9 ? '9+' : tile.badge}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>

        <View style={{ gap: space.sm }}>
          <View style={styles.sectionHead}>
            <Text style={styles.section}>{upper('Son kayıtlarım')}</Text>
            {recent.length > 0 ? (
              <Pressable accessibilityRole="link" onPress={() => router.push('/gecmis/antrenman')} hitSlop={8}>
                <Text style={styles.more}>Tümü</Text>
              </Pressable>
            ) : null}
          </View>
          {recent.length === 0 ? (
            <Text style={styles.empty}>Henüz antrenman kaydın yok. Antrenmanını bitirince kilo ve tekrarlarını gir; burada görünür.</Text>
          ) : (
            recent.map((log) => (
              <Pressable
                key={log.id}
                accessibilityRole="button"
                accessibilityLabel={`${log.dayName}, ${dateLabel(log.performedOn, today.today)}`}
                onPress={() => router.push({ pathname: '/kayit/[dayId]', params: { dayId: log.dayId, tarih: log.performedOn } })}
                style={styles.recent}
              >
                <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
                  <Text style={styles.recentDate}>{dateLabel(log.performedOn, today.today)}</Text>
                  <Text style={styles.recentTitle}>{log.dayName}</Text>
                  <Text style={styles.recentSummary}>{workoutSummary(log)}</Text>
                </View>
                {log.coachReaction ? <Text style={{ fontSize: 20 }}>{log.coachReaction}</Text> : null}
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  today: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 3, borderLeftColor: colors.primary, padding: space.lg, gap: space.xs },
  todayLabel: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  todayDay: { color: colors.textPrimary, fontSize: 24, fontWeight: '900' },
  todayText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
  todayKcal: { color: colors.textMuted, fontSize: 13, fontWeight: '700', marginTop: space.xs },
  todayButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: colors.primary, borderRadius: radius.pill, minHeight: 46, marginTop: space.sm },
  todayButtonText: { color: colors.canvas, fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { width: '47%', flexGrow: 1, minHeight: 112, justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.md, gap: space.sm },
  tileIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: 'rgba(224, 137, 95, 0.12)', alignItems: 'center', justifyContent: 'center' },
  tileTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  tileHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 16 },
  badge: { position: 'absolute', top: space.md, right: space.md, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primaryDeep, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.canvas, fontSize: 12, fontWeight: '900' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  more: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  empty: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: space.md },
  recentDate: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  recentTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  recentSummary: { color: colors.textSecondary, fontSize: 13 },
})
