import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'

import { PlanKindPicker, PlansList } from '@/components/plans/PlansList'
import { Body } from '@/components/ui'
import type { PlanKind } from '@/lib/planQueries'
import { colors, space } from '@/lib/theme'

/** The coach's plan templates: built once, then given to students (each gets their own copy to adjust). */
export default function Templates() {
  const [kind, setKind] = useState<PlanKind>('antrenman')
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Body muted>Şablonu bir kez hazırla, sonra öğrencilere ver ya da öğrencinin Planlar sekmesinden kopyala.</Body>
        <PlanKindPicker value={kind} onChange={setKind} />
        <PlansList key={kind} kind={kind} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
})
