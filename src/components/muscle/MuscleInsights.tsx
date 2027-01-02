import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { BalanceCard } from '@/components/muscle/BalanceCard'
import { MuscleBody } from '@/components/muscle/MuscleBody'
import { MuscleDetail } from '@/components/muscle/MuscleDetail'
import { Body, Card, ErrorText, Loading, Segmented } from '@/components/ui'
import { LOAD_STOPS, MUSCLE_TONE, loadColor, loadRatios, setsText } from '@/lib/muscleMap'
import { NO_EXTRA_BENEFIT, ZONES, perWeek, weekSummary, zoneColor, zoneLabel, zoneOf } from '@/lib/muscleVolume'
import { useCatalogue } from '@/lib/ownPlanQueries'
import { useMuscleLoad, useMuscleWeeks } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { shortDate, todayIso } from '@/lib/workout'
import { muscleLabel, type Muscle } from '@/types/training'

type Window = '7' | '30'
type Mode = 'hedef' | 'isi'

const WINDOWS: { value: Window; label: string }[] = [
  { value: '7', label: 'Son 7 gün' },
  { value: '30', label: 'Son 30 gün' },
]

const MODES: { value: Mode; label: string }[] = [
  { value: 'hedef', label: 'Haftalık hedef' },
  { value: 'isi', label: 'Isı' },
]

const WEEKS = 8

/**
 * The muscle map with everything around it: the 3D figure coloured by weekly target zone or by relative load, the
 * tapped muscle's detail (range, last worked, exercises, last weeks, suggestions), a summary, push/pull balance and how
 * it is counted. The member's own (`memberId` left out) or, for the coach, a student's.
 */
export function MuscleInsights({ memberId, onTurning }: { memberId?: string; onTurning?: (turning: boolean) => void }) {
  const [window, setWindow] = useState<Window>('7')
  const [mode, setMode] = useState<Mode>('hedef')
  const [selected, setSelected] = useState<Muscle | null>(null)
  const [explain, setExplain] = useState(false)
  const days = Number(window)
  const load = useMuscleLoad(days, memberId)
  const weeks = useMuscleWeeks(WEEKS, memberId)
  const catalogue = useCatalogue()
  const today = todayIso()

  const entryOf = (muscle: Muscle) => load.data?.muscles.find((entry) => entry.muscle === muscle)
  const setsOf = (muscle: Muscle) => entryOf(muscle)?.sets ?? 0
  const weeklyOf = (muscle: Muscle) => perWeek(setsOf(muscle), days)

  const tints = useMemo(() => {
    const ratios = loadRatios(load.data)
    const map = new Map<Muscle, string>()
    for (const entry of load.data?.muscles ?? []) {
      if (entry.sets <= 0) continue
      map.set(entry.muscle, mode === 'isi' ? loadColor(ratios.get(entry.muscle) ?? null) : zoneColor(zoneOf(entry.muscle, perWeek(entry.sets, days))))
    }
    return map
  }, [load.data, mode, days])

  const summary = load.data ? weekSummary(weeklyOf) : null
  const windowLabel = window === '7' ? 'son 7 gün' : 'son 30 gün'

  return (
    <View style={{ gap: space.md }}>
      <Segmented options={WINDOWS} value={window} onChange={setWindow} />
      <Segmented options={MODES} value={mode} onChange={setMode} />

      <MuscleBody tints={tints} selected={selected} onSelect={setSelected} onTurning={onTurning} />
      {mode === 'hedef' ? <ZoneLegend monthly={window === '30'} /> : <HeatLegend />}

      {load.isLoading ? <Loading /> : null}
      {load.isError ? <ErrorText>{load.error.message}</ErrorText> : null}
      {load.data === null ? <Body muted>Kas haritası çok yakında; sunucu güncellenince antrenmanlar burada renklenecek.</Body> : null}

      {selected && load.data ? (
        <MuscleDetail
          muscle={selected}
          sets={setsOf(selected)}
          weeklySets={weeklyOf(selected)}
          windowLabel={windowLabel}
          lastTrained={entryOf(selected)?.lastTrained}
          today={today}
          exercises={entryOf(selected)?.exercises}
          weeks={weeks.data?.weeks}
          catalogue={memberId ? undefined : catalogue.data}
        />
      ) : null}

      {load.data && summary ? (
        <Card style={{ gap: space.md }}>
          <Text style={styles.summary}>
            {load.data.workouts > 0
              ? `${shortDate(load.data.from)} – ${shortDate(load.data.to)} · ${load.data.workouts} antrenman${window === '30' ? ' · haftalık ortalamayla' : ''}`
              : 'Bu dönemde kayıtlı antrenman yok. Antrenman kaydettikçe kaslar renklenir.'}
          </Text>
          {load.data.workouts > 0 ? (
            <>
              <View style={styles.counts}>
                {(['target', 'maintain', 'low', 'high'] as const).map((zone) => (
                  <View key={zone} style={styles.count}>
                    <View style={[styles.countDot, { backgroundColor: zoneColor(zone) }]} />
                    <Text style={styles.countValue}>{summary.counts[zone]}</Text>
                    <Text style={styles.countLabel}>{zoneLabel(zone)}</Text>
                  </View>
                ))}
              </View>
              {summary.behind.length > 0 ? (
                <View style={{ gap: space.xs }}>
                  <Text style={styles.heading}>{upper('En çok geride kalan')}</Text>
                  {summary.behind.map((row) => (
                    <MuscleRow key={row.muscle} muscle={row.muscle} weekly={row.sets} onPick={setSelected} />
                  ))}
                </View>
              ) : (
                <Text style={styles.summary}>Bütün kaslar en azından hedefin alt sınırında. Harika.</Text>
              )}
              <View style={{ gap: space.xs }}>
                <Text style={styles.heading}>{upper('En çok çalışan')}</Text>
                {(load.data.muscles ?? []).filter((entry) => entry.sets > 0).slice(0, 3).map((entry) => (
                  <MuscleRow key={entry.muscle} muscle={entry.muscle} weekly={perWeek(entry.sets, days)} onPick={setSelected} />
                ))}
              </View>
            </>
          ) : null}
        </Card>
      ) : null}

      {load.data && load.data.workouts > 0 ? <BalanceCard sets={setsOf} /> : null}

      <Card style={{ gap: space.sm }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: explain }} onPress={() => setExplain(!explain)} style={styles.row}>
          <Text style={styles.explainTitle}>Nasıl hesaplanıyor?</Text>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }} />
          <Text style={styles.explainTitle}>{explain ? '−' : '+'}</Text>
        </Pressable>
        {explain ? (
          <View style={{ gap: space.sm }}>
            <Text style={styles.explain}>
              Her hareketin kasları yüzdeyle tanımlı (ör. bench press: göğüs %60 · ön omuz %20 · triceps %20). Tekrarı olan
              her set, en yüksek paylı kasa 1 set, diğerlerine payı oranında yazılır; bench'in 1 seti göğüse 1, triceps'e üçte
              bir set eder. Bu "kesirli set" sayımı, hacim ile kas gelişimi arasındaki ilişkiyi en iyi açıklayan yöntem
              bulunmuştur.
            </Text>
            <Text style={styles.explain}>
              Hedef aralıkları (çoğu kas için haftada 10–20 etkili set) araştırmalardaki ortalamalardan gelen başlangıç
              değerleridir; herkes farklı yanıt verir. Haftada ~{NO_EXTRA_BENEFIT} setin üstünde ek fayda görülmemiş. Ön omuz,
              trapez ve ön kol gibi bileşik hareketlerin zaten çalıştırdığı kaslarda alt sınır daha düşüktür.
            </Text>
            <Text style={styles.sources}>
              Kaynaklar: Pelland ve ark. (2024), direnç antrenmanında doz-yanıt meta-regresyonu; Schoenfeld, Ogborn ve Krieger
              (2017), haftalık set sayısı ve kas hipertrofisi meta-analizi.
            </Text>
          </View>
        ) : null}
      </Card>

      <Text style={styles.credit}>
        3D kas modeli: Z-Anatomy (Gauthier Kervyn) ve BodyParts3D (DBCLS) temelli, Gymmetry için uyarlanmış; CC BY-SA 4.0.
      </Text>
    </View>
  )
}

