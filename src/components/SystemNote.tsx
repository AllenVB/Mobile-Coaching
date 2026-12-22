import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { TrainingSystem } from '@/types/trainingSystem'

/**
 * How an exercise is done when the coach gave it a training system (6'lı set, piramit, A-B-A ...): the name always
 * shows, the principle and numbered steps open beneath it. Nothing is drawn for an exercise without one.
 */
export function SystemNote({ system, defaultOpen = false }: { system: TrainingSystem | null | undefined; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  if (!system) return null
  return (
    <View style={styles.box}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Sistem: ${system.name}`} onPress={() => setOpen(!open)} style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>
          {upper(`Sistem: ${system.name}`)}
        </Text>
        <Text style={styles.chevron}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: space.xs }}>
          <Text style={styles.principle}>{system.principle}</Text>
          {system.steps.map((step, index) => (
            <Text key={index} style={styles.step}>
              {index + 1}. {step}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: colors.primary, borderRadius: radius.md, backgroundColor: colors.primarySoft, padding: space.md, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  title: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  chevron: { color: colors.primary, fontSize: 14 },
  principle: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  step: { color: colors.textPrimary, fontSize: 13, lineHeight: 18 },
})
