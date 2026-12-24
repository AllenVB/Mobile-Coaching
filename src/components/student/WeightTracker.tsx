import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Circle, Line, Polyline } from 'react-native-svg'

import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { Card, Segmented } from '@/components/ui'
import { DISPLAY } from '@/lib/fonts'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import {
  daysBetween,
  labelledMarks,
  pointsInRange,
  trackedDays,
  WEIGHT_RANGES,
  weightSummary,
  type TrackedExercise,
  type WeightPoint,
  type WeightRange,
} from '@/lib/weightTracking'
import { kgText, shortDate } from '@/lib/workout'
import type { WorkoutLog } from '@/types/training'

const signed = (value: number) => (value === 0 ? '0' : `${value > 0 ? '+' : '−'}${kgText(Math.abs(value))}`)
const toneOf = (change: number) => (change > 0 ? colors.success : change < 0 ? colors.error : colors.textMuted)
const RANGE_TABS = WEIGHT_RANGES.map((months) => ({ value: String(months), label: `${months} ay` }))
/** Rows shown before "Tümünü göster". */
const ROWS = 8

/**
 * "Ağırlık takibi" (website: WeightTracker): pick a training day, then one of its exercises, and see the weight move
 * over the last 1, 3 or 6 months. Each workout is one point (its heaviest set), joined, with the same figures below.
 */
export function WeightTracker({ logs, today }: { logs: readonly WorkoutLog[]; today: string }) {
  const days = useMemo(() => trackedDays(logs), [logs])
  const [dayKey, setDayKey] = useState<string | null>(null)
  const [exerciseKey, setExerciseKey] = useState<string | null>(null)
  const [range, setRange] = useState<WeightRange>(3)
  const day = days.find((entry) => entry.key === dayKey) ?? days[0]
  if (!day) return null

  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.heading}>{upper('Ağırlık takibi')}</Text>
      <Text style={styles.muted}>Antrenman gününü seç, harekete dokun. Her nokta o antrenmanın en ağır setidir.</Text>
      <Chips label="Antrenman günü" options={days.map((entry) => ({ value: entry.key, label: entry.name }))} value={day.key} onChange={setDayKey} />
      {day.exercises.map((exercise) => {
        const open = exercise.key === exerciseKey
        const last = exercise.points[exercise.points.length - 1]
        return (
          <View key={exercise.key} style={[styles.exercise, open && { borderColor: colors.primary }]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExerciseKey(open ? null : exercise.key)} style={styles.head}>
              <Text style={styles.name}>{exercise.name}</Text>
              <Text style={styles.muted}>{last ? `Son ${kgText(last.weightKg)} kg` : 'Kilo yok'}</Text>
              <Text style={{ color: colors.primary }}>{open ? '▴' : '▾'}</Text>
            </Pressable>
            {open ? <ExerciseWeights exercise={exercise} today={today} range={range} onRange={setRange} /> : null}
          </View>
        )
      })}
    </Card>
  )
}

function ExerciseWeights({ exercise, today, range, onRange }: { exercise: TrackedExercise; today: string; range: WeightRange; onRange: (range: WeightRange) => void }) {
  const points = pointsInRange(exercise.points, today, range)
  const summary = weightSummary(points)
  const latest = exercise.points[exercise.points.length - 1]
  if (!latest) return <Text style={[styles.muted, styles.body]}>Bu harekette ağırlık girilmemiş; çizilecek kilo yok.</Text>
  return (
    <View style={styles.body}>
      <Segmented options={RANGE_TABS} value={String(range)} onChange={(value) => onRange(Number(value) as WeightRange)} />
      {summary ? (
        <>
          <View style={{ gap: 2 }}>
            <Text style={styles.value}>
              {points.length > 1 ? `${kgText(summary.first.weightKg)} → ` : ''}
              {kgText(summary.last.weightKg)} kg
              {points.length > 1 ? (
                <Text style={[styles.change, { color: toneOf(summary.change) }]}>
                  {'  '}
                  {signed(summary.change)} kg{summary.change !== 0 ? ` (%${Math.abs(summary.percent)})` : ''}
                </Text>
              ) : null}
            </Text>
            <Text style={styles.muted}>
              En ağır {kgText(summary.highest.weightKg)} kg · {points.length} antrenman
            </Text>
          </View>
          <WeightChart points={points} label={exercise.name} />
          {points.length === 1 ? <Text style={styles.muted}>Bu dönemde tek kayıt var; bir sonraki antrenmanla noktalar birleşir.</Text> : null}
          <WeightTable key={range} points={points} />
        </>
      ) : (
        <Text style={styles.muted}>
          Son {range} ayda ağırlık kaydı yok. Son kayıt: {dayText(latest.on)}, {kgText(latest.weightKg)} kg.
        </Text>
      )}
    </View>
  )
}

