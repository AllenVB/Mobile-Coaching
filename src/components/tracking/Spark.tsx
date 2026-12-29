import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg'

import { sparkMarks } from '@/lib/strength'
import type { LiftCard } from '@/lib/strength'
import { colors, radius } from '@/lib/theme'

const HEIGHT = 44

/**
 * One exercise as a small line over the two stretches being compared: the later one on a lighter ground, the best of
 * the earlier one as a dashed line, so a line ending above it has gone up. The figures are written beside it.
 */
export function Spark({ card, today, days }: { card: LiftCard; today: string; days: number }) {
  const [width, setWidth] = useState(0)
  const { marks, previousY, recentX } = sparkMarks(card, { today, days, width, height: HEIGHT })
  return (
    <View style={styles.box} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          <Rect x={recentX} y={0} width={Math.max(0, width - recentX)} height={HEIGHT} fill={colors.surfaceHigh} />
          {previousY === null ? null : <Line x1={0} x2={width} y1={previousY} y2={previousY} stroke={colors.textMuted} strokeWidth={1} strokeDasharray="3 3" />}
          {marks.length > 1 ? (
            <Polyline points={marks.map(({ x, y }) => `${x},${y}`).join(' ')} fill="none" stroke={colors.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          ) : null}
          {marks.length > 0 ? <Circle cx={marks[marks.length - 1].x} cy={marks[marks.length - 1].y} r={4} fill={colors.primary} stroke={colors.surface} strokeWidth={2} /> : null}
        </Svg>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flex: 1, flexBasis: 0, minWidth: 0, height: HEIGHT, borderRadius: radius.sm, overflow: 'hidden' },
})
