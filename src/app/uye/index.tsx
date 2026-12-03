import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { NotificationBell } from '@/components/NotificationBell'
import { PdfButton } from '@/components/PdfButton'
import { Body, Card, Empty, ErrorText, Eyebrow, Loading, Pill, Segmented, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { daySummary } from '@/lib/plan'
import { useCardioPlan, useNutritionPlan, useTrainingPlan, useWorkoutLogs } from '@/lib/queries'
import { firstName } from '@/lib/session'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { suggestedDayId, todayIso } from '@/lib/workout'
import { INTENSITY_LABELS, weeklyMinutes } from '@/types/cardio'
import { DAY_TYPES, splitBlocks, targetsOf, type Meal, type NutritionDayType } from '@/types/nutrition'
import type { PlanDay } from '@/types/training'

type Tab = 'antrenman' | 'beslenme' | 'kardiyo'

/** "Planlarım": the training, nutrition and cardio plans the coach assigned. Pull down to refresh. */
export default function MyPlans() {
  const session = useMemberSession()
  const [tab, setTab] = useState<Tab>('antrenman')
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
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
            <Eyebrow>Planlarım</Eyebrow>
            <Title>Merhaba {session ? firstName(session.member.fullName) : ''}</Title>
          </View>
          <NotificationBell />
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
        <PdfButton
          tab={tab}
          memberName={session?.member.fullName ?? ''}
          training={training.data ?? null}
          nutrition={nutrition.data ?? null}
          cardio={cardio.data ?? null}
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
  if (!plan) return <Empty title="Antrenman programın hazırlanıyor">Koçun programını yüklediğinde günler burada görünecek.</Empty>
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      <QuickLog days={days} />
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
    </View>
  )
}

/**
 * "+ Antrenmanı kaydet": straight to logging today, on the day the website would suggest — the one already logged
 * today, otherwise the one after the last logged day. Without past workouts (or offline with none kept) it starts at
 * the first day.
 */
function QuickLog({ days }: { days: PlanDay[] }) {
  const logs = useWorkoutLogs()
  if (days.length === 0) return null
  const today = todayIso()
  const dayId = suggestedDayId(days.map((day) => day.id), logs.data ?? [], today)
  const day = days.find((entry) => entry.id === dayId) ?? days[0]
  const loggedToday = (logs.data ?? []).some((log) => log.dayId === day.id && log.performedOn === today)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${loggedToday ? 'Bugünkü kaydı aç' : 'Antrenmanı kaydet'}: ${day.name}`}
      onPress={() => router.push({ pathname: '/kayit/[dayId]', params: { dayId: day.id, tarih: today } })}
      style={({ pressed }) => [styles.quickLog, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}
    >
      <Ionicons name={loggedToday ? 'create-outline' : 'add'} size={24} color={colors.canvas} />
      <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
        <Text style={styles.quickLogTitle}>{upper(loggedToday ? 'Bugünkü kaydı aç' : 'Antrenmanı kaydet')}</Text>
        <Text style={styles.quickLogDay} numberOfLines={1}>
          Bugün · {day.name}
        </Text>
      </View>
    </Pressable>
  )
}

function NutritionTab({ query }: { query: ReturnType<typeof useNutritionPlan> }) {
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorText>{query.error.message}</ErrorText>
  const plan = query.data
  if (!plan) return <Empty title="Beslenme programın hazırlanıyor">Koçun programını yüklediğinde öğünlerin burada görünecek.</Empty>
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
  if (!plan) return <Empty title="Kardiyo planın hazırlanıyor">Koçun kardiyo planını eklediğinde seanslar burada görünecek.</Empty>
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
    </View>
  )
}

const styles = StyleSheet.create({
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
  dayBadge: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  dayBadgeText: { color: colors.canvas, fontSize: 16, fontWeight: '900' },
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
  smallBadge: { minWidth: 32, height: 26, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  smallBadgeText: { color: colors.canvas, fontSize: 12, fontWeight: '900' },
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
