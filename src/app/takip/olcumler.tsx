import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

import { Stepper } from '@/components/form'
import { Body, Button, Card, Empty, ErrorText, Field, Loading, Row, Segmented } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import {
  decimalText,
  emptyMeasurementDraft,
  emptyMonthlyDraft,
  firstFreeMonth,
  monthLabel,
  recentMonths,
  validateMeasurement,
  validateMonthly,
  type MeasurementDraft,
  type MonthlyDraft,
} from '@/lib/tracking'
import { useCreateMonthlyRecord, useDeleteMeasurement, useMeasurements, useMonthlyRecords, useSaveMeasurement } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { dateLabel, shiftDay, shortDate, todayIso } from '@/lib/workout'
import { FIGURES, type MonthlyRecord } from '@/types/monthlyRecord'

const LABELS = { weightKg: 'Kilo', waistCm: 'Bel', chestCm: 'Göğüs', hipCm: 'Kalça', armCm: 'Kol', thighCm: 'Bacak' } as const

/** Measurements: any day's weight and circumferences, and once a month the fixed table that cannot be changed later. */
export default function Measurements() {
  const [tab, setTab] = useState<'daily' | 'monthly'>('daily')
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Segmented
          options={[
            { value: 'daily', label: 'Günlük' },
            { value: 'monthly', label: 'Aylık tablo' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'daily' ? <Daily /> : <Monthly />}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Daily() {
  const measurements = useMeasurements()
  const save = useSaveMeasurement()
  const remove = useDeleteMeasurement()
  const today = todayIso()
  const [date, setDate] = useState(today)
  const [draft, setDraft] = useState<MeasurementDraft>(emptyMeasurementDraft())
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const existing = measurements.data?.find((row) => row.measuredOn === date)

  const set = (key: keyof MeasurementDraft) => (value: string) => setDraft({ ...draft, [key]: value })
  const submit = () => {
    setSaved(false)
    const checked = validateMeasurement(date, draft, LABELS)
    if ('error' in checked) {
      setError(checked.error)
      return
    }
    setError(null)
    save.mutate(checked.input, {
      onSuccess: () => {
        setSaved(true)
        setDraft(emptyMeasurementDraft())
      },
    })
  }

  return (
    <>
      <Card style={{ gap: space.lg }}>
        <Stepper
          caption={upper('Tarih')}
          label={dateLabel(date, today)}
          onPrevious={() => setDate(shiftDay(date, -1))}
          onNext={() => setDate(shiftDay(date, 1))}
          nextDisabled={date >= today}
        />
        {existing ? <Body muted>Bu güne ait ölçüm var; kaydedersen yenisiyle değişir.</Body> : null}
        <Field label="Kilo (kg)" keyboardType="decimal-pad" value={draft.weightKg} onChangeText={set('weightKg')} />
        <View style={styles.grid}>
          {(['waistCm', 'chestCm', 'hipCm', 'armCm', 'thighCm'] as const).map((key) => (
            <View key={key} style={styles.cell}>
              <Field label={`${LABELS[key]} (cm)`} keyboardType="decimal-pad" value={draft[key]} onChangeText={set(key)} />
            </View>
          ))}
        </View>
        <Field label="Not (isteğe bağlı)" value={draft.note} onChangeText={set('note')} />
        {error ? <ErrorText>{error}</ErrorText> : null}
        {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
        {saved ? <Text style={styles.success}>Ölçümün kaydedildi.</Text> : null}
        <Button label="Kaydet" busy={save.isPending} onPress={submit} />
      </Card>

      <Text style={styles.section}>{upper('Geçmiş ölçümler')}</Text>
      {measurements.isLoading ? <Loading /> : null}
      {measurements.isError ? <ErrorText>{measurements.error.message}</ErrorText> : null}
      {measurements.data?.length === 0 ? <Empty title="Henüz ölçüm yok" /> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      {measurements.data?.map((row) => {
        const extras = (['waistCm', 'chestCm', 'hipCm', 'armCm', 'thighCm'] as const)
          .filter((key) => row[key] !== null)
          .map((key) => `${LABELS[key]} ${decimalText(row[key] as number)}`)
        return (
          <Card key={row.id} style={styles.measureRow}>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
              <Text style={styles.rowTitle}>
                {shortDate(row.measuredOn)} · {decimalText(row.weightKg)} kg
              </Text>
              {extras.length > 0 ? <Text style={styles.muted}>{extras.join(' · ')} cm</Text> : null}
              {row.note ? <Text style={styles.muted}>{row.note}</Text> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${shortDate(row.measuredOn)} ölçümünü sil`}
              onPress={() =>
                confirmAction(`${shortDate(row.measuredOn)} ölçümü silinsin mi?`, 'Bu işlem geri alınamaz.', 'Sil', () => remove.mutate(row.id))
              }
              style={styles.delete}
            >
              <Text style={styles.deleteText}>Sil</Text>
            </Pressable>
          </Card>
        )
      })}
    </>
  )
}

function Monthly() {
  const records = useMonthlyRecords()
  const create = useCreateMonthlyRecord()
  const months = recentMonths(24)
  const existing = records.data ?? []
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
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cell: { width: '47%', flexGrow: 1 },
  success: { color: colors.success, fontSize: 14 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5, marginTop: space.sm },
  measureRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13 },
  delete: { paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center' },
  deleteText: { color: colors.error, fontSize: 13, fontWeight: '700' },
})
