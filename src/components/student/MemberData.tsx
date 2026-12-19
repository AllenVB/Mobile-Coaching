import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { Muted, Section } from '@/components/student/parts'
import { Text } from '@/components/Text'
import { TrendChart } from '@/components/tracking/TrendChart'
import { Button, Loading } from '@/components/ui'
import {
  useStudentActivity,
  useStudentCheckIns,
  useStudentIntake,
  useStudentMeasurements,
  useStudentMonthly,
  useStudentNutritionPlans,
} from '@/lib/coachQueries'
import { amountText } from '@/lib/home'
import { buildMetrics, dayText, lastText, METRIC_GROUPS, metricSeries, monthlyRows, progressSummary, roundTo } from '@/lib/memberData'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import type { Member } from '@/types/member'
import { FIGURES } from '@/types/monthlyRecord'

/**
 * Everything the student entered, figure by figure (website: "Üye Verileri", MemberDataPage + ProgressSummary): how each
 * figure moved from its first record to its last, the monthly tables with the estimates worked out from the tape, and
 * every figure's chart on demand.
 */
export function StudentData({ member }: { member: Member }) {
  const monthly = useStudentMonthly(member.id)
  const measurements = useStudentMeasurements(member.id)
  const checkIns = useStudentCheckIns(member.id)
  const activity = useStudentActivity(member.id)
  const intakes = useStudentIntake(member.id)
  const plans = useStudentNutritionPlans(member.id)
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set())

  const input = useMemo(
    () => ({
      gender: member.gender,
      heightCm: member.heightCm,
      monthly: monthly.data ?? [],
      measurements: measurements.data ?? [],
      checkIns: checkIns.data ?? [],
      activity: activity.data ?? [],
      intakes: intakes.data ?? [],
      activePlan: plans.data?.find((plan) => plan.active) ?? null,
    }),
    [member.gender, member.heightCm, monthly.data, measurements.data, checkIns.data, activity.data, intakes.data, plans.data],
  )
  const metrics = useMemo(() => buildMetrics(input), [input])
  const rows = useMemo(() => monthlyRows(input).reverse(), [input])
  const summary = progressSummary(metrics)

  if (monthly.isLoading || measurements.isLoading) return <Loading />

  const toggle = (key: string) =>
    setShown((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const canEstimate = member.gender === 'MALE' || member.gender === 'FEMALE'

  return (
    <>
      <Section title="Gelişim özeti">
        <Muted>Her değerin ilk kaydından sonuncusuna değişimi. İyi ya da kötü demez: hangisinin hedef olduğunu sen bilirsin.</Muted>
        {summary.rows.length === 0 ? <Muted>Gelişim göstermek için bir değerin en az iki kaydı olmalı; öğrenci henüz yeterli veri girmedi.</Muted> : null}
        {METRIC_GROUPS.map((group) => {
          const list = summary.rows.filter((row) => row.metric.group === group)
          if (list.length === 0) return null
          return (
            <View key={group} style={{ gap: space.sm }}>
              <Text style={styles.group}>{upper(group)}</Text>
              {list.map(({ metric, trend, change, detail }) => (
                <View key={metric.key} style={styles.line}>
                  <View style={styles.lineTop}>
                    <Text style={[styles.title, { flex: 1, flexBasis: 0, minWidth: 0 }]}>
                      {metric.label}
                      {metric.estimate ? <Text style={styles.small}> tahmin</Text> : null}
                    </Text>
                    <Text style={[styles.change, trend.direction === 'flat' && { color: colors.textMuted }]}>
                      {trend.direction === 'up' ? '▲ ' : trend.direction === 'down' ? '▼ ' : ''}
                      {change}
                    </Text>
                  </View>
                  <Text style={styles.small}>{detail}</Text>
                </View>
              ))}
            </View>
          )
        })}
        {summary.single > 0 ? <Muted>{summary.single} değerin henüz tek kaydı var; ikinci kayıtla burada görünür.</Muted> : null}
      </Section>

      <Section title="Ölçü tabloları">
        {rows.length === 0 ? (
          <Muted>Öğrenci henüz ölçü tablosu girmedi.</Muted>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View>
              <View style={styles.tableRow}>
                <Text style={[styles.th, { width: 84 }]}>Tarih</Text>
                {FIGURES.map((figure) => (
                  <Text key={figure.key} style={[styles.th, styles.cell]}>
                    {figure.label.replace(' Çevresi', '')}
                  </Text>
                ))}
                <Text style={[styles.th, styles.cell]}>Yağ %*</Text>
                <Text style={[styles.th, styles.cell]}>FFMI*</Text>
              </View>
              {rows.map(({ record, derived }) => (
                <View key={record.id} style={styles.tableRow}>
                  <Text style={[styles.td, { width: 84, fontWeight: '700' }]}>{dayText(record.recordedOn ?? `${record.period}-01`)}</Text>
                  {FIGURES.map((figure) => (
                    <Text key={figure.key} style={[styles.td, styles.cell, { color: colors.textSecondary }]}>
                      {record[figure.key] === null ? '—' : amountText(Number(record[figure.key]))}
                    </Text>
                  ))}
                  <Text style={[styles.td, styles.cell]}>{derived.bodyFatPercent === null ? '—' : amountText(roundTo(derived.bodyFatPercent, 1))}</Text>
                  <Text style={[styles.td, styles.cell]}>{derived.ffmi === null ? '—' : amountText(roundTo(derived.ffmi, 1))}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
        <Muted>
          * Tahmindir: yağ yüzdesi boy, boyun ve bel (kadınlarda kalça) çevresinden US Navy formülüyle hesaplanır; ölçüm değildir. Yağsız kütle ve
          FFMI bundan türediği için aynı belirsizliği taşır.
          {canEstimate ? '' : ' Bu öğrencinin cinsiyeti kayıtlı olmadığı için tahmin hesaplanamıyor (Bilgiler bölümünden gir).'}
        </Muted>
      </Section>

      {METRIC_GROUPS.map((group) => (
        <Section key={group} title={`${group} veriler ve grafikler`}>
          {metrics
            .filter((metric) => metric.group === group)
            .map((metric) => {
              const open = shown.has(metric.key)
              return (
                <View key={metric.key} style={styles.line}>
                  <View style={styles.lineTop}>
                    <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
                      <Text style={styles.title}>
                        {metric.label}
                        {metric.estimate ? <Text style={styles.small}> tahmin</Text> : null}
                      </Text>
                      <Text style={styles.small}>{lastText(metric)}</Text>
                    </View>
                    <Button
                      label={open ? 'Gizle' : 'Grafik'}
                      variant={open ? 'ghost' : 'secondary'}
                      disabled={metric.points.length === 0}
                      onPress={() => toggle(metric.key)}
                    />
                  </View>
                  {open ? (
                    metric.points.length < 2 ? (
                      <Muted>Çizgi için en az iki kayıt gerekir; şimdilik {metric.points.length} kayıt var.</Muted>
                    ) : (
                      <TrendChart title={metric.label} series={[metricSeries(metric)]} />
                    )
                  ) : null}
                </View>
              )
            })}
        </Section>
      ))}
    </>
  )
}

const styles = StyleSheet.create({
  group: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  small: { color: colors.textMuted, fontSize: 12, fontWeight: '400', lineHeight: 17 },
  change: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  line: { gap: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.sm },
  lineTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 6 },
  th: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  td: { color: colors.textPrimary, fontSize: 12 },
  cell: { width: 58, textAlign: 'right', paddingRight: 6 },
})
