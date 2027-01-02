import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { ErrorText } from '@/components/ui'
import { inform } from '@/lib/confirm'
import { pdfFileName } from '@/lib/planHtml'
import { sharePlanPdf } from '@/lib/sharePlan'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { CardioPlan } from '@/types/cardio'
import type { NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

type Tab = 'antrenman' | 'beslenme' | 'kardiyo'

const LABELS: Record<Tab, string> = { antrenman: 'Antrenman', beslenme: 'Beslenme', kardiyo: 'Kardiyo' }

/**
 * "PDF olarak paylaş" for the plan on the open tab; hidden while that plan is not assigned. `compact` draws it as a
 * round icon for a screen's header.
 */
export function PdfButton({ tab, memberName, training, nutrition, cardio, compact = false }: {
  compact?: boolean
  tab: Tab
  memberName: string
  training: TrainingPlan | null
  nutrition: NutritionPlan | null
  cardio: CardioPlan | null
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const plan = tab === 'antrenman' ? training : tab === 'beslenme' ? nutrition : cardio
  if (!plan) return null

  const share = async () => {
    setBusy(true)
    setError(null)
    try {
      await sharePlanPdf(
        {
          memberName,
          training: tab === 'antrenman' ? training : null,
          nutrition: tab === 'beslenme' ? nutrition : null,
          cardio: tab === 'kardiyo' ? cardio : null,
        },
        pdfFileName(LABELS[tab], memberName),
      )
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'PDF hazırlanamadı.'
      if (compact) inform('PDF hazırlanamadı', message)
      else setError(message)
    } finally {
      setBusy(false)
    }
  }

  if (compact) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${LABELS[tab]} programını PDF olarak paylaş`}
        disabled={busy}
        onPress={() => void share()}
        style={({ pressed }) => [styles.round, pressed && { opacity: 0.85 }]}
        hitSlop={6}
      >
        {busy ? <ActivityIndicator color={colors.primary} /> : <Icon name="share" size={20} color={colors.textPrimary} />}
      </Pressable>
    )
  }

  return (
    <View style={{ gap: space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${LABELS[tab]} programını PDF olarak paylaş`}
        disabled={busy}
        onPress={() => void share()}
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
      >
        {busy ? <ActivityIndicator color={colors.primary} /> : <Icon name="document" size={18} color={colors.primary} />}
        <Text style={styles.label}>{upper('PDF olarak paylaş')}</Text>
      </Pressable>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 42, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
})