/** "24 Ara 2026": six months can cross a new year. */
const dayText = (iso: string) => `${shortDate(iso)} ${iso.slice(0, 4)}`

/** The points as rows, newest first, each with its step from the workout before. */
function WeightTable({ points }: { points: WeightPoint[] }) {
  const [all, setAll] = useState(false)
  const rows = points
    .map((point, index) => ({ point, change: index > 0 ? Math.round((point.weightKg - points[index - 1].weightKg) * 100) / 100 : null }))
    .reverse()
  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.cell, styles.date]}>Tarih</Text>
        <Text style={styles.cell}>Ağırlık</Text>
        <Text style={styles.cell}>Tekrar</Text>
        <Text style={styles.cell}>Fark</Text>
      </View>
      {(all ? rows : rows.slice(0, ROWS)).map(({ point, change }) => (
        <View key={point.on} style={[styles.row, styles.line]}>
          <Text style={[styles.cell, styles.date, { color: colors.textSecondary }]}>{dayText(point.on)}</Text>
          <Text style={[styles.cell, { color: colors.textPrimary, fontWeight: '700' }]}>{kgText(point.weightKg)} kg</Text>
          <Text style={[styles.cell, { color: colors.textSecondary }]}>{point.reps}</Text>
          <Text style={[styles.cell, { color: toneOf(change ?? 0), fontWeight: '700' }]}>{change === null ? '' : signed(change)}</Text>
        </View>
      ))}
      {rows.length > ROWS ? (
        <Pressable accessibilityRole="button" hitSlop={6} onPress={() => setAll(!all)} style={{ paddingTop: space.sm }}>
          <Text style={styles.more}>{all ? 'Daha az göster' : `Tümünü göster (${rows.length})`}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const HEIGHT = 180
const SIDE = 20
const TOP = 28
const BOTTOM = 26
/** Width of a label's box, centred on its point. */
const LABEL = 56

/** The workouts on a real time axis, joined by one line, each point with its weight where there is room for it. */
function WeightChart({ points, label }: { points: WeightPoint[]; label: string }) {
  const [width, setWidth] = useState(0)
  const first = points[0].on
  const span = Math.max(1, daysBetween(first, points[points.length - 1].on))
  const values = points.map((point) => point.weightKg)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = (high - low || Math.max(high * 0.1, 1)) * 0.2
  const plotH = HEIGHT - TOP - BOTTOM
  const marks = points.map((point) => ({
    ...point,
    x: points.length === 1 ? width / 2 : SIDE + (daysBetween(first, point.on) / span) * (width - SIDE * 2),
    y: TOP + plotH - ((point.weightKg - (low - pad)) / (high - low + pad * 2)) * plotH,
  }))
  const xs = marks.map((mark) => mark.x)
  const valued = labelledMarks(xs, 34)
  const dated = labelledMarks(xs, 48)

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${label} ağırlık grafiği: ${points.map((point) => `${shortDate(point.on)} ${kgText(point.weightKg)} kg`).join(', ')}`}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ height: HEIGHT }}
    >
      {width > 0 ? (
        <>
          <Svg width={width} height={HEIGHT}>
            <Line x1={0} x2={width} y1={HEIGHT - BOTTOM} y2={HEIGHT - BOTTOM} stroke={colors.border} strokeWidth={1} />
            {marks.length > 1 ? (
              <Polyline points={marks.map((mark) => `${mark.x},${mark.y}`).join(' ')} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            ) : null}
            {marks.map((mark) => (
              <Circle key={mark.on} cx={mark.x} cy={mark.y} r={marks.length > 30 ? 2.5 : 4} fill={colors.primary} />
            ))}
          </Svg>
          {marks.map((mark, index) =>
            valued.has(index) ? (
              <Text key={`v-${mark.on}`} style={[styles.mark, { left: mark.x - LABEL / 2, top: mark.y - 22, color: colors.textPrimary, fontWeight: '700' }]}>
                {kgText(mark.weightKg)}
              </Text>
            ) : null,
          )}
          {marks.map((mark, index) =>
            dated.has(index) ? (
              <Text key={`d-${mark.on}`} style={[styles.mark, { left: mark.x - LABEL / 2, top: HEIGHT - BOTTOM + 6, color: colors.textMuted }]}>
                {shortDate(mark.on)}
              </Text>
            ) : null,
          )}
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  muted: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  exercise: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceHigh },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.sm },
  name: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  body: { gap: space.md, padding: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  value: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '800' },
  change: { fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row', paddingVertical: 7 },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  cell: { flex: 1, flexBasis: 0, minWidth: 0, textAlign: 'right', color: colors.textMuted, fontSize: 12 },
  date: { flex: 1.5, textAlign: 'left' },
  more: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  mark: { position: 'absolute', width: LABEL, textAlign: 'center', fontSize: 11, lineHeight: 14 },
})
