import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text, TextInput } from '@/components/Text'
import { Button, Card, ErrorText } from '@/components/ui'
import { canCheckOn, checkText } from '@/lib/checks'
import { DISPLAY } from '@/lib/fonts'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { decimalText, parseWeight } from '@/lib/tracking'
import { useSaveWeight } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { Measurement } from '@/types/measurement'

/**
 * Today's weight in one tap: the box opens on the last weight, − and + move it by 0,1, and Kaydet is enough. Saving again
 * the same day corrects it. `checks` are the days already checked; when the month is full the box is closed.
 */
export function WeightCard({ measurements, checks, lastWeight, today }: { measurements: readonly Measurement[]; checks: readonly string[]; lastWeight: number | null; today: string }) {
  const save = useSaveWeight()
  const entry = measurements.find((row) => row.measuredOn === today) ?? null
  const start = entry?.weightKg ?? lastWeight
  const [text, setText] = useState(start === null ? '' : decimalText(start))
  const [error, setError] = useState<string | null>(null)
  const open = canCheckOn(checks, today)
  const weight = parseWeight(text)
  const unchanged = entry !== null && weight === Number(entry.weightKg)

  const step = (delta: number) => {
    if (weight === null) return
    tapLight()
    setText(decimalText(Math.round((weight + delta) * 10) / 10))
  }
  const submit = () => {
    if (weight === null) return setError('Kilonu 30 ile 300 kg arasında yaz (örn. 78,4).')
    setError(null)
    save.mutate(
      {
        measuredOn: today,
        weightKg: weight,
        // A correction keeps whatever else the day's entry holds.
        ...(entry ? { waistCm: entry.waistCm, chestCm: entry.chestCm, hipCm: entry.hipCm, armCm: entry.armCm, thighCm: entry.thighCm, note: entry.note } : {}),
      },
      { onSuccess: tapSuccess },
    )
  }

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.title}>{upper('Kilo')}</Text>
      <Text style={styles.muted}>{checkText(checks, today)}</Text>
      {open ? (
        <>
          <View style={styles.row}>
            <StepButton icon="minus" label="0,1 kg azalt" onPress={() => step(-0.1)} />
            <View style={styles.box}>
              <TextInput
                accessibilityLabel="Kilo (kg)"
                keyboardType="decimal-pad"
                placeholder="78,4"
                placeholderTextColor={colors.textMuted}
                selectionColor={colors.primary}
                value={text}
                onChangeText={setText}
                style={styles.input}
              />
              <Text style={styles.unit}>kg</Text>
            </View>
            <StepButton icon="plus" label="0,1 kg artır" onPress={() => step(0.1)} />
          </View>
          {error ? <ErrorText>{error}</ErrorText> : null}
          {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
          <Button label={unchanged ? 'Kaydedildi ✓' : entry ? 'Bugünkü kiloyu düzelt' : 'Kaydet'} disabled={unchanged} busy={save.isPending} onPress={submit} />
        </>
      ) : null}
    </Card>
  )
}

function StepButton({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.step, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={22} color={colors.textPrimary} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  muted: { color: colors.textSecondary, fontSize: 15, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  box: { flex: 1, flexBasis: 0, minWidth: 0, alignItems: 'stretch' },
  input: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 40, fontWeight: '800', textAlign: 'center', width: '100%', paddingVertical: 0 },
  unit: { color: colors.textMuted, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  step: { width: 52, height: 52, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
})
