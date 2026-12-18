import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { PlanKindPicker, PlansList } from '@/components/plans/PlansList'
import { Body, Eyebrow, Title } from '@/components/ui'
import type { PlanKind } from '@/lib/planQueries'
import { colors, space } from '@/lib/theme'

/**
 * "Planlar" (website: PlansPage): the template library for all three kinds of plan, built once and given to students
 * (each gets a copy of their own). A single student's plans are in their file.
 */
export default function Plans() {
  const [kind, setKind] = useState<PlanKind>('antrenman')
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.xs }}>
            <Eyebrow>Yönetim</Eyebrow>
            <Title>Planlar</Title>
            <Body muted>Şablonunu bir kez yaz, öğrencilerine ver. Bir öğrenciye özel değişiklik onun dosyasındaki Planlar'dan yapılır.</Body>
          </View>
          <PlanKindPicker value={kind} onChange={setKind} />
          <PlansList key={kind} kind={kind} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
})
