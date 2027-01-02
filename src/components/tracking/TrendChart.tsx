import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { DISPLAY } from '@/lib/fonts'
import { decimalText } from '@/lib/tracking'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { changeText, layoutTrend, type TrendSeries } from '@/lib/trend'

const HEIGHT = 150
const DOT = 8

/**
 * A line chart of one measure at a time, with chips to switch between the measures the member entered. Drawn with
 * plain views (a rotated bar per segment), so it needs no chart library and looks the same on the phone and the web.
 */
export function TrendChart({ title, series }: { title: string; series: readonly TrendSeries[] }) {
  const [key, setKey] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const active = series.find((item) => item.key === key) ?? series[0]
  if (!active) return null

  const layout = layoutTrend(active.points)
  const last = active.points[active.points.length - 1]
  const change = changeText(active.points.slice(-12), active.unit)
  const at = (point: { x: number; y: number }) => ({ left: point.x * width, top: point.y * HEIGHT })

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.head}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
          <Text style={styles.title}>{upper(title)}</Text>
          <Text style={styles.value}>
            {decimalText(last.value)} {active.unit}
            {change ? <Text style={styles.change}>  {change}</Text> : null}
          </Text>
        </View>
      </View>

      {series.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {series.map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: item.key === active.key }}
              onPress={() => setKey(item.key)}
              style={[styles.chip, item.key === active.key && styles.chipOn]}
            >
              <Text style={[styles.chipText, item.key === active.key && styles.chipTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View
        style={styles.plot}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessibilityLabel={`${active.label}: ${active.points.slice(-12).map((point) => `${point.label} ${decimalText(point.value)}`).join(', ')}`}
      >
        <Text style={[styles.axis, { top: 0 }]}>{decimalText(Math.round(layout.max * 10) / 10)}</Text>
        <Text style={[styles.axis, { bottom: 0 }]}>{decimalText(Math.round(layout.min * 10) / 10)}</Text>
        {width > 0
          ? layout.points.slice(1).map((point, index) => {
              const from = at(layout.points[index])
              const to = at(point)
              const dx = to.left - from.left
              const dy = to.top - from.top
              const length = Math.sqrt(dx * dx + dy * dy)
              return (
                <View
                  key={`line-${point.label}-${index}`}
                  style={[
                    styles.segment,
                    {
                      width: length,
                      left: (from.left + to.left) / 2 - length / 2,
                      top: (from.top + to.top) / 2 - 1,
                      transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                    },
                  ]}
                />
              )
            })
          : null}
        {width > 0
          ? layout.points.map((point, index) => (
              <View
                key={`dot-${point.label}-${index}`}
                style={[styles.dot, index === layout.points.length - 1 && styles.dotLast, { left: at(point).left - DOT / 2, top: at(point).top - DOT / 2 }]}
              />
            ))
          : null}
      </View>

      <View style={styles.labels}>
        <Text style={styles.axisLabel}>{layout.points[0].label}</Text>
        {layout.points.length > 1 ? <Text style={styles.axisLabel}>{layout.points[layout.points.length - 1].label}</Text> : null}
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  title: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  value: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '800' },
  change: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  chips: { gap: space.xs },
  chip: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh },
  chipOn: { backgroundColor: colors.textPrimary, borderWidth: 1, borderColor: colors.textPrimary },
  chipText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  chipTextOn: { color: colors.canvas },
  plot: { height: HEIGHT, marginHorizontal: DOT / 2, borderBottomWidth: 1, borderBottomColor: colors.border },
  axis: { position: 'absolute', right: 0, color: colors.textMuted, fontSize: 13 },
  segment: { position: 'absolute', height: 2, borderRadius: 1, backgroundColor: colors.textPrimary },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.primary },
  dotLast: { backgroundColor: colors.action },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  axisLabel: { color: colors.textMuted, fontSize: 13 },
})
