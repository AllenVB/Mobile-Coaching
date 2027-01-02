import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Circle, Line, Polyline } from 'react-native-svg'

import { Text } from '@/components/Text'
import { Segmented } from '@/components/ui'
import { DISPLAY } from '@/lib/fonts'
import { daysBetween, labelledMarks, LIFT_RANGES, liftNote, liftSummary, pointsInRange, stepKg, type Lift, type LiftPoint, type LiftRange } from '@/lib/liftProgress'
import { colors, space } from '@/lib/theme'
import { kgText, shortDate } from '@/lib/workout'

const signed = (value: number) => (value === 0 ? '0' : `${value > 0 ? '+' : '−'}${kgText(Math.abs(value))}`)
const toneOf = (change: number) => (change > 0 ? colors.success : change < 0 ? colors.error : colors.textMuted)
/** "24 Ara 2026": the line can cross a new year. */
const dayText = (iso: string) => `${shortDate(iso)} ${iso.slice(0, 4)}`
/** Rows shown before "Tümünü göster". */
const ROWS = 8

/**
 * One exercise's progress: every past workout is a point at its estimated 1RM, joined into a line, with the weight
 * lifted as the note under each row. Shown to the member (Gelişim kayıtlarım) and to the coach (student's file).
 */
export function LiftProgress({ lift, today }: { lift: Lift; today: string }) {
  const [range, setRange] = useState<LiftRange>('0')
  const points = pointsInRange(lift.points, today, range)
  const summary = liftSummary(points)
  const latest = lift.points[lift.points.length - 1]
  return (
    <View style={{ gap: space.md }}>
      <Segmented options={[...LIFT_RANGES]} value={range} onChange={setRange} />
      {summary ? (
        <>
          <View style={{ gap: 2 }}>
            <Text style={styles.value}>
              1RM {points.length > 1 ? `${kgText(summary.first.estimatedOneRepMaxKg)} → ` : ''}
              {kgText(summary.last.estimatedOneRepMaxKg)} kg
              {points.length > 1 ? (
                <Text style={[styles.change, { color: toneOf(summary.change) }]}>
                  {'  '}
                  {signed(summary.change)} kg{summary.change !== 0 ? ` (%${Math.abs(summary.percent)})` : ''}
                </Text>
              ) : null}
            </Text>
            <Text style={styles.muted}>
              En yüksek {kgText(summary.highest.estimatedOneRepMaxKg)} kg · {points.length} antrenman
            </Text>
          </View>
          <LiftChart points={points} label={lift.name} />
          {points.length === 1 ? <Text style={styles.muted}>Bu dönemde tek kayıt var; bir sonraki antrenmanla noktalar birleşir.</Text> : null}
          <LiftRows key={range} points={points} />
        </>
      ) : (
        <Text style={styles.muted}>
          Bu dönemde kayıt yok. Son kayıt: {dayText(latest.on)}, 1RM {kgText(latest.estimatedOneRepMaxKg)} kg.
        </Text>
      )}
    </View>
  )
}

/** The points as rows, newest first: date, 1RM and the step from the workout before, with the weight used below. */
function LiftRows({ points }: { points: LiftPoint[] }) {
  const [all, setAll] = useState(false)
  const rows = points.map((point, index) => ({ point, change: index > 0 ? stepKg(points[index - 1], point) : null })).reverse()
  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.cell, styles.date]}>Tarih</Text>
        <Text style={styles.cell}>1RM</Text>
        <Text style={styles.cell}>Fark</Text>
      </View>
      {(all ? rows : rows.slice(0, ROWS)).map(({ point, change }) => {
        const note = liftNote(point)
        return (
          <View key={point.on} style={styles.line}>
            <View style={{ flexDirection: 'row' }}>
              <Text style={[styles.cell, styles.date, { color: colors.textSecondary }]}>{dayText(point.on)}</Text>
              <Text style={[styles.cell, { color: colors.textPrimary, fontWeight: '700' }]}>{kgText(point.estimatedOneRepMaxKg)} kg</Text>
              <Text style={[styles.cell, { color: toneOf(change ?? 0), fontWeight: '700' }]}>{change === null ? '' : signed(change)}</Text>
            </View>
            {note ? <Text style={styles.muted}>{note}</Text> : null}
          </View>
        )
      })}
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

/** The workouts on a real time axis, joined by one line, each point with its 1RM where there is room for it. */
function LiftChart({ points, label }: { points: LiftPoint[]; label: string }) {
  const [width, setWidth] = useState(0)
  const first = points[0].on
  const span = Math.max(1, daysBetween(first, points[points.length - 1].on))
  const values = points.map((point) => point.estimatedOneRepMaxKg)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = (high - low || Math.max(high * 0.1, 1)) * 0.2
  const plotH = HEIGHT - TOP - BOTTOM
  const marks = points.map((point) => ({
    ...point,
    x: points.length === 1 ? width / 2 : SIDE + (daysBetween(first, point.on) / span) * (width - SIDE * 2),
    y: TOP + plotH - ((point.estimatedOneRepMaxKg - (low - pad)) / (high - low + pad * 2)) * plotH,
  }))
  const xs = marks.map((mark) => mark.x)
  const valued = labelledMarks(xs, 34)
  const dated = labelledMarks(xs, 48)

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${label} 1RM grafiği: ${points.map((point) => `${shortDate(point.on)} ${kgText(point.estimatedOneRepMaxKg)} kg`).join(', ')}`}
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
                {kgText(mark.estimatedOneRepMaxKg)}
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
  muted: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  value: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '800' },
  change: { fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', paddingVertical: 7 },
  line: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 8, gap: 2 },
  cell: { flex: 1, flexBasis: 0, minWidth: 0, textAlign: 'right', color: colors.textMuted, fontSize: 13 },
  date: { flex: 1.5, textAlign: 'left' },
  more: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  mark: { position: 'absolute', width: LABEL, textAlign: 'center', fontSize: 13, lineHeight: 14 },
})
