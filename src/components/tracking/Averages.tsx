import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { monthAverages } from '@/lib/checks'
import { DISPLAY } from '@/lib/fonts'
import { decimalText } from '@/lib/tracking'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import type { CheckIn } from '@/types/checkIn'

/** The weekly scores as the last month's averages, 1–5, for the member and for the coach. */
export function CheckInAverages({ checkIns }: { checkIns: readonly CheckIn[] }) {
  const averages = monthAverages(checkIns, todayIso())
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text style={styles.title}>{upper('Son 1 ayın ortalaması')}</Text>
        <Text style={styles.muted}>{averages ? `${averages.weeks} haftanın puanları, 1–5 arası` : 'Son 1 ayda haftalık takip girilmedi.'}</Text>
      </View>
      {averages ? (
        <View style={styles.grid}>
          {averages.scales.map((scale) => (
            <View key={scale.key} style={styles.cell} accessible accessibilityLabel={`${scale.label} ortalaması 5 üzerinden ${decimalText(scale.average)}`}>
              <View style={styles.row}>
                <Text style={styles.label}>{scale.label}</Text>
                <Text style={styles.value}>{decimalText(scale.average)}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${((scale.average - 1) / 4) * 100}%` }]} />
              </View>
              <View style={styles.row}>
                <Text style={styles.end}>1 {scale.low}</Text>
                <Text style={styles.end}>5 {scale.high}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  muted: { color: colors.textMuted, fontSize: 15 },
  grid: { gap: space.md },
  cell: { gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  value: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '800' },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill, backgroundColor: colors.action },
  end: { color: colors.textMuted, fontSize: 13 },
})
