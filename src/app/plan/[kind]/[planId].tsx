import { Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'

import { CardioEditor } from '@/components/plans/CardioEditor'
import { NutritionEditor } from '@/components/plans/NutritionEditor'
import { PlanTotalsBar } from '@/components/plans/PlanTotalsBar'
import { TrainingEditor } from '@/components/plans/TrainingEditor'
import { Empty, ErrorText, Loading } from '@/components/ui'
import { PLAN_KIND_LABELS, usePlans, type PlanKind } from '@/lib/planQueries'
import { colors, space } from '@/lib/theme'
import type { CardioPlan } from '@/types/cardio'
import type { NutritionDayType, NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

/** Editing one plan: a student's (`uye` set) or a template. The plan is read from the list it belongs to. */
export default function PlanScreen() {
  const { kind, planId, uye } = useLocalSearchParams<{ kind: PlanKind; planId: string; uye?: string }>()
  const plans = usePlans<TrainingPlan | NutritionPlan | CardioPlan>(kind, uye)
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')
  const plan = plans.data?.find((entry) => entry.id === planId)

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: plan?.name ?? `${PLAN_KIND_LABELS[kind] ?? 'Plan'} planı` }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {plans.isLoading ? <Loading /> : null}
        {plans.isError ? <ErrorText>{plans.error.message}</ErrorText> : null}
        {plans.data && !plan ? <Empty title="Plan bulunamadı">Silinmiş olabilir.</Empty> : null}
        {plan && kind === 'antrenman' ? <TrainingEditor plan={plan as TrainingPlan} memberId={uye} /> : null}
        {plan && kind === 'beslenme' ? <NutritionEditor plan={plan as NutritionPlan} memberId={uye} dayType={dayType} onDayType={setDayType} /> : null}
        {plan && kind === 'kardiyo' ? <CardioEditor plan={plan as CardioPlan} memberId={uye} /> : null}
      </ScrollView>
      {plan && kind === 'beslenme' ? <PlanTotalsBar plan={plan as NutritionPlan} dayType={dayType} memberId={uye} /> : null}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
})
