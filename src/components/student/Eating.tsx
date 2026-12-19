import { StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Muted, Section } from '@/components/student/parts'
import { Text } from '@/components/Text'
import { ErrorText, Loading } from '@/components/ui'
import { WeekNutritionCard } from '@/components/WeekNutritionCard'
import { useStudentActivity, useStudentIntake, useStudentMealPhotos, useStudentNutritionPlans, useStudentWeeklyNutrition } from '@/lib/coachQueries'
import { amountText } from '@/lib/home'
import { macrosLine, targetGapText } from '@/lib/nutritionLog'
import { colors, radius, space } from '@/lib/theme'
import { dateLabel, todayIso } from '@/lib/workout'
import { slotLabel } from '@/types/mealPhoto'

const DAYS_SHOWN = 14

/**
 * What the student ate and moved, read-only (website: MemberEatingTab): meal photos, the daily entries against the
 * active plan's target, steps and cardio, and the weekly album. Only the student writes these.
 */
export function StudentEating({ memberId }: { memberId: string }) {
  const intake = useStudentIntake(memberId)
  const plans = useStudentNutritionPlans(memberId)
  const activity = useStudentActivity(memberId)
  const weekly = useStudentWeeklyNutrition(memberId)
  const meals = useStudentMealPhotos(memberId)
  const plan = plans.data?.find((item) => item.active) ?? null
  const today = todayIso()
  const days = [...(intake.data ?? [])].sort((a, b) => b.consumedOn.localeCompare(a.consumedOn)).slice(0, DAYS_SHOWN)
  const moves = [...(activity.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn)).slice(0, DAYS_SHOWN)

  return (
    <>
      <Section title="Yemek kayıtları">
        {intake.isLoading ? <Loading /> : null}
        {intake.isError ? <ErrorText>{intake.error.message}</ErrorText> : null}
        {intake.isSuccess && days.length === 0 ? <Muted>Öğrenci henüz yemek kaydı girmedi.</Muted> : null}
        {days.length > 0 ? (
          <Muted>
            Son {days.length} gün
            {plan?.targetCalories ? ` · antrenman günü hedefi ${amountText(plan.targetCalories)} kcal` : ''}
            {plan?.restTargetCalories ? ` · dinlenme günü hedefi ${amountText(plan.restTargetCalories)} kcal` : ''}
          </Muted>
        ) : null}
        {days.map((entry) => {
          const gap = targetGapText(entry, plan)
          return (
            <View key={entry.id} style={styles.row}>
              <View style={styles.rowTop}>
                <Text style={styles.title}>{dateLabel(entry.consumedOn, today)}</Text>
                <Text style={styles.value}>
                  {entry.dayType ? `${entry.dayType === 'DINLENME' ? 'Dinlenme' : 'Antrenman'} · ` : ''}
                  {amountText(entry.calories)} kcal
                </Text>
              </View>
              <Text style={styles.small}>
                K / Y / P {macrosLine(entry)} g{entry.waterLiters !== null ? ` · su ${amountText(entry.waterLiters)} L` : ''}
                {entry.sodiumMg !== null ? ` · Na ${amountText(entry.sodiumMg)} mg` : ''}
              </Text>
              {gap ? <Text style={[styles.small, { color: gap.over ? colors.warning : colors.success, fontWeight: '700' }]}>{gap.text}</Text> : null}
            </View>
          )
        })}
      </Section>

      <Section title="Adım ve kardiyo">
        {activity.isLoading ? <Loading /> : null}
        {activity.isSuccess && moves.length === 0 ? <Muted>Öğrenci henüz adım ya da kardiyo girmedi.</Muted> : null}
        {moves.map((entry) => (
          <View key={entry.id} style={[styles.row, styles.rowTop]}>
            <Text style={styles.title}>{dateLabel(entry.performedOn, today)}</Text>
            <Text style={styles.value}>
              {[entry.steps !== null ? `${amountText(entry.steps)} adım` : null, entry.cardioMinutes !== null ? `${entry.cardioMinutes} dk kardiyo` : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ))}
      </Section>

      <Section title="Öğün fotoğrafları">
        {meals.isLoading ? <Loading /> : null}
        {meals.data?.length === 0 ? <Muted>Henüz öğün fotoğrafı yok.</Muted> : null}
        <View style={styles.gallery}>
          {[...(meals.data ?? [])]
            .sort((a, b) => b.eatenOn.localeCompare(a.eatenOn))
            .slice(0, 30)
            .map((meal) => (
              <View key={meal.id} style={styles.galleryItem}>
                <AuthedImage path={`/api/admin/meal-photos/${meal.id}/content?thumb=true`} style={styles.galleryImage} />
                <Text style={styles.caption} numberOfLines={1}>
                  {dateLabel(meal.eatenOn, today)} · {slotLabel(meal.slot)}
                </Text>
              </View>
            ))}
        </View>
      </Section>

      <Text style={styles.heading}>HAFTALIK BESLENME ALBÜMÜ</Text>
      {weekly.isLoading ? <Loading /> : null}
      {weekly.isError ? <ErrorText>{weekly.error.message}</ErrorText> : null}
      {weekly.isSuccess && weekly.data.length === 0 ? <Muted>Öğrenci henüz haftalık albüme bir hafta eklemedi.</Muted> : null}
      {[...(weekly.data ?? [])]
        .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
        .map((entry) => (
          <WeekNutritionCard key={entry.id} entry={entry} photoBase="/api/admin/weekly-nutrition" />
        ))}
    </>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  row: { gap: 2, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.sm },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  value: { flexShrink: 1, textAlign: 'right', color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  galleryItem: { width: '31%', gap: 4 },
  galleryImage: { width: '100%', aspectRatio: 1, borderRadius: radius.sm },
  caption: { color: colors.textMuted, fontSize: 11 },
})
