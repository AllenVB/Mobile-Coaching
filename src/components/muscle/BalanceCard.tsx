import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { setsText } from '@/lib/muscleMap'
import { balances } from '@/lib/muscleVolume'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { Muscle } from '@/types/training'

const OFF = '#f08a3c'
const EVEN = '#3fb96b'

/** Push vs pull, quads vs hamstrings, front vs back: each pair as a split bar with a line on what falls behind. */
export function BalanceCard({ sets }: { sets: (muscle: Muscle) => number }) {
  const pairs = balances(sets)
  if (pairs.every((pair) => pair.verdict === 'empty')) return null
  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.heading}>{upper('Denge')}</Text>
      {pairs.map((pair) => {
        const total = pair.left.sets + pair.right.sets
        const leftShare = total > 0 ? pair.left.sets / total : 0.5
        const tone = pair.verdict === 'balanced' ? EVEN : pair.verdict === 'empty' ? colors.textMuted : OFF
        return (
          <View key={pair.key} style={{ gap: space.xs }}>
            <View style={styles.row}>
              <Text style={styles.title}>{pair.title}</Text>
              <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }} />
              <Text style={[styles.value, { color: tone }]}>
                {setsText(Math.round(pair.left.sets * 10) / 10)} / {setsText(Math.round(pair.right.sets * 10) / 10)}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={{ flex: leftShare, flexBasis: 0, minWidth: 0, backgroundColor: pair.verdict === 'right' ? colors.surfaceHigh : tone }} />
              <View style={styles.middle} />
              <View style={{ flex: 1 - leftShare, flexBasis: 0, minWidth: 0, backgroundColor: pair.verdict === 'left' ? colors.surfaceHigh : tone }} />
            </View>
            <View style={styles.row}>
              <Text style={styles.side}>{pair.left.label}</Text>
              <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }} />
              <Text style={styles.side}>{pair.right.label}</Text>
            </View>
            {pair.verdict !== 'balanced' ? <Text style={styles.text}>{pair.text}</Text> : null}
          </View>
        )
      })}
      <Text style={styles.note}>İki taraf arasında 1,5 kattan büyük fark uyarı sayılır; eşit yakın çalışma duruş ve eklem sağlığı için önerilir.</Text>
    </Card>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  value: { fontSize: 13, fontWeight: '800' },
  track: { flexDirection: 'row', height: 8, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceHigh },
  middle: { width: 2, backgroundColor: colors.canvas },
  side: { color: colors.textMuted, fontSize: 11 },
  text: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  note: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
})
