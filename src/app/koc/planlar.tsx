import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Chips } from '@/components/form'
import { ExerciseCatalog } from '@/components/plans/ExerciseCatalog'
import { TrainingSystems } from '@/components/plans/TrainingSystems'
import { PlansList } from '@/components/plans/PlansList'
import { Body, Eyebrow, Title } from '@/components/ui'
import { PLAN_KIND_LABELS, type PlanKind } from '@/lib/planQueries'
import { colors, space } from '@/lib/theme'

type Section = PlanKind | 'hareketler' | 'sistemler'
const SECTIONS: { value: Section; label: string }[] = [
  ...(Object.keys(PLAN_KIND_LABELS) as PlanKind[]).map((kind) => ({ value: kind, label: PLAN_KIND_LABELS[kind] })),
  { value: 'hareketler', label: 'Hareketler' },
  { value: 'sistemler', label: 'Sistemler' },
]

/**
 * "Planlar" (website: PlansPage): the template library for all three kinds of plan, built once and given to students
 * (each gets a copy of their own), plus the exercise catalogue the plans draw from. A single student's plans are in
 * their file.
 */
export default function Plans() {
  const [section, setSection] = useState<Section>('antrenman')
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.xs }}>
            <Eyebrow>Yönetim</Eyebrow>
            <Title>Planlar</Title>
            <Body muted>Şablonunu bir kez yaz, öğrencilerine ver. Bir öğrenciye özel değişiklik onun dosyasındaki Planlar'dan yapılır.</Body>
          </View>
          <Chips label="Bölüm" options={SECTIONS} value={section} onChange={setSection} />
          {section === 'hareketler' ? <ExerciseCatalog /> : section === 'sistemler' ? <TrainingSystems /> : <PlansList key={section} kind={section} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
})
