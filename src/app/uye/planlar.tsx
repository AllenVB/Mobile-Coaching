import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Icon, type IconName } from '@/components/icons'
import { Text } from '@/components/Text'
import { PdfButton } from '@/components/PdfButton'
import { Body, Card, Empty, ErrorText, Eyebrow, Loading, Pill, Segmented, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { daySummary } from '@/lib/plan'
import { useCardioPlan, useNutritionPlan, useTodayWorkout, useTrainingPlan } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { INTENSITY_LABELS, weeklyMinutes } from '@/types/cardio'
import { DAY_TYPES, splitBlocks, targetsOf, type Meal, type NutritionDayType } from '@/types/nutrition'

type Tab = 'antrenman' | 'beslenme' | 'kardiyo'
const isTab = (value: string | undefined): value is Tab => value === 'antrenman' || value === 'beslenme' || value === 'kardiyo'

/**
 * "Planlarım", as on the website: one tab each for training, nutrition and cardio, always shown (a plan not assigned yet
 * says so). "+" at the top right opens today's entry for that kind; "Geçmiş verilerim" under the plan opens what was
 * entered before. Pull down to refresh. `?sekme=` opens one of
 * them (the "Koçun yeni … planını hazırladı" notification).
 */
export default function MyPlans() {
  const session = useMemberSession()
  const { sekme } = useLocalSearchParams<{ sekme?: string }>()
  // The address holds the open tab: this screen stays mounted, and a notification changes only the address.
  const tab: Tab = isTab(sekme) ? sekme : 'antrenman'
  const setTab = (next: Tab) => router.setParams({ sekme: next })
  const todayWorkout = useTodayWorkout()
  const training = useTrainingPlan()
  const nutrition = useNutritionPlan()
  const cardio = useCardioPlan()
  const refreshing = training.isRefetching || nutrition.isRefetching || cardio.isRefetching

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            tintColor={colors.primary}
            refreshing={refreshing}
            onRefresh={() => {
              void training.refetch()
              void nutrition.refetch()
              void cardio.refetch()
            }}
          />
        }
      >
        <View style={styles.header}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
            <Eyebrow>Planlarım</Eyebrow>
            <Title>Programın</Title>
          </View>
          <PdfButton
            compact
            tab={tab}
            memberName={session?.member.fullName ?? ''}
            training={training.data ?? null}
            nutrition={nutrition.data ?? null}
            cardio={cardio.data ?? null}
          />
          <EntryButton tab={tab} todayDayId={todayWorkout.day?.id ?? null} today={todayWorkout.today} />
        </View>
        <Segmented
          options={[
            { value: 'antrenman', label: 'Antrenman' },
            { value: 'beslenme', label: 'Beslenme' },
            { value: 'kardiyo', label: 'Kardiyo' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'antrenman' ? <TrainingTab query={training} /> : null}
        {tab === 'beslenme' ? <NutritionTab query={nutrition} /> : null}
        {tab === 'kardiyo' ? <CardioTab query={cardio} /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

function TrainingTab({ query }: { query: ReturnType<typeof useTrainingPlan> }) {
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorText>{query.error.message}</ErrorText>
  const plan = query.data
  if (!plan)
    return (
      <>
        <Pending icon="dumbbell" title="Antrenman programın hazırlanıyor" text="Koçun programını hazırladığında günlerin, hareketlerin ve setlerin burada görünecek." />
        <HistoryRow label="Antrenmanlar" onPress={() => router.push('/gecmis/antrenman')} />
        <HistoryRow title="Gelişim kayıtlarım" label="En iyi setler" icon="trendingUp" onPress={() => router.push('/gecmis/gelisim')} />
        <HistoryRow title="Kendi programlarım" label="Oluştur, düzenle" icon="pencil" onPress={() => router.push('/programlarim')} />
      </>
    )
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      {days.map((day, index) => (
        <Pressable
          key={day.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/antrenman/[dayId]', params: { dayId: day.id } })}
          style={({ pressed }) => [styles.dayCard, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}
        >
          <View style={styles.dayBadge}>
            <Text style={styles.dayBadgeText}>{index + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.dayName}>{day.name}</Text>
            <Text style={styles.muted}>{daySummary(day)}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}
      {days.length === 0 ? <Empty title="Henüz gün eklenmedi">Koçun bu plana gün eklediğinde burada görünür.</Empty> : null}
      <HistoryRow label="Antrenmanlar" onPress={() => router.push('/gecmis/antrenman')} />
      <HistoryRow title="Gelişim kayıtlarım" label="En iyi setler" icon="trendingUp" onPress={() => router.push('/gecmis/gelisim')} />
      <HistoryRow title="Kendi programlarım" label="Oluştur, düzenle" icon="pencil" onPress={() => router.push('/programlarim')} />
    </View>
  )
}

/**
 * "+" at the top right: today's entry for the open tab — the workout on the suggested day, the day's calories and water,
 * or the day's steps and cardio minutes (website: gorunum=gir).
 */
function EntryButton({ tab, todayDayId, today }: { tab: Tab; todayDayId: string | null; today: string }) {
  if (tab === 'antrenman' && !todayDayId) return null
  const open = () => {
    if (tab === 'antrenman') router.push({ pathname: '/kayit/[dayId]', params: { dayId: todayDayId!, tarih: today } })
    else router.push(tab === 'beslenme' ? '/takip/beslenme' : '/takip/aktivite')
  }
  const label = tab === 'antrenman' ? 'Bugünün antrenmanını gir' : tab === 'beslenme' ? 'Bugünün beslenmesini gir' : 'Bugünün adım ve kardiyosunu gir'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={open}
      style={({ pressed }) => [styles.plus, pressed && { transform: [{ scale: 0.94 }] }]}
      hitSlop={6}
    >
      <Icon name="plus" size={26} color={colors.canvas} />
    </Pressable>
  )
}

/** "Geçmiş verilerim" under a plan: what was entered before (or, with `title`, another page built from it). */
function HistoryRow({ label, onPress, title = 'Geçmiş verilerim', icon = 'clock' }: {
  label: string
  onPress: () => void
  title?: string
  icon?: IconName
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${label}`} onPress={onPress} style={({ pressed }) => [styles.history, pressed && { opacity: 0.85 }]}>
      <Icon name={icon} size={20} color={colors.primary} />
      <Text style={styles.historyText}>{title}</Text>
      <Text style={styles.historyHint}>{label}</Text>
      <Icon name="chevronRight" size={18} color={colors.textMuted} />
    </Pressable>
  )
}

/** A plan the coach has not assigned yet: what will be here, so the tab is never just empty. */
function Pending({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={styles.pending}>
      <View style={styles.pendingIcon}>
        <Icon name={icon} size={26} color={colors.primary} />
      </View>
      <Text style={styles.pendingTitle}>{title}</Text>
      <Text style={styles.pendingText}>{text}</Text>
      <Pressable accessibilityRole="link" onPress={() => router.push('/uye/mesajlar')} hitSlop={8}>
        <Text style={styles.pendingLink}>Koçuna yaz</Text>
      </Pressable>
    </View>
  )
}

/** What the member wrote down about eating: the days and weekly album, and the meal photos. */
function NutritionHistory() {
  return (
    <>
      <HistoryRow label="Günlük, haftalık albüm" onPress={() => router.push('/takip/beslenme')} />
      <HistoryRow title="Öğün fotoğrafları" label="Fotoğraf ekle" icon="camera" onPress={() => router.push('/takip/ogunler')} />
    </>
  )
}

function NutritionTab({ query }: { query: ReturnType<typeof useNutritionPlan> }) {
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorText>{query.error.message}</ErrorText>
  const plan = query.data
  if (!plan)
    return (
      <>
        <Pending icon="apple" title="Beslenme programın hazırlanıyor" text="Koçun hazırladığında öğünlerin, kalori ve makro hedeflerin burada görünecek. O zamana kadar yediklerini + ile yazabilirsin." />
        <NutritionHistory />
      </>
    )
  const { meals, supplements } = splitBlocks(plan, dayType)
  const targets = targetsOf(plan, dayType)
  const figures = [
    targets.calories != null ? { value: targets.calories.toLocaleString('tr-TR'), label: 'kcal' } : null,
    targets.proteinG != null ? { value: `${targets.proteinG} g`, label: 'Protein' } : null,
    targets.carbsG != null ? { value: `${targets.carbsG} g`, label: 'Karb.' } : null,
    targets.fatG != null ? { value: `${targets.fatG} g`, label: 'Yağ' } : null,
  ].filter((figure): figure is { value: string; label: string } => figure !== null)
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      <Segmented options={DAY_TYPES.map((day) => ({ value: day.value, label: day.short }))} value={dayType} onChange={setDayType} />
      {figures.length > 0 || plan.waterLiters != null ? (
        <View style={styles.figures}>
          {figures.map((figure) => (
            <Figure key={figure.label} {...figure} />
          ))}
          {plan.waterLiters != null ? <Figure value={`${String(plan.waterLiters).replace('.', ',')} L`} label="Su" /> : null}
        </View>
      ) : null}
      {meals.map((meal, index) => (
        <MealCard key={meal.id} meal={meal} badge={String(index + 1).padStart(2, '0')} />
      ))}
      {meals.length === 0 ? <Empty title="Bu gün için öğün yok" /> : null}
      <NutritionHistory />
      {supplements.length > 0 ? <Eyebrow muted>Supplementler</Eyebrow> : null}
      {supplements.map((meal, index) => (
        <MealCard key={meal.id} meal={meal} badge={`S${index + 1}`} />
      ))}
    </View>
  )
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.figure}>
      <View style={styles.figureBar} />
      <Text style={styles.figureValue}>{value}</Text>
      <Text style={styles.figureLabel}>{upper(label)}</Text>
    </View>
  )
}

function MealCard({ meal, badge }: { meal: Meal; badge: string }) {
  const items = [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder)
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <View style={styles.mealHead}>
        <View style={styles.smallBadge}>
          <Text style={styles.smallBadgeText}>{badge}</Text>
        </View>
        <Text style={[styles.dayName, { flex: 1 }]}>{meal.name}</Text>
        {meal.timeHint ? <Pill label={meal.timeHint} /> : null}
      </View>
      {items.map((item, index) => (
        <View key={item.id} style={[styles.itemRow, index > 0 && styles.itemDivider]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemName}>{item.name}</Text>
            {item.note ? <Text style={styles.muted}>{item.note}</Text> : null}
          </View>
          <Text style={[styles.itemAmount, !item.amount && { color: colors.textMuted }]}>{item.amount || '—'}</Text>
        </View>
      ))}
      {items.length === 0 ? <Text style={[styles.muted, { padding: space.lg }]}>Henüz besin eklenmedi.</Text> : null}
      {meal.note ? (
        <View style={styles.mealNote}>
          <Text style={styles.noteLabel}>Not</Text>
          <Text style={[styles.itemName, { flex: 1 }]}>{meal.note}</Text>
        </View>
      ) : null}
    </Card>
  )
}

function CardioTab({ query }: { query: ReturnType<typeof useCardioPlan> }) {
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorText>{query.error.message}</ErrorText>
  const plan = query.data
  if (!plan)
    return (
      <>
        <Pending icon="pulse" title="Kardiyo planın hazırlanıyor" text="Koçun kardiyo planını eklediğinde haftalık seansların, süreleri ve hedefleri burada görünecek." />
        <HistoryRow label="Adım ve kardiyo" onPress={() => router.push('/takip/aktivite')} />
      </>
    )
  const minutes = weeklyMinutes(plan)
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      <View style={styles.figures}>
        <Figure value={String(plan.sessions.length)} label="Seans / hafta" />
        {minutes > 0 ? <Figure value={`${minutes} dk`} label="Toplam" /> : null}
      </View>
      {plan.sessions.map((session, index) => (
        <Card key={session.id ?? index} style={{ gap: space.sm }}>
          <View style={styles.sessionHead}>
            <View style={styles.dayTag}>
              <Text style={styles.dayTagText}>{session.dayLabel || 'Gün'}</Text>
            </View>
            <Text style={[styles.dayName, { flex: 1 }]}>{session.activity}</Text>
            {session.durationMinutes ? <Text style={styles.minutes}>{session.durationMinutes} dk</Text> : null}
          </View>
          {session.intensity ? <Pill label={INTENSITY_LABELS[session.intensity]} /> : null}
          {session.target ? (
            <Text style={styles.itemName}>
              <Text style={styles.noteLabel}>Hedef </Text>
              {session.target}
            </Text>
          ) : null}
          {session.note ? <Text style={styles.muted}>{session.note}</Text> : null}
        </Card>
      ))}
      {plan.sessions.length === 0 ? <Empty title="Henüz seans eklenmedi" /> : null}
      <HistoryRow label="Adım ve kardiyo" onPress={() => router.push('/takip/aktivite')} />
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  plus: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  history: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.md, minHeight: 52 },
  historyText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', flex: 1, flexBasis: 0, minWidth: 0 },
  historyHint: { color: colors.textMuted, fontSize: 12 },
  pending: { alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingVertical: space.xl, paddingHorizontal: space.lg },
  pendingIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255, 107, 44, 0.12)', alignItems: 'center', justifyContent: 'center' },
  pendingTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  pendingText: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  pendingLink: { color: colors.primary, fontSize: 14, fontWeight: '800', marginTop: space.xs },
  quickLog: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.primary, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  quickLogTitle: { color: colors.canvas, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  quickLogDay: { color: 'rgba(10, 8, 7, 0.75)', fontSize: 14, fontWeight: '700' },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  planName: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  dayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  dayBadge: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  dayBadgeText: { color: colors.primary, fontSize: 16, fontWeight: '900' },
  dayName: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  chevron: { color: colors.textMuted, fontSize: 26, fontWeight: '300' },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  figure: {
    flexGrow: 1,
    minWidth: 72,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: 2,
  },
  figureBar: { width: 18, height: 3, borderRadius: 2, backgroundColor: colors.primary, marginBottom: 4 },
  figureValue: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  figureLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  mealHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: colors.surfaceElevated,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  smallBadge: { minWidth: 32, height: 26, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  smallBadgeText: { color: colors.primary, fontSize: 12, fontWeight: '900' },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  itemDivider: { borderTopColor: colors.border, borderTopWidth: 1 },
  itemName: { color: colors.textPrimary, fontSize: 15, lineHeight: 20 },
  itemAmount: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', maxWidth: '45%', textAlign: 'right' },
  mealNote: { flexDirection: 'row', gap: space.sm, margin: space.md, marginTop: 0, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  noteLabel: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  sessionHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dayTag: { backgroundColor: colors.surfaceHigh, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  dayTagText: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  minutes: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
})
