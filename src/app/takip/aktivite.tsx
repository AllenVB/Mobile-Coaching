import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { HealthConsent } from '@/components/HealthConsent'
import { Icon } from '@/components/icons'
import { Stepper } from '@/components/form'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { confirmAction } from '@/lib/confirm'
import { activityDraftOf, validateActivity } from '@/lib/nutritionLog'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { useActivity, useDeleteActivity, useSaveActivity } from '@/lib/trackingQueries'
import { dateLabel, shiftDay, todayIso } from '@/lib/workout'
import type { Activity } from '@/types/activity'

const DAYS_BACK = 365

/**
 * "Adım ve kardiyo" (website: Planlarım → Kardiyo → gir/geçmiş, ActivityLog): a day's steps and cardio minutes, typed
 * by hand. Steps from Apple Sağlık / Health Connect go in the same record on their own (`hesap/telefon`). `?tarih=`.
 */
export default function ActivityScreen() {
  const session = useMemberSession()
  const { tarih } = useLocalSearchParams<{ tarih?: string }>()
  if (!session) return null
  if (!session.member.healthDataConsentAt) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Body muted>Adım ve kardiyo kayıtları sağlık verisi sayıldığı için önce açık rızan gerekiyor.</Body>
        <HealthConsent />
      </ScrollView>
    )
  }
  return <ActivityLog initialDate={tarih} />
}

function ActivityLog({ initialDate }: { initialDate?: string }) {
  const rows = useActivity()
  const remove = useDeleteActivity()
  const today = todayIso()
  const [date, setDate] = useState(initialDate && initialDate <= today ? initialDate : today)
  const existing = rows.data?.find((row) => row.performedOn === date)
  const list = [...(rows.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn))

  const ask = (row: Activity) =>
    confirmAction('Kaydı sil', `${dateLabel(row.performedOn, today)} tarihli adım/kardiyo kaydını silmek istediğine emin misin?`, 'Evet, sil', () => remove.mutate(row.id))

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space.md }}>
          <Text style={styles.heading}>{upper('Günlük adım ve kardiyo')}</Text>
          <Text style={styles.small}>O gün attığın adımı ve yaptığın kardiyonun süresini yaz. Aynı güne tekrar kaydedersen güncellenir.</Text>
          <Stepper
            caption={upper('Gün')}
            label={dateLabel(date, today)}
            onPrevious={() => setDate(shiftDay(date, -1))}
            onNext={() => setDate(shiftDay(date, 1))}
            previousDisabled={date <= shiftDay(today, -DAYS_BACK)}
            nextDisabled={date >= today}
          />
          {rows.isLoading ? <Loading /> : <ActivityForm key={date} date={date} existing={existing} />}
        </Card>

        {rows.isError ? <ErrorText>{rows.error.message}</ErrorText> : null}
        {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
        {rows.data && list.length === 0 ? <Empty title="Henüz adım ya da kardiyo kaydın yok">Bugünün adımını yukarıdan gir; burada listelenir.</Empty> : null}
        {list.length > 0 ? <Text style={styles.section}>{upper('Girdiğim günler')}</Text> : null}
        {list.length > 0 ? (
          <Card style={{ gap: 0, paddingVertical: space.xs }}>
            {list.map((row, index) => (
              <View key={row.id} style={[styles.row, index === list.length - 1 && { borderBottomWidth: 0 }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${dateLabel(row.performedOn, today)} kaydını düzenle`}
                  onPress={() => setDate(row.performedOn)}
                  style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}
                >
                  <Text style={styles.rowTitle}>{dateLabel(row.performedOn, today)}</Text>
                  <Text style={styles.small}>
                    {row.steps !== null ? `${row.steps.toLocaleString('tr-TR')} adım` : '— adım'} · {row.cardioMinutes !== null ? `${row.cardioMinutes} dk kardiyo` : '— kardiyo'}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`${dateLabel(row.performedOn, today)} kaydını sil`} onPress={() => ask(row)} style={styles.delete}>
                  <Icon name="trash" size={18} color={colors.textMuted} />
                </Pressable>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function ActivityForm({ date, existing }: { date: string; existing: Activity | undefined }) {
  const save = useSaveActivity()
  const [draft, setDraft] = useState(() => activityDraftOf(existing))
  const [error, setError] = useState<string | null>(null)
  const submit = () => {
    setError(null)
    const checked = validateActivity(date, draft)
    if ('error' in checked) {
      setError(checked.error)
      return
    }
    save.mutate(checked.input)
  }
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.pair}>
        <View style={styles.cell}>
          <Field label="Adım sayısı" value={draft.steps} onChangeText={(steps) => setDraft((current) => ({ ...current, steps }))} keyboardType="number-pad" maxLength={7} placeholder="9500" />
        </View>
        <View style={styles.cell}>
          <Field label="Kardiyo (dk)" value={draft.cardio} onChangeText={(cardio) => setDraft((current) => ({ ...current, cardio }))} keyboardType="number-pad" maxLength={4} placeholder="30" />
        </View>
      </View>
      {existing ? <Text style={styles.warning}>Bu tarih için kayıt var; kaydedersen güncellenir.</Text> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {save.isSuccess ? <Text style={styles.success}>Kaydedildi.</Text> : null}
      <Button label={save.isPending ? 'Kaydediliyor…' : existing ? 'Güncelle' : 'Kaydet'} busy={save.isPending} onPress={submit} />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1.4 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  warning: { color: colors.warning, fontSize: 12 },
  success: { color: colors.success, fontSize: 13, fontWeight: '600' },
  pair: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
