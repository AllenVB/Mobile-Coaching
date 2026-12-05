import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { MuscleBody } from '@/components/muscle/MuscleBody'
import { Body, Card, ErrorText, Loading, Segmented } from '@/components/ui'
import { LOAD_STOPS, MUSCLE_TONE, loadColor, loadRatios, rankMuscles, setsText, type MuscleRank } from '@/lib/muscleMap'
import { useMuscleLoad } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { shortDate } from '@/lib/workout'
import { muscleLabel, type Muscle } from '@/types/training'

type Window = '7' | '30'

const WINDOWS: { value: Window; label: string }[] = [
  { value: '7', label: 'Son 7 gün' },
  { value: '30', label: 'Son 30 gün' },
]

/**
 * "Kas haritam": a 3D figure to turn, its muscles coloured by how hard the logged workouts of the last days worked
 * them — red the most, then orange and yellow, green the least; untouched muscles keep the anatomy tone. Counted on
 * the server as effective sets (a set is 1 for the exercise's main muscles, half for its helpers).
 */
export default function MuscleMap() {
  const [window, setWindow] = useState<Window>('7')
  const [selected, setSelected] = useState<Muscle | null>(null)
  const [turning, setTurning] = useState(false)
  const load = useMuscleLoad(Number(window))
  const ratios = useMemo(() => loadRatios(load.data), [load.data])
  const ranks = useMemo(() => rankMuscles(load.data), [load.data])
  const setsOf = (muscle: Muscle) => load.data?.muscles.find((entry) => entry.muscle === muscle)?.sets ?? 0

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} scrollEnabled={!turning}>
        <Segmented options={WINDOWS} value={window} onChange={setWindow} />

        <MuscleBody ratios={ratios} selected={selected} onSelect={setSelected} onTurning={setTurning} />
        <Legend />

        {load.isLoading ? <Loading /> : null}
        {load.isError ? <ErrorText>{load.error.message}</ErrorText> : null}
        {load.data === null ? <Body muted>Kas haritası çok yakında; sunucu güncellenince antrenmanların burada renklenecek.</Body> : null}

        {selected ? (
          <Card style={{ gap: space.xs }}>
            <View style={styles.row}>
              <View style={[styles.dot, { backgroundColor: loadColor(ratios.get(selected) ?? null) }]} />
              <Text style={styles.selectedName}>{muscleLabel(selected)}</Text>
            </View>
            <Body muted>
              {setsOf(selected) > 0
                ? `${setsText(setsOf(selected))} etkili set · ${window === '7' ? 'son 7 gün' : 'son 30 gün'}`
                : 'Bu dönemde çalışılmadı.'}
            </Body>
          </Card>
        ) : null}

        {load.data ? (
          <Card style={{ gap: space.md }}>
            <Text style={styles.summary}>
              {load.data.workouts > 0
                ? `${shortDate(load.data.from)} – ${shortDate(load.data.to)} · ${load.data.workouts} antrenman`
                : 'Bu dönemde kayıtlı antrenman yok. Antrenmanını kaydettikçe kasların renklenir.'}
            </Text>
            {ranks.most.length > 0 ? <RankList title="En çok çalışan" items={ranks.most} ratios={ratios} onPick={setSelected} /> : null}
            {ranks.least.length > 0 ? <RankList title="Geride kalan" items={ranks.least} ratios={ratios} onPick={setSelected} /> : null}
          </Card>
        ) : null}

        <Text style={styles.credit}>
          3D kas modeli: Z-Anatomy (Gauthier Kervyn) ve BodyParts3D (DBCLS) temelli, Gymmetry için uyarlanmış; CC BY-SA 4.0.
          Bir set hareketin odak kasına 1 set, yardımcı kaslara payı oranında sayılır (göğüs %60, triceps %20 ise triceps üçte bir set).
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

function Legend() {
  return (
    <View style={{ gap: space.xs }}>
      <View style={styles.legendBar}>
        {LOAD_STOPS.map((stop) => (
          <View key={stop.color} style={{ flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: stop.color }} />
        ))}
      </View>
      <View style={styles.row}>
        <Text style={styles.legendText}>Az</Text>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }} />
        <Text style={styles.legendText}>Çok</Text>
      </View>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: MUSCLE_TONE }]} />
        <Text style={styles.legendText}>Çalışılmadı</Text>
      </View>
    </View>
  )
}

function RankList({ title, items, ratios, onPick }: {
  title: string
  items: MuscleRank[]
  ratios: Map<Muscle, number | null>
  onPick: (muscle: Muscle) => void
}) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.rankTitle}>{upper(title)}</Text>
      {items.map((item) => (
        <Text key={item.muscle} accessibilityRole="button" onPress={() => onPick(item.muscle)} style={styles.rankRow}>
          <Text style={{ color: loadColor(ratios.get(item.muscle) ?? null) }}>● </Text>
          {muscleLabel(item.muscle)}
          <Text style={styles.rankSets}>{item.sets > 0 ? `  ${setsText(item.sets)} set` : '  çalışılmadı'}</Text>
        </Text>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  selectedName: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  summary: { color: colors.textSecondary, fontSize: 13 },
  legendBar: { flexDirection: 'row', height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  legendText: { color: colors.textMuted, fontSize: 11 },
  rankTitle: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  rankRow: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', paddingVertical: 2 },
  rankSets: { color: colors.textMuted, fontWeight: '400', fontSize: 13 },
  credit: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
})
