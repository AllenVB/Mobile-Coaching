import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Card } from '@/components/ui'
import { setsText } from '@/lib/muscleMap'
import {
  WEEKLY_TARGETS,
  exercisesFor,
  sinceText,
  zoneAdvice,
  zoneColor,
  zoneLabel,
  zoneOf,
  type ExerciseForMuscle,
} from '@/lib/muscleVolume'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { shortDate } from '@/lib/workout'
import type { MuscleContribution, MuscleWeeks } from '@/types/muscleLoad'
import { muscleLabel, type Exercise, type Muscle } from '@/types/training'

/**
 * What the member sees after tapping a muscle: its sets against the weekly range, when it was last worked, the
 * exercises behind it, its last weeks, and (for the member) catalogue exercises that work it.
 */
export function MuscleDetail({ muscle, sets, weeklySets, windowLabel, lastTrained, today, exercises, weeks, catalogue }: {
  muscle: Muscle
  /** Effective sets in the chosen window. */
  sets: number
  /** The same as a weekly figure (the window's weekly average for 30 days). */
  weeklySets: number
  windowLabel: string
  lastTrained?: string | null
  today: string
  exercises?: MuscleContribution[]
  weeks?: MuscleWeeks['weeks']
  /** The member's catalogue, for suggestions; left out for the coach. */
  catalogue?: readonly Exercise[]
}) {
  const zone = zoneOf(muscle, weeklySets)
  const since = sinceText(lastTrained, today)
  const suggestions = catalogue ? exercisesFor(muscle, catalogue) : []

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: zoneColor(zone) }]} />
        <Text style={styles.name}>{muscleLabel(muscle)}</Text>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }} />
        <Text style={[styles.zone, { color: zoneColor(zone) }]}>{zoneLabel(zone)}</Text>
      </View>

      <View style={{ gap: space.xs }}>
        <Body>
          <Text style={styles.big}>{setsText(sets)}</Text> etkili set · {windowLabel}
          {sets > 0 && weeklySets !== sets ? ` (haftada ~${setsText(Math.round(weeklySets * 10) / 10)})` : ''}
        </Body>
        <TargetBar muscle={muscle} weeklySets={weeklySets} />
        <Text style={styles.muted}>{zoneAdvice(muscle, weeklySets)}</Text>
        {since ? (
          <Text style={styles.muted}>
            Son çalışma: {since.text}
            {since.recent ? ' · 48 saatten yeni; ağır bir seans öncesi toparlanmaya zaman tanımak iyi olur' : ''}
          </Text>
        ) : null}
      </View>

      {exercises && exercises.length > 0 ? (
        <View style={{ gap: space.xs }}>
          <Text style={styles.heading}>{upper('Hangi hareketlerden')}</Text>
          {exercises.map((entry) => (
            <View key={entry.exerciseId} style={styles.row}>
              <Text style={styles.exercise} numberOfLines={1}>{entry.name}</Text>
              <Text style={styles.muted}>
                {entry.sets} set · %{entry.share} → {setsText(entry.effectiveSets)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {weeks && weeks.length > 0 ? <WeekBars muscle={muscle} weeks={weeks} /> : null}

      {suggestions.length > 0 ? <Suggestions muscle={muscle} items={suggestions} /> : null}
    </Card>
  )
}

/** The weekly range as a band on a 0…(max × 1.5) scale, with a marker at this week's sets. */
function TargetBar({ muscle, weeklySets }: { muscle: Muscle; weeklySets: number }) {
  const { min, max } = WEEKLY_TARGETS[muscle]
  const scale = max * 1.5
  const at = (value: number) => `${Math.min(100, (value / scale) * 100)}%` as const
  return (
    <View style={{ gap: 2 }}>
      <View style={styles.track}>
        <View style={[styles.band, { left: at(min), width: at(max - min) }]} />
        <View style={[styles.marker, { left: at(weeklySets), backgroundColor: zoneColor(zoneOf(muscle, weeklySets)) }]} />
      </View>
      <View style={styles.row}>
        <Text style={styles.scale}>0</Text>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }} />
        <Text style={styles.scale}>Hedef {min}–{max} set/hafta</Text>
      </View>
    </View>
  )
}

/** One bar per week, the weekly range shaded behind them; the current week (last) counts so far. */
function WeekBars({ muscle, weeks }: { muscle: Muscle; weeks: MuscleWeeks['weeks'] }) {
  const { min, max } = WEEKLY_TARGETS[muscle]
  const values = weeks.map((week) => week.sets[muscle] ?? 0)
  const top = Math.max(max * 1.2, ...values)
  const height = 72
  const y = (value: number) => (value / top) * height
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.heading}>{upper(`Son ${weeks.length} hafta`)}</Text>
      <View style={[styles.chart, { height }]} accessibilityLabel={`Son ${weeks.length} haftada ${muscleLabel(muscle)} setleri: ${values.map((value) => setsText(value)).join(', ')}`}>
        <View style={[styles.chartBand, { bottom: y(min), height: y(max) - y(min) }]} />
        {values.map((value, index) => (
          <View key={weeks[index].from} style={styles.barSlot}>
            <View style={[styles.bar, { height: Math.max(value > 0 ? 3 : 0, y(value)), backgroundColor: zoneColor(zoneOf(muscle, value)), opacity: index === values.length - 1 ? 0.6 : 1 }]} />
          </View>
        ))}
      </View>
      <View style={styles.row}>
        <Text style={styles.scale}>{shortDate(weeks[0].from)}</Text>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }} />
        <Text style={styles.scale}>bu hafta {setsText(values[values.length - 1])} set</Text>
      </View>
    </View>
  )
}

function Suggestions({ muscle, items }: { muscle: Muscle; items: ExerciseForMuscle[] }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.heading}>{upper(`${muscleLabel(muscle)} için hareketler`)}</Text>
      {items.map((item) => (
        <View key={item.exercise.id} style={styles.row}>
          <Text style={styles.exercise} numberOfLines={1}>{item.exercise.name}</Text>
          <Text style={styles.muted}>%{item.share}{item.focus ? ' · odak' : ''}</Text>
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => router.push('/programlarim')} style={styles.link}>
        <Text style={styles.linkText}>Kendi programına ekle ›</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  name: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  zone: { fontSize: 13, fontWeight: '800' },
  big: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  heading: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  exercise: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, backgroundColor: 'rgba(63, 185, 107, 0.35)' },
  marker: { position: 'absolute', top: 0, bottom: 0, width: 4, marginLeft: -2, borderRadius: 2 },
  scale: { color: colors.textMuted, fontSize: 11 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  chartBand: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(63, 185, 107, 0.14)' },
  barSlot: { flex: 1, flexBasis: 0, minWidth: 0, justifyContent: 'flex-end', height: '100%' },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  link: { paddingVertical: space.xs },
  linkText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
})
