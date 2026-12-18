import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Stepper } from '@/components/form'
import { Body, Button, Card, Empty, ErrorText, Field, Loading, Row } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { decimalText, emptyMonthlyDraft, firstFreeMonth, monthLabel, recentMonths, validateMonthly, type MonthlyDraft } from '@/lib/tracking'
import { useCreateMonthlyRecord, useMonthlyRecords } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { monthlySeries } from '@/lib/trend'
import { FIGURES, type MonthlyRecord } from '@/types/monthlyRecord'

import { TrendChart } from './TrendChart'

/**
 * The monthly table, as on the website's Ölçümlerim: filled once a month and fixed after a confirmed save (only the coach
 * corrects it). The week's weight comes from the weekly check-in, so there is no separate daily form.
 */
export function MonthlyView() {
  const records = useMonthlyRecords()
  const create = useCreateMonthlyRecord()
  const months = recentMonths(24)
  const existing = useMemo(() => records.data ?? [], [records.data])
  const series = useMemo(() => monthlySeries(existing), [existing])
  const [period, setPeriod] = useState<string | null>(null)
  const current = period ?? firstFreeMonth(existing)
  const index = Math.max(0, months.indexOf(current))
  const [draft, setDraft] = useState<MonthlyDraft>(emptyMonthlyDraft())
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const checked = validateMonthly(current, draft, existing)
    if ('error' in checked) {
      setError(checked.error)
      return
    }
    setError(null)
    confirmAction(
      'Veriler kaydedilsin mi?',
      `${monthLabel(current)} ayı için girdiğin verilerin doğru olduğundan emin misin? Kaydedilen veriler sonradan değiştirilemez ve silinemez.`,
      'Evet, kaydet',
      () => create.mutate(checked.input, { onSuccess: () => setDraft(emptyMonthlyDraft()) }),
    )
  }

  if (records.isLoading) return <Loading />
  return (
    <>
      <TrendChart title="Aylık ölçü değişimi" series={series} />
      <Card style={{ gap: space.lg }}>
        <Stepper
          caption={upper('Ay')}
          label={monthLabel(current)}
          onPrevious={() => setPeriod(months[index + 1])}
          onNext={() => setPeriod(months[index - 1])}
          previousDisabled={index >= months.length - 1}
          nextDisabled={index === 0}
        />
        <Body muted>Ayda bir kez doldurulur; kaydedilen tablo değiştirilemez. Bir yanlışlık olursa koçuna yaz.</Body>
        <View style={styles.grid}>
          {FIGURES.map((figure) => (
            <View key={figure.key} style={styles.cell}>
              <Field
                label={`${figure.label} (${figure.unit})`}
                keyboardType="decimal-pad"
                value={draft[figure.key]}
                onChangeText={(value) => setDraft({ ...draft, [figure.key]: value })}
              />
            </View>
          ))}
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {create.isError ? <ErrorText>{create.error.message}</ErrorText> : null}
        <Button label="Kaydet" busy={create.isPending} onPress={submit} />
      </Card>

      <Text style={styles.section}>{upper('Kaydedilen aylar')}</Text>
      {records.isError ? <ErrorText>{records.error.message}</ErrorText> : null}
      {existing.length === 0 ? <Empty title="Henüz aylık tablo yok" /> : null}
      {existing.map((record) => (
        <MonthCard key={record.id} record={record} />
      ))}
    </>
  )
}

function MonthCard({ record }: { record: MonthlyRecord }) {
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.rowTitle}>{monthLabel(record.period)}</Text>
      {FIGURES.filter((figure) => record[figure.key] !== null).map((figure) => (
        <Row key={figure.key} label={figure.label} value={`${decimalText(record[figure.key] as number)} ${figure.unit}`} />
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cell: { width: '47%', flexGrow: 1 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5, marginTop: space.sm },
  rowTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
})
