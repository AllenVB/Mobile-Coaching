import { useRef, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

import { colors, radius, space } from '@/lib/theme'

/** A 1–5 answer as five buttons, with what each end means underneath: "Uyku — kötü … çok iyi". */
export function ScalePicker({ label, low, high, value, onChange }: { label: string; low: string; high: string; value: number; onChange: (next: number) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {[1, 2, 3, 4, 5].map((option) => {
          const selected = option === value
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={`${label} ${option}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(option)}
              style={[styles.option, selected && styles.selected]}
            >
              <Text style={[styles.optionText, selected && { color: colors.textPrimary }]}>{option}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={styles.ends}>
        <Text style={styles.end}>{low}</Text>
        <Text style={styles.end}>{high}</Text>
      </View>
    </View>
  )
}

/**
 * One choice out of a few, as wrapping chips: meal slots, poses. With `scroll` they stay on one line and slide sideways,
 * reaching the screen's edges (for a screen padded by `space.lg`).
 */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
  scroll = false,
}: {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (next: T) => void
  label: string
  scroll?: boolean
}) {
  const strip = useRef<ComponentRef<typeof ScrollView>>(null)
  const shown = useRef(false)
  const chips = options.map((option) => {
    const selected = option.value === value
    return (
      <Pressable
        key={option.value}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={() => onChange(option.value)}
        // Opened on a chip past the edge: slide it into view once.
        onLayout={
          scroll && selected
            ? (event) => {
                if (shown.current) return
                shown.current = true
                strip.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - space.lg), animated: false })
              }
            : undefined
        }
        style={[styles.chip, selected && styles.chipSelected]}
      >
        <Text style={[styles.chipText, selected && { color: colors.primary }]}>{option.label}</Text>
      </Pressable>
    )
  })
  if (scroll) {
    return (
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={styles.strip}
        contentContainerStyle={styles.stripContent}
      >
        {chips}
      </ScrollView>
    )
  }
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {chips}
    </View>
  )
}

/** ‹ label › — stepping through weeks, months or days. */
export function Stepper({ label, caption, onPrevious, onNext, previousDisabled, nextDisabled }: {
  label: string
  caption?: string
  onPrevious: () => void
  onNext: () => void
  previousDisabled?: boolean
  nextDisabled?: boolean
}) {
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel="Önceki" disabled={previousDisabled} onPress={onPrevious} style={[styles.arrow, previousDisabled && { opacity: 0.3 }]}>
        <Text style={styles.arrowText}>‹</Text>
      </Pressable>
      <View style={{ flex: 1, flexBasis: 0, minWidth: 0, alignItems: 'center' }}>
        {caption ? <Text style={styles.caption}>{caption}</Text> : null}
        <Text style={styles.stepLabel}>{label}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Sonraki" disabled={nextDisabled} onPress={onNext} style={[styles.arrow, nextDisabled && { opacity: 0.3 }]}>
        <Text style={styles.arrowText}>›</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: space.sm },
  option: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderColor: colors.primary, backgroundColor: 'rgba(224, 137, 95, 0.12)' },
  optionText: { color: colors.textSecondary, fontSize: 16, fontWeight: '800' },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  end: { color: colors.textMuted, fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  strip: { marginHorizontal: -space.lg, flexGrow: 0 },
  stripContent: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 38, justifyContent: 'center' },
  chipSelected: { borderColor: colors.primary, backgroundColor: 'rgba(224, 137, 95, 0.12)' },
  chipText: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  arrow: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: colors.textPrimary, fontSize: 24, lineHeight: 26 },
  caption: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  stepLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', textAlign: 'center' },
})
