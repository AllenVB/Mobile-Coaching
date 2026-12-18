import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { HealthConsent } from '@/components/HealthConsent'
import { Icon } from '@/components/icons'
import { Chips, Stepper } from '@/components/form'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Field, Loading, Segmented } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { confirmAction } from '@/lib/confirm'
import { amountText } from '@/lib/home'
import { checkWeek, eatenOf, intakeDraftOf, macroCalories, macrosLine, missingWeeks, percentTotalText, remainingMacrosText, validateIntake, type IntakeDraft, type WeekDraft } from '@/lib/nutritionLog'
import { pickPhoto } from '@/lib/photoFile'
import { useNutritionPlan, useWorkoutLogs } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { formatWeek, recentWeeks, weekEnd } from '@/lib/tracking'
import { useDeleteIntake, useDeleteWeeklyNutrition, useIntake, useSaveIntake, useSaveWeeklyNutrition, useWeeklyNutrition } from '@/lib/trackingQueries'
import { dateLabel, shiftDay, todayIso } from '@/lib/workout'
import { DAY_TYPES, type Intake } from '@/types/intake'
import { targetsOf } from '@/types/nutrition'
import type { Macros, WeeklyNutrition } from '@/types/weeklyNutrition'

const SECTIONS = [
  { value: 'gunluk', label: 'Günlük' },
  { value: 'haftalik', label: 'Haftalık albüm' },
] as const

type Section = (typeof SECTIONS)[number]['value']

/** How far back a day can be entered from the phone; older days are still on the list. */
const DAYS_BACK = 365
const WEEKS_OFFERED = 52

/**
 * "Beslenme kaydı" (website: Planlarım → Beslenme → gir/geçmiş): a day's calories, macros and water against the coach's
 * target, and the weekly food album (a week's calories, macro split and one photo). `?sekme=haftalik`, `?tarih=`.
 */
export default function NutritionLogScreen() {
  const session = useMemberSession()
  const { sekme, tarih } = useLocalSearchParams<{ sekme?: string; tarih?: string }>()
  const [section, setSection] = useState<Section>(sekme === 'haftalik' ? 'haftalik' : 'gunluk')
  if (!session) return null
  if (!session.member.healthDataConsentAt) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Body muted>Beslenme kayıtları sağlık verisi sayıldığı için önce açık rızan gerekiyor.</Body>
        <HealthConsent />
      </ScrollView>
    )
  }
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Segmented options={[...SECTIONS]} value={section} onChange={setSection} />
        {section === 'gunluk' ? <DailyLog initialDate={tarih} /> : <WeeklyAlbum />}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

// ---------------------------------------------------------------------------------------------------- daily