function MuscleRow({ muscle, weekly, onPick }: { muscle: Muscle; weekly: number; onPick: (muscle: Muscle) => void }) {
  const zone = zoneOf(muscle, weekly)
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${muscleLabel(muscle)} ayrıntısı`} onPress={() => onPick(muscle)} style={styles.row}>
      <View style={[styles.dot, { backgroundColor: zoneColor(zone) }]} />
      <Text style={styles.rowName}>{muscleLabel(muscle)}</Text>
      <Text style={styles.rowSets}>
        {weekly > 0 ? `${setsText(Math.round(weekly * 10) / 10)} set/hafta · ${zoneLabel(zone).toLocaleLowerCase('tr-TR')}` : 'çalışılmadı'}
      </Text>
    </Pressable>
  )
}

function ZoneLegend({ monthly }: { monthly: boolean }) {
  return (
    <View style={{ gap: space.xs }}>
      <View style={styles.legendWrap}>
        {ZONES.map((entry) => (
          <View key={entry.zone} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: entry.color }]} />
            <Text style={styles.legendText}>{entry.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.legendText}>
        Kas başına haftalık etkili set, kasın hedef aralığına göre{monthly ? ' (30 günün haftalık ortalaması)' : ''}.
      </Text>
    </View>
  )
}

function HeatLegend() {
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
        <Text style={styles.legendText}>Çok (en çok çalışan kasa göre)</Text>
      </View>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: MUSCLE_TONE }]} />
        <Text style={styles.legendText}>Çalışılmadı</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  summary: { color: colors.textSecondary, fontSize: 15 },
  heading: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  counts: { flexDirection: 'row', gap: space.sm },
  count: { flex: 1, flexBasis: 0, minWidth: 0, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  countDot: { width: 10, height: 10, borderRadius: 5 },
  countValue: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  countLabel: { color: colors.textMuted, fontSize: 13 },
  rowName: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 15, fontWeight: '600', paddingVertical: 2 },
  rowSets: { color: colors.textMuted, fontSize: 15 },
  legendWrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  legendBar: { flexDirection: 'row', height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  legendText: { color: colors.textMuted, fontSize: 13 },
  explainTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  explain: { color: colors.textSecondary, fontSize: 15, lineHeight: 19 },
  sources: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  credit: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
})
