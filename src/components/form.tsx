import { Children, useRef, type ComponentRef, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { colors, radius, space } from '@/lib/theme'

/** A 1–5 answer as five buttons (none chosen while null), with what each end means underneath: "Uyku — kötü … çok iyi". */
export function ScalePicker({ label, low, high, value, onChange }: { label: string; low: string; high: string; value: number | null; onChange: (next: number) => void }) {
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
 * A row of chips on one line that slides sideways. It reaches past its parent's padding (`bleed`, by default the
 * `space.lg` of screens and cards) to the edges, and opens with the `selected` chip in view.
 */
export function ChipStrip({
  children,
  selected,
  label,
  bleed = space.lg,
}: {
  children: ReactNode
  selected?: number
  label?: string
  bleed?: number
}) {
  const strip = useRef<ComponentRef<typeof ScrollView>>(null)
  const target = useRef<number | null>(null)
  const shown = useRef(false)
  // Once both the selected chip and the strip's width are known, bring the chip into view (once, not on every change).
  const reveal = () => {
    if (shown.current || target.current === null) return
    if (target.current <= bleed) {
      shown.current = true
      return
    }
    strip.current?.scrollTo({ x: target.current - bleed, animated: false })
    shown.current = true
  }
  return (
    <ScrollView
      ref={strip}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel={label}
      onContentSizeChange={reveal}
      style={{ marginHorizontal: -bleed, flexGrow: 0 }}
      contentContainerStyle={[styles.stripContent, { paddingHorizontal: bleed }]}
    >
      {Children.toArray(children).map((child, index) =>
        index === selected ? (
          <View
            key={index}
            onLayout={(event) => {
              target.current = event.nativeEvent.layout.x
              requestAnimationFrame(reveal)
            }}
          >
            {child}
          </View>
        ) : (
          child
        ),
      )}
    </ScrollView>
  )
}

/** One choice out of a few, as a sliding chip strip: meal slots, poses, plan kinds. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
  bleed,
}: {
  options: readonly { value: T; label: string }[]
  /** Null while nothing is chosen yet. */
  value: T | null
  onChange: (next: T) => void
  label: string
  bleed?: number
}) {
  return (
    <ChipStrip label={label} bleed={bleed} selected={options.findIndex((option) => option.value === value)}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text style={[styles.chipText, selected && { color: colors.canvas }]}>{option.label}</Text>
          </Pressable>
        )
      })}
    </ChipStrip>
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
  label: { color: colors.textSecondary, fontSize: 15, fontWeight: '600' },
  row: { flexDirection: 'row', gap: space.sm },
  option: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderColor: colors.primary, backgroundColor: 'rgba(255, 107, 44, 0.12)' },
  optionText: { color: colors.textSecondary, fontSize: 17, fontWeight: '800' },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  end: { color: colors.textMuted, fontSize: 13 },
  stripContent: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 38, justifyContent: 'center' },
  chipSelected: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
  chipText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  arrow: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: colors.textPrimary, fontSize: 24, lineHeight: 26 },
  caption: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  stepLabel: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', textAlign: 'center' },
})
