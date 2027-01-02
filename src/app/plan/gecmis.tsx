import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { ChipStrip } from '@/components/form'
import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText, Loading } from '@/components/ui'
import { usePlanHistory, usePlanSnapshot, useRestorePlanSnapshot, type PlanKind } from '@/lib/planQueries'
import { longDate } from '@/lib/profileForm'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { describeSession, type CardioPlan } from '@/types/cardio'
import { DAY_TYPES, mealsOfDay, targetsOf, type NutritionPlan } from '@/types/nutrition'
import { prescriptionOf, type TrainingPlan } from '@/types/training'

/**
 * "Geçmiş" (website: PlanHistoryDialog): the days this plan was changed, newest first, and the plan as it stood at the
 * end of the chosen one, read only. "Bu hâlini geri yükle" brings that day back as a new plan beside the current one;
 * the active plan does not change.
 */
export default function PlanHistory() {
  const { planId, kind, uye } = useLocalSearchParams<{ planId: string; kind: PlanKind; uye?: string }>()
  const history = usePlanHistory(planId)
  const [chosen, setChosen] = useState<string | null>(null)
  const entries = history.data ?? []
  const selected = chosen ?? entries[0]?.id ?? null
  const snapshot = usePlanSnapshot(selected)
  const restore = useRestorePlanSnapshot()

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Body muted>Planın değiştiği her günün sonundaki hâli. Eski bir hâli geri yüklersen yanına yeni bir plan olarak eklenir.</Body>
      {history.isLoading ? <Loading /> : null}
      {history.isError ? <ErrorText>Yüklenemedi: {history.error.message}</ErrorText> : null}
      {history.data && entries.length === 0 ? <Body muted>Henüz kayıt yok. Bu plan bundan sonra her değiştiğinde o günün hâli burada saklanır.</Body> : null}
      {entries.length > 0 ? (
        <ChipStrip label="Gün" selected={entries.findIndex((entry) => entry.id === selected)}>
          {entries.map((entry) => {
            const on = entry.id === selected
            return (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setChosen(entry.id)
                  restore.reset()
                }}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && { color: colors.canvas }]}>{longDate(entry.takenOn)}</Text>
              </Pressable>
            )
          })}
        </ChipStrip>
      ) : null}
      {snapshot.isLoading ? <Loading /> : null}
      {snapshot.isError ? <ErrorText>{snapshot.error.message}</ErrorText> : null}
      {snapshot.data ? (
        <View style={{ gap: space.md }}>
          <Text style={styles.title}>{snapshot.data.name}</Text>
          {restore.isSuccess ? (
            <Card style={{ borderColor: colors.success }}>
              <Body>
                "{restore.data?.name}" adıyla yeni plan olarak eklendi.
                {uye ? ' Öğrencinin gördüğü plan değişmedi; istersen yeni planı Planlar\'dan "Aktif yap" ile seç.' : ''}
              </Body>
            </Card>
          ) : (
            <Button label="Bu hâlini geri yükle" variant="secondary" busy={restore.isPending} onPress={() => restore.mutate(snapshot.data.id)} />
          )}
          {restore.isError ? <ErrorText>Geri yüklenemedi: {restore.error.message}</ErrorText> : null}
          {kind === 'antrenman' ? <TrainingView plan={snapshot.data.content as TrainingPlan} /> : null}
          {kind === 'beslenme' ? <NutritionView plan={snapshot.data.content as NutritionPlan} /> : null}
          {kind === 'kardiyo' ? <CardioView plan={snapshot.data.content as CardioPlan} /> : null}
        </View>
      ) : null}
    </ScrollView>
  )
}

function TrainingView({ plan }: { plan: TrainingPlan }) {
  const days = [...(plan.days ?? [])].sort((a, b) => a.dayOrder - b.dayOrder)
  return (
    <>
      {days.map((day) => (
        <Card key={day.id} style={{ gap: space.sm }}>
          <Text style={styles.part}>{upper(day.name)}</Text>
          {[...day.exercises]
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((exercise) => (
              <View key={exercise.id} style={styles.line}>
                <Text style={styles.lineName}>{exercise.exercise.name}</Text>
                <Text style={styles.lineValue}>{prescriptionOf(exercise)}</Text>
              </View>
            ))}
        </Card>
      ))}
    </>
  )
}

function NutritionView({ plan }: { plan: NutritionPlan }) {
  return (
    <>
      {DAY_TYPES.map(({ value, label }) => {
        const blocks = mealsOfDay(plan, value).sort((a, b) => a.displayOrder - b.displayOrder)
        if (blocks.length === 0) return null
        const targets = targetsOf(plan, value)
        return (
          <Card key={value} style={{ gap: space.sm }}>
            <Text style={styles.part}>{upper(`${label}${targets.calories != null ? ` · ${targets.calories} kcal` : ''}`)}</Text>
            {blocks.map((block) => (
              <View key={block.id} style={{ gap: 2 }}>
                <Text style={styles.lineName}>{block.name}</Text>
                {[...block.items]
                  .sort((a, b) => a.displayOrder - b.displayOrder)
                  .map((item) => (
                    <View key={item.id} style={styles.line}>
                      <Text style={styles.lineSmall}>{item.name}</Text>
                      <Text style={styles.lineValue}>{item.amount ?? ''}</Text>
                    </View>
                  ))}
              </View>
            ))}
          </Card>
        )
      })}
    </>
  )
}

function CardioView({ plan }: { plan: CardioPlan }) {
  return (
    <>
      {(plan.sessions ?? []).map((session, index) => (
        <Card key={session.id ?? index} style={{ gap: 2 }}>
          <Text style={styles.lineName}>
            {session.dayLabel ? `${session.dayLabel} · ` : ''}
            {session.activity}
          </Text>
          <Text style={styles.lineSmall}>{describeSession(session)}</Text>
        </Card>
      ))}
    </>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  title: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  part: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  lineName: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  lineSmall: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textSecondary, fontSize: 15 },
  lineValue: { color: colors.textSecondary, fontSize: 15, flexShrink: 0, maxWidth: '45%', textAlign: 'right' },
})