function DailyLog({ initialDate }: { initialDate?: string }) {
  const intakes = useIntake()
  const remove = useDeleteIntake()
  const today = todayIso()
  const [date, setDate] = useState(initialDate && initialDate <= today ? initialDate : today)
  const earliest = shiftDay(today, -DAYS_BACK)
  const existing = intakes.data?.find((row) => row.consumedOn === date)
  const rows = [...(intakes.data ?? [])].sort((a, b) => b.consumedOn.localeCompare(a.consumedOn))

  const ask = (row: Intake) =>
    confirmAction('Kaydı sil', `${dateLabel(row.consumedOn, today)} tarihli beslenme kaydını silmek istediğine emin misin?`, 'Evet, sil', () => remove.mutate(row.id))

  return (
    <>
      <Card style={{ gap: space.md }}>
        <Text style={styles.heading}>{upper('Günlük beslenme ve su')}</Text>
        <Text style={styles.small}>O gün aldığın toplam kaloriyi, makroları ve içtiğin suyu yaz. Aynı güne tekrar kaydedersen o gün güncellenir.</Text>
        <Stepper
          caption={upper('Gün')}
          label={dateLabel(date, today)}
          onPrevious={() => setDate(shiftDay(date, -1))}
          onNext={() => setDate(shiftDay(date, 1))}
          previousDisabled={date <= earliest}
          nextDisabled={date >= today}
        />
        {intakes.isLoading ? <Loading /> : <IntakeForm key={date} date={date} existing={existing} />}
      </Card>

      {intakes.isError ? <ErrorText>{intakes.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      {intakes.data && rows.length === 0 ? <Empty title="Henüz beslenme kaydın yok">Bugünün kalorisini yukarıdan gir; burada listelenir.</Empty> : null}
      {rows.length > 0 ? <Text style={styles.section}>{upper('Girdiğim günler')}</Text> : null}
      {rows.map((row) => (
        <Card key={row.id} style={{ gap: space.sm }}>
          <View style={styles.rowTop}>
            <Text style={styles.rowTitle}>{dateLabel(row.consumedOn, today)}</Text>
            <Text style={styles.small}>{DAY_TYPES.find((type) => type.value === row.dayType)?.label ?? ''}</Text>
          </View>
          <View style={styles.facts}>
            <Fact label="Kalori" value={`${amountText(row.calories)} kcal`} />
            <Fact label="Su" value={row.waterLiters !== null ? `${amountText(row.waterLiters)} L` : '—'} />
            <Fact label="K / Y / P (g)" value={macrosLine(row)} />
          </View>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${dateLabel(row.consumedOn, today)} kaydını düzenle`} onPress={() => setDate(row.consumedOn)} style={styles.action}>
              <Text style={styles.actionText}>{upper('Düzenle')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${dateLabel(row.consumedOn, today)} kaydını sil`} onPress={() => ask(row)} style={styles.action}>
              <Icon name="trash" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        </Card>
      ))}
    </>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  )
}

function IntakeForm({ date, existing }: { date: string; existing: Intake | undefined }) {
  const save = useSaveIntake()
  const plan = useNutritionPlan().data
  const logs = useWorkoutLogs().data
  const [draft, setDraft] = useState<IntakeDraft>(() => intakeDraftOf(existing))
  const [error, setError] = useState<string | null>(null)
  const set = (key: keyof IntakeDraft) => (value: string) => setDraft((current) => ({ ...current, [key]: value }))
  // Suggested from the workout log, but the member decides: nothing is saved until they pick one.
  const trained = (logs ?? []).some((log) => log.performedOn === date)
  const targets = plan && draft.dayType !== '' ? targetsOf(plan, draft.dayType === 'DINLENME' ? 'REST' : 'TRAINING') : null
  const eaten = eatenOf(draft)
  const fromMacros = macroCalories(draft) !== null
  const dayLabel = DAY_TYPES.find((type) => type.value === draft.dayType)?.label ?? ''
  const remainingMacros = remainingMacrosText(targets, draft)

  const submit = () => {
    setError(null)
    const checked = validateIntake(date, draft)
    if ('error' in checked) {
      setError(checked.error)
      return
    }
    save.mutate(checked.input)
  }

  return (
    <View style={{ gap: space.md }}>
      <Chips label="Gün türü" options={DAY_TYPES} value={draft.dayType === '' ? null : draft.dayType} onChange={(value) => setDraft((current) => ({ ...current, dayType: value }))} />
      <Text style={styles.small}>{draft.dayType === '' && trained ? 'O gün antrenman kaydın var.' : 'Kalori hedefi antrenman ve dinlenme gününe göre değişir.'}</Text>
      <View style={styles.row}>
        <View style={styles.cell}>
          <Field label="Kalori (kcal)" value={draft.calories} onChangeText={set('calories')} keyboardType="number-pad" maxLength={6} placeholder="2400" />
        </View>
        <View style={styles.cell}>
          <Field label="Su (litre)" value={draft.water} onChangeText={set('water')} keyboardType="decimal-pad" maxLength={5} placeholder="3,5" />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.cell}>
          <Field label="Karb. (g)" value={draft.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" maxLength={5} />
        </View>
        <View style={styles.cell}>
          <Field label="Yağ (g)" value={draft.fat} onChangeText={set('fat')} keyboardType="decimal-pad" maxLength={5} />
        </View>
        <View style={styles.cell}>
          <Field label="Protein (g)" value={draft.protein} onChangeText={set('protein')} keyboardType="decimal-pad" maxLength={5} />
        </View>
      </View>

      {draft.dayType !== '' ? (
        targets?.calories != null ? (
          <View accessibilityLiveRegion="polite" style={styles.target}>
            <Text style={styles.body}>
              {dayLabel} hedefi: <Text style={{ fontWeight: '800' }}>{amountText(targets.calories)} kcal</Text>
              {eaten !== null ? ` · ${fromMacros ? 'makrolarına göre' : 'girdiğin'} ${amountText(eaten)} kcal` : ''}
            </Text>
            {eaten !== null ? (
              <Text style={[styles.body, { fontWeight: '700', color: targets.calories - eaten >= 0 ? colors.success : colors.warning }]}>
                {targets.calories - eaten >= 0 ? `Hedefe kalan: ${amountText(targets.calories - eaten)} kcal` : `Hedefi ${amountText(eaten - targets.calories)} kcal aştın`}
              </Text>
            ) : (
              <Text style={styles.small}>Makrolarını ya da kalorini yazınca hedefe kalan burada görünür.</Text>
            )}
            {remainingMacros ? <Text style={styles.small}>Kalan makro: {remainingMacros}</Text> : null}
          </View>
        ) : (
          <Text style={styles.small}>{dayLabel} için koçunun belirlediği bir kalori hedefi yok.</Text>
        )
      ) : null}

      {existing ? <Text style={styles.warning}>Bu tarih için kayıt var; kaydedersen güncellenir.</Text> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {save.isSuccess ? <Text style={styles.success}>Kaydedildi.</Text> : null}
      <Button label={save.isPending ? 'Kaydediliyor…' : existing ? 'Güncelle' : 'Kaydet'} busy={save.isPending} onPress={submit} />
    </View>
  )
}

// ---------------------------------------------------------------------------------------------------- weekly

function WeeklyAlbum() {
  const album = useWeeklyNutrition()
  const remove = useDeleteWeeklyNutrition()
  const weeks = useMemo(() => recentWeeks(WEEKS_OFFERED).map((week) => week.start), [])
  const [weekStart, setWeekStart] = useState(weeks[0])
  const byWeek = useMemo(() => new Map((album.data ?? []).map((entry) => [entry.weekStart, entry])), [album.data])
  const index = weeks.indexOf(weekStart)
  const missing = missingWeeks(weeks, new Set(byWeek.keys()))
  const existing = byWeek.get(weekStart)

  const ask = (entry: WeeklyNutrition) =>
    confirmAction('Haftayı sil', `${weekText(entry.weekStart)} haftasının kaydını ve fotoğrafını silmek istediğine emin misin?`, 'Evet, sil', () => remove.mutate(entry.id))

  return (
    <>
      <Card style={{ gap: space.md }}>
        <Text style={styles.heading}>{upper('Haftalık beslenme')}</Text>
        <Text style={styles.small}>
          Haftanın toplam kalorisini ve karbonhidrat, yağ, protein yüzdelerini gir; toplamı 100 olmalı. Gramajlar kendiliğinden hesaplanır. Haftaya bir
          fotoğraf ekleyebilirsin; yalnızca sen ve koçun görür.
        </Text>
        <Stepper
          caption={upper(index === 0 ? 'Bu hafta' : byWeek.has(weekStart) ? 'Kayıtlı' : 'Hafta')}
          label={weekText(weekStart)}
          onPrevious={() => setWeekStart(weeks[index + 1])}
          onNext={() => setWeekStart(weeks[index - 1])}
          previousDisabled={index >= weeks.length - 1}
          nextDisabled={index <= 0}
        />
        {missing.length > 0 ? (
          <View style={{ gap: space.xs }}>
            <Text style={styles.small}>Girilmemiş son haftalar</Text>
            <View style={styles.missing}>
              {missing.map((week) => (
                <Pressable key={week} accessibilityRole="button" onPress={() => setWeekStart(week)} style={styles.missingChip}>
                  <Text style={styles.missingText}>{shortWeek(week)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        {album.isLoading ? <Loading /> : <WeekForm key={weekStart} weekStart={weekStart} existing={existing} />}
      </Card>

      {album.isError ? <ErrorText>Haftalık beslenme yüklenemedi: {album.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      {album.data && album.data.length === 0 ? <Empty title="Henüz bir hafta eklenmedi">Yukarıdan haftayı seçip ilk kaydını oluştur.</Empty> : null}
      {(album.data ?? []).map((entry) => (
        <Card key={entry.id} style={styles.weekCard}>
          <View style={styles.weekHeader}>
            <Text style={[styles.rowTitle, { flex: 1, flexBasis: 0, minWidth: 0 }]}>{weekText(entry.weekStart)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${weekText(entry.weekStart)} haftasını düzenle`} onPress={() => setWeekStart(entry.weekStart)} hitSlop={8}>
              <Icon name="pencil" size={18} color={colors.textMuted} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${weekText(entry.weekStart)} haftasını sil`} onPress={() => ask(entry)} hitSlop={8}>
              <Icon name="trash" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
          {entry.hasPhoto ? (
            <AuthedImage path={`/api/member/weekly-nutrition/${entry.id}/photo?v=${encodeURIComponent(entry.updatedAt)}`} style={styles.weekPhoto} />
          ) : (
            <View style={styles.noPhoto}>
              <Text style={styles.small}>Bu hafta için fotoğraf yok</Text>
            </View>
          )}
          <View style={{ padding: space.md, gap: space.sm }}>
            <Text style={styles.small}>
              Haftalık toplam <Text style={styles.rowTitle}>{amountText(entry.calories)} kcal</Text>
            </Text>
            <MacroTable percents={[entry.carbsPercent, entry.fatPercent, entry.proteinPercent]} weekly={entry.weekly} daily={entry.dailyAverage} />
          </View>
        </Card>
      ))}
    </>
  )
}

function weekText(start: string): string {
  return formatWeek({ start, end: weekEnd(start) })
}

/** "8–14 Ara": short enough for a chip. */
function shortWeek(start: string): string {
  const day = (iso: string) => Number(iso.slice(8, 10))
  const month = new Date(`${weekEnd(start)}T12:00:00Z`).toLocaleDateString('tr-TR', { month: 'short', timeZone: 'UTC' })
  return `${day(start)}–${day(weekEnd(start))} ${month}`
}

function WeekForm({ weekStart, existing }: { weekStart: string; existing: WeeklyNutrition | undefined }) {
  const save = useSaveWeeklyNutrition()
  const [draft, setDraft] = useState<WeekDraft>(() => ({
    calories: existing ? String(existing.calories) : '',
    carbs: existing ? String(existing.carbsPercent) : '',
    fat: existing ? String(existing.fatPercent) : '',
    protein: existing ? String(existing.proteinPercent) : '',
  }))
  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (key: keyof WeekDraft) => (value: string) => setDraft((current) => ({ ...current, [key]: value }))
  const check = checkWeek(draft)
  const total = percentTotalText(check.total)

  const choose = async (source: 'camera' | 'library') => {
    setError(null)
    try {
      const picked = await pickPhoto(source, 1600, 0.85)
      if (picked) {
        setPhotoUri(picked.uri)
        setRemovePhoto(false)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Fotoğraf alınamadı.')
    }
  }

  const submit = () => {
    setError(null)
    if (!check.ok) {
      setError(check.error)
      return
    }
    save.mutate(
      { weekStart, calories: check.calories, carbsPercent: check.carbsPercent, fatPercent: check.fatPercent, proteinPercent: check.proteinPercent, photoUri, removePhoto },
      { onSuccess: () => setPhotoUri(null) },
    )
  }

  return (
    <View style={{ gap: space.md }}>
      {existing ? <Text style={styles.warning}>Bu hafta için kayıt var; kaydedersen güncellenir.</Text> : null}
      <Field label="Haftalık toplam kalori (kcal)" value={draft.calories} onChangeText={set('calories')} keyboardType="number-pad" maxLength={6} placeholder="14000" />
      <View style={styles.row}>
        <View style={styles.cell}>
          <Field label="Karb. %" value={draft.carbs} onChangeText={set('carbs')} keyboardType="number-pad" maxLength={3} />
        </View>
        <View style={styles.cell}>
          <Field label="Yağ %" value={draft.fat} onChangeText={set('fat')} keyboardType="number-pad" maxLength={3} />
        </View>
        <View style={styles.cell}>
          <Field label="Protein %" value={draft.protein} onChangeText={set('protein')} keyboardType="number-pad" maxLength={3} />
        </View>
      </View>
      <Text accessibilityRole="text" style={[styles.small, { fontWeight: '700', color: total.tone === 'ok' ? colors.success : total.tone === 'over' ? colors.error : colors.textMuted }]}>
        {total.text}
      </Text>
      {check.ok ? <MacroTable percents={[check.carbsPercent, check.fatPercent, check.proteinPercent]} weekly={check.weekly} daily={check.daily} /> : null}

      {photoUri ? (
        <View style={{ gap: space.sm }}>
          <Image source={{ uri: photoUri }} style={styles.weekPhotoPreview} contentFit="cover" />
          <Button label="Fotoğrafı değiştirme" variant="ghost" onPress={() => setPhotoUri(null)} />
        </View>
      ) : existing?.hasPhoto && !removePhoto ? (
        <View style={styles.photoRow}>
          <Text style={[styles.small, { flex: 1, flexBasis: 0, minWidth: 0 }]}>Bu haftanın fotoğrafı var.</Text>
          <Pressable accessibilityRole="button" onPress={() => setRemovePhoto(true)} hitSlop={8}>
            <Text style={styles.removeText}>{upper('Fotoğrafı kaldır')}</Text>
          </Pressable>
        </View>
      ) : null}
      {removePhoto ? <Text style={styles.warning}>Kaydedince fotoğraf silinecek.</Text> : null}
      <View style={styles.row}>
        <View style={styles.cell}>
          <Button label="Kamera" variant="secondary" onPress={() => void choose('camera')} />
        </View>
        <View style={styles.cell}>
          <Button label="Galeri" variant="secondary" onPress={() => void choose('library')} />
        </View>
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {save.isSuccess ? <Text style={styles.success}>Kaydedildi.</Text> : null}
      <Button label={save.isPending ? 'Kaydediliyor…' : existing ? 'Güncelle' : 'Kaydet'} busy={save.isPending} onPress={submit} />
    </View>
  )
}

/** Percent, the week's grams and the daily average for each macro, with the calories as the last row. */
function MacroTable({ percents, weekly, daily }: { percents: [number, number, number]; weekly: Macros; daily: Macros }) {
  const rows = [
    { label: 'Karbonhidrat', percent: percents[0], weekly: `${amountText(weekly.carbsG)} g`, daily: `${amountText(daily.carbsG)} g` },
    { label: 'Yağ', percent: percents[1], weekly: `${amountText(weekly.fatG)} g`, daily: `${amountText(daily.fatG)} g` },
    { label: 'Protein', percent: percents[2], weekly: `${amountText(weekly.proteinG)} g`, daily: `${amountText(daily.proteinG)} g` },
    { label: 'Kalori', percent: 100, weekly: `${amountText(weekly.calories)}`, daily: `${amountText(daily.calories)} kcal` },
  ]
  return (
    <View>
      <View style={styles.tableRow}>
        <Text style={[styles.th, styles.tableName]} />
        <Text style={[styles.th, styles.tablePercent]}>%</Text>
        <Text style={[styles.th, styles.tableNumber]}>Haftalık</Text>
        <Text style={[styles.th, styles.tableNumber]}>Günlük ort.</Text>
      </View>
      {rows.map((row) => (
        <View key={row.label} style={styles.tableRow}>
          <Text style={[styles.td, styles.tableName]} numberOfLines={1}>
            {row.label}
          </Text>
          <Text style={[styles.td, styles.tablePercent]}>{row.percent}</Text>
          <Text style={[styles.td, styles.tableNumber]}>{row.weekly}</Text>
          <Text style={[styles.td, styles.tableNumber, { fontWeight: '800', color: row.label === 'Kalori' ? colors.primary : colors.textPrimary }]}>{row.daily}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1.4 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  body: { color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  warning: { color: colors.warning, fontSize: 12 },
  success: { color: colors.success, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', gap: space.sm },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  target: { gap: 4, borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.3)', backgroundColor: 'rgba(255, 107, 44, 0.05)', borderRadius: radius.md, padding: space.md },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  rowTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  fact: { flexGrow: 1, minWidth: '28%', gap: 2, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  factLabel: { color: colors.textMuted, fontSize: 11 },
  factValue: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm },
  action: { minHeight: 44, minWidth: 44, paddingHorizontal: space.sm, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: colors.primary, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  missing: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  missingChip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong },
  missingText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  weekCard: { padding: 0, overflow: 'hidden', gap: 0 },
  weekHeader: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.md, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  weekPhoto: { width: '100%', height: 220 },
  weekPhotoPreview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md },
  noPhoto: { height: 72, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceElevated },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  removeText: { color: colors.error, fontSize: 12, fontWeight: '700' },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  th: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  td: { color: colors.textSecondary, fontSize: 13 },
  tableName: { flex: 1.4, flexBasis: 0, minWidth: 0 },
  tablePercent: { width: 34, textAlign: 'right' },
  tableNumber: { flex: 1.2, flexBasis: 0, minWidth: 0, textAlign: 'right' },
})
