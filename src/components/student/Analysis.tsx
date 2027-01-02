import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { Muted } from '@/components/student/parts'
import { Text } from '@/components/Text'
import { TrendChart } from '@/components/tracking/TrendChart'
import { Card, ErrorText, Loading } from '@/components/ui'
import { analysisDate, betterFitText, correlationText, coverageStats, fixedOrDash, signedFixed, tdeeStats, type CoverageStat } from '@/lib/analysis'
import { useStudentAnalysis } from '@/lib/coachQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { TrendSeries } from '@/lib/trend'
import { PERIOD_LABELS, type BodyAnalysis, type WeeklyRow } from '@/types/caseStudy'

/** dd.mm from yyyy-mm-dd, under each chart point. */
const dayMark = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}`

/**
 * Trend weight, maintenance calories and how food relates to weight, from the student's own check-ins and food log
 * (website: MemberAnalysisTab → AnalysisReport). The student does not see it. Where the server could not give a number
 * it gave a reason, and the reason stands in the number's place.
 */
export function StudentAnalysis({ memberId }: { memberId: string }) {
  const analysis = useStudentAnalysis(memberId)
  if (analysis.isLoading) return <Loading />
  if (analysis.isError) return <ErrorText>Analiz yüklenemedi: {analysis.error.message}</ErrorText>
  if (!analysis.data) return null
  const data = analysis.data
  return (
    <>
      <Muted>
        Bu analiz öğrencinin girdiği ölçüm ve yemek kayıtlarından hesaplanır; öğrenci bunu görmez. Her sayı yalnızca kapsadığı tarih aralığı için
        geçerlidir; veri yetmediğinde sayı yerine nedeni yazılır. Kalori kaydı eksik günler olabileceğinden harcama tahmini yaklaşıktır.
      </Muted>
      <Block title="Bu analiz neyi kapsıyor" note="Kalori bulguları beslenme kaydının olduğu dönemle sınırlıdır; kilo ve çevre ölçümü bulguları tüm kaydı kapsar.">
        <Stats stats={coverageStats(data)} />
      </Block>
      {data.caveats.length > 0 ? (
        <Block title="Veriyle ilgili uyarılar">
          {data.caveats.map((caveat, index) => (
            <Text key={index} style={styles.body}>
              • {caveat}
            </Text>
          ))}
        </Block>
      ) : null}
      <WeightBlock data={data} />
      <PeriodsBlock data={data} />
      <TdeeBlock data={data} />
      <RelationBlock data={data} />
      <BucketBlock data={data} />
      {data.weeklyRows.length > 0 ? <WeeklyTable rows={data.weeklyRows} /> : null}
      <SodiumBlock data={data} />
      <CompositionBlock data={data} />
    </>
  )
}

function WeightBlock({ data }: { data: BodyAnalysis }) {
  const series: TrendSeries[] = [
    { key: 'trend', label: 'Trend', unit: 'kg', points: data.dailySeries.flatMap((p) => (p.trendWeightKg === null ? [] : [{ label: dayMark(p.date), value: p.trendWeightKg }])) },
    { key: 'scale', label: 'Tartı', unit: 'kg', points: data.dailySeries.flatMap((p) => (p.weightKg === null ? [] : [{ label: dayMark(p.date), value: p.weightKg }])) },
    { key: 'waist', label: 'Bel', unit: 'cm', points: data.dailySeries.flatMap((p) => (p.waistCm === null ? [] : [{ label: dayMark(p.date), value: p.waistCm }])) },
  ].filter((item) => item.points.length > 0)
  if (series.length === 0) return null
  return (
    <View style={{ gap: space.xs }}>
      <TrendChart title="Kilo ve trend" series={series} />
      <Muted>Trend, tartıların ölçüm arası gün farkına göre yumuşatılmış hâlidir; haftada bir tartılan dönemde noktalara yakın seyreder.</Muted>
    </View>
  )
}

function PeriodsBlock({ data }: { data: BodyAnalysis }) {
  if (data.longTermPeriods.length === 0) return null
  return (
    <Block title="Dönemler" note="Uzun kaydın tek yöne giden parçaları. Kalori verisi gerekmediği için tüm geçmişi kapsar.">
      {data.longTermPeriods.map((period) => (
        <View key={`${period.start}-${period.end}`} style={styles.line}>
          <View style={styles.lineTop}>
            <Text style={styles.title}>{PERIOD_LABELS[period.label]}</Text>
            <Text style={styles.value}>{signedFixed(period.weightChangeKg, 1)} kg</Text>
          </View>
          <Text style={styles.small}>
            {analysisDate(period.start)} – {analysisDate(period.end)}
            {period.waistChangeCm === null ? '' : ` · bel ${signedFixed(period.waistChangeCm, 1)} cm`}
            {period.waistPerKg === null ? '' : ` · ${signedFixed(period.waistPerKg, 2)} cm/kg`}
          </Text>
        </View>
      ))}
      <Muted>Bel / kilo oranı, alınan ya da verilen kilonun neyden oluştuğuna dair kaba bir göstergedir; ölçüm hatası payı yüksektir.</Muted>
    </Block>
  )
}

function TdeeBlock({ data }: { data: BodyAnalysis }) {
  const stats = tdeeStats(data.tdeeWindows)
  return (
    <Block title="Bakım kalorisi (TDEE)" note="Her pencere: ortalama alım − (trend kilo değişimi × 7700 / gün). Bakım kalorisi kütle ve aktiviteyle kaydığı için kayan pencereler.">
      {stats ? (
        <>
          <Stats stats={stats} />
          {data.tdeeWindows.length > 1 ? (
            <TrendChart
              title="Tahmini bakım kalorisi"
              series={[{ key: 'tdee', label: 'TDEE', unit: 'kcal', points: data.tdeeWindows.map((w) => ({ label: dayMark(w.windowEnd), value: Math.round(w.estimatedTdee) })) }]}
            />
          ) : null}
          <Muted>Pencereler arasındaki yayılım tahminin kendi hata payıdır; tek bir rakam olarak okunmamalı.</Muted>
        </>
      ) : (
        <Absent reason="Bakım kalorisi hesaplanamadı: aynı döneme denk gelen kalori kaydı ve kilo ölçümü yeterli değil." />
      )}
    </Block>
  )
}

function RelationBlock({ data }: { data: BodyAnalysis }) {
  const lag = data.lagFinding
  const matched = data.weeklyRows.filter((row) => row.avgCalories !== null && row.trendWeightDelta !== null).length
  return (
    <Block title="Kalori ve kilo değişimi" note="Haftalık ortalama alım, o haftanın trend kilo değişimine karşı.">
      {matched === 0 ? (
        <Absent reason="Eşleşen haftalık veri yok: kalori kaydı ile kilo ölçümü aynı haftalara denk gelmiyor." />
      ) : (
        <>
          <Stats
            stats={[
              { term: 'Aynı hafta', value: correlationText(lag.correlationSameWeek), hint: lag.sampleSize ? `${lag.sampleSize} hafta` : undefined },
              { term: 'Sonraki hafta', value: correlationText(lag.correlationNextWeek), hint: 'Alımın tartıya gecikmeli yansıması' },
              { term: 'Daha iyi uyan', value: betterFitText(lag.betterFit) },
            ]}
          />
          <Muted>{lag.note}</Muted>
        </>
      )}
    </Block>
  )
}

function BucketBlock({ data }: { data: BodyAnalysis }) {
  const buckets = data.calorieBuckets
  const flagged = buckets.filter((bucket) => bucket.gainedWithoutWaist)
  return (
    <Block title="Kalori aralıkları" note="Aralıklar bu kaydın kendi kalori dağılımından kesilir, hazır bir tablodan değil.">
      {buckets.length === 0 ? (
        <Absent reason="Kalori aralığı tablosu için yeterli hafta ya da yeterli kalori farkı yok (en az 4 hafta ve 100 kcal fark gerekir)." />
      ) : (
        <>
          {buckets.map((bucket) => (
            <View key={bucket.label} style={[styles.line, bucket.gainedWithoutWaist && styles.highlight]}>
              <View style={styles.lineTop}>
                <Text style={styles.title}>{bucket.label}</Text>
                <Text style={styles.small}>{bucket.weekCount} hafta</Text>
              </View>
              <Text style={styles.small}>
                Haftalık kilo {bucket.avgWeeklyWeightDelta === null ? '—' : `${signedFixed(bucket.avgWeeklyWeightDelta, 2)} kg`} · bel{' '}
                {bucket.avgWeeklyWaistDelta === null ? '—' : `${signedFixed(bucket.avgWeeklyWaistDelta, 2)} cm`}
              </Text>
            </View>
          ))}
          {flagged.length > 0 ? (
            <Text style={[styles.body, { color: colors.primary }]}>
              {flagged.map((bucket) => bucket.label).join(', ')} aralığında kilo arttı, bel ölçüsü artmadı: kilonun büyük bölümü yağ dışı kütleden gelmiş
              olabilir. {flagged.map((bucket) => bucket.weekCount).join(' / ')} haftaya dayanıyor; bir eğilim değil, bir ipucu.
            </Text>
          ) : (
            <Muted>Kilonun arttığı hâlde bel ölçüsünün artmadığı bir aralık bu veride görünmüyor.</Muted>
          )}
        </>
      )}
    </Block>
  )
}

const WEEK_COLUMNS: { head: string; width: number; cell: (row: WeeklyRow) => string }[] = [
  { head: 'Hafta', width: 96, cell: (row) => analysisDate(row.weekStart) },
  { head: 'Gün', width: 36, cell: (row) => String(row.intakeDaysLogged) },
  { head: 'Kcal', width: 52, cell: (row) => fixedOrDash(row.avgCalories, 0) },
  { head: 'P', width: 40, cell: (row) => fixedOrDash(row.avgProteinG, 0) },
  { head: 'K', width: 40, cell: (row) => fixedOrDash(row.avgCarbsG, 0) },
  { head: 'Y', width: 40, cell: (row) => fixedOrDash(row.avgFatG, 0) },
  { head: 'Na', width: 52, cell: (row) => fixedOrDash(row.avgSodiumMg, 0) },
  { head: 'Trend', width: 60, cell: (row) => fixedOrDash(row.trendWeightEnd, 2) },
  { head: 'Δ kilo', width: 56, cell: (row) => (row.trendWeightDelta === null ? '—' : signedFixed(row.trendWeightDelta, 2)) },
  { head: 'Δ bel', width: 52, cell: (row) => (row.waistDelta === null ? '—' : signedFixed(row.waistDelta, 1)) },
]

function WeeklyTable({ rows }: { rows: WeeklyRow[] }) {
  return (
    <Block title="Haftalık tablo" note="En az 4 gün kayıt içeren haftalar; daha azı tablodan çıkarıldı. Yana kaydırarak tüm sütunları gör.">
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={styles.tableRow}>
            {WEEK_COLUMNS.map((column) => (
              <Text key={column.head} style={[styles.th, { width: column.width }]}>
                {column.head}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View key={row.weekStart} style={styles.tableRow}>
              {WEEK_COLUMNS.map((column) => (
                <Text key={column.head} style={[styles.td, { width: column.width }]}>
                  {column.cell(row)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
      <Muted>Δ sütunları yalnızca bir önceki haftayla karşılaştırılabildiğinde dolar; araya boş hafta girdiyse tire görünür.</Muted>
    </Block>
  )
}

function SodiumBlock({ data }: { data: BodyAnalysis }) {
  const sodium = data.sodiumFinding
  if (!sodium.sampleSize) return null
  return (
    <Block title="Sodyum (ön bulgu)">
      <Stats
        stats={[
          { term: 'Ertesi gün kilo ile ilişki', value: correlationText(sodium.correlationWithNextDayWeight), hint: `${sodium.sampleSize} eşleşen gün` },
          { term: 'Kullanılan kilo', value: 'Ham tartı', hint: 'Aranan etki su; trend onu siler' },
        ]}
      />
      <Muted>{sodium.note}</Muted>
    </Block>
  )
}

function CompositionBlock({ data }: { data: BodyAnalysis }) {
  const composition = data.bodyComposition
  return (
    <Block title="Yağ oranı ve kas kütlesi tahmini">
      {composition.bodyFatPercent === null ? (
        <Absent reason={composition.note} />
      ) : (
        <>
          <Stats
            stats={[
              { term: 'Yağ oranı', value: `%${fixedOrDash(composition.bodyFatPercent, 1)} ± ${fixedOrDash(composition.uncertaintyPoints, 1)}`, hint: composition.method ?? undefined },
              { term: 'Yağsız kütle', value: `${fixedOrDash(composition.leanMassKg, 1)} kg`, hint: 'Yağ olmayan her şey: kas, kemik, su' },
              { term: 'Yağ kütlesi', value: `${fixedOrDash(composition.fatMassKg, 1)} kg`, hint: composition.asOf ? analysisDate(composition.asOf) : undefined },
            ]}
          />
          <Muted>{composition.note}</Muted>
          <Muted>Kas kütlesi ayrıca hesaplanmaz; yağsız kütle aynı hata payını taşır. Mezura ile yağ oranı ölçülemez, yalnızca tahmin edilir.</Muted>
        </>
      )}
    </Block>
  )
}

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text style={styles.heading}>{upper(title)}</Text>
        {note ? <Text style={styles.small}>{note}</Text> : null}
      </View>
      {children}
    </Card>
  )
}

/** A stated absence, never an empty space: the two read as very different claims. */
function Absent({ reason }: { reason: string }) {
  return <Text style={styles.absent}>{reason}</Text>
}

function Stats({ stats }: { stats: CoverageStat[] }) {
  return (
    <View style={styles.stats}>
      {stats.map((stat) => (
        <View key={stat.term} style={styles.stat}>
          <Text style={styles.term}>{upper(stat.term)}</Text>
          <Text style={styles.statValue}>{stat.value}</Text>
          {stat.hint ? <Text style={styles.small}>{stat.hint}</Text> : null}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  value: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  body: { color: colors.textSecondary, fontSize: 15, lineHeight: 19 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: { flexGrow: 1, flexBasis: '45%', minWidth: 0, gap: 2 },
  term: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  statValue: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  line: { gap: 2, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.sm },
  lineTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  highlight: { backgroundColor: 'rgba(255, 107, 44, 0.06)', borderRadius: radius.sm, paddingHorizontal: space.sm, paddingTop: space.sm },
  absent: { color: colors.textSecondary, fontSize: 15, lineHeight: 19, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: radius.md, padding: space.md },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 6 },
  th: { color: colors.textSecondary, fontSize: 13, fontWeight: '700', paddingRight: 6 },
  td: { color: colors.textPrimary, fontSize: 13, paddingRight: 6 },
})
