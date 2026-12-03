import { useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'

import { ScalePicker, Stepper } from '@/components/form'
import { Body, Button, Card, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { formatWeek, recentWeeks, validateWeeklyCheck, weekEnd, weighInDate } from '@/lib/tracking'
import { useCheckIns, useSaveWeeklyCheck } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { CHECK_IN_SCALES, type CheckIn } from '@/types/checkIn'

type Scales = Record<(typeof CHECK_IN_SCALES)[number]['key'], number>

/**
 * The weekly ritual in one form, as on the website: this week's weight, how the week went and what the member wants the
 * coach to know. The weight is stored as a measurement, the rest as the week's check-in; the coach answers on the card.
 */
export default function WeeklyCheck() {
  const checkIns = useCheckIns()
  const save = useSaveWeeklyCheck()
  const weeks = useMemo(() => recentWeeks(26), [])
  const [index, setIndex] = useState(0)
  const week = weeks[index]
  const alreadySent = checkIns.data?.some((checkIn) => checkIn.weekStart === week.start) ?? false
  const [weight, setWeight] = useState('')
  const [diet, setDiet] = useState('')
  const [wishes, setWishes] = useState('')
  const [scales, setScales] = useState<Scales>({ sleep: 3, stress: 3, energy: 3, hunger: 3 })
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const submit = () => {
    setSent(false)
    const checked = validateWeeklyCheck({ weight, diet })
    if ('error' in checked) {
      setError(checked.error)
      return
    }
    setError(null)
    save.mutate(
      {
        measurement: { measuredOn: weighInDate(week), weightKg: checked.weightKg },
        checkIn: { weekOf: week.start, ...scales, dietAdherencePercent: checked.dietAdherencePercent, note: wishes.trim() || null },
      },
      {
        onSuccess: () => {
          setSent(true)
          setWeight('')
          setWishes('')
        },
      },
    )
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space.lg }}>
          <Stepper
            caption={upper(index === 0 ? 'Bu hafta' : 'Hafta')}
            label={formatWeek(week)}
            onPrevious={() => setIndex(index + 1)}
            onNext={() => setIndex(index - 1)}
            previousDisabled={index >= weeks.length - 1}
            nextDisabled={index === 0}
          />
          {alreadySent ? <Body muted>Bu hafta daha önce gönderildi; tekrar gönderirsen güncellenir.</Body> : null}
          <Field label="Kilo (kg)" keyboardType="decimal-pad" placeholder="örn. 78,4" value={weight} onChangeText={setWeight} />
          {CHECK_IN_SCALES.map((scale) => (
            <ScalePicker
              key={scale.key}
              label={scale.label}
              low={scale.low}
              high={scale.high}
              value={scales[scale.key]}
              onChange={(value) => setScales({ ...scales, [scale.key]: value })}
            />
          ))}
          <Field label="Beslenmeye uyum (%) — boş bırakabilirsin" keyboardType="number-pad" placeholder="0–100" value={diet} onChangeText={setDiet} />
          <Field
            label="İstek ve şikayetlerin"
            placeholder="Ağrı, zorlandığın yer, programda değişmesini istediklerin, sorular…"
            multiline
            value={wishes}
            onChangeText={setWishes}
            style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: space.md }}
          />
          {error ? <ErrorText>{error}</ErrorText> : null}
          {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
          {sent ? <Text style={styles.success}>Seçtiğin haftanın takibi koçuna iletildi.</Text> : null}
          <Button label="Haftayı gönder" busy={save.isPending} onPress={submit} />
        </Card>

        <Text style={styles.section}>{upper('Geçmiş haftalar')}</Text>
        {checkIns.isLoading ? <Loading /> : null}
        {checkIns.isError ? <ErrorText>{checkIns.error.message}</ErrorText> : null}
        {checkIns.data?.length === 0 ? <Empty title="Henüz haftalık takip göndermedin" /> : null}
        {checkIns.data?.map((checkIn) => <PastWeek key={checkIn.id} checkIn={checkIn} />)}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function PastWeek({ checkIn }: { checkIn: CheckIn }) {
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.weekTitle}>{formatWeek({ start: checkIn.weekStart, end: weekEnd(checkIn.weekStart) })}</Text>
      <View style={styles.scores}>
        {CHECK_IN_SCALES.map((scale) => (
          <Text key={scale.key} style={styles.score}>
            {scale.label} {checkIn[scale.key]}/5
          </Text>
        ))}
        {checkIn.dietAdherencePercent !== null ? <Text style={styles.score}>Uyum %{checkIn.dietAdherencePercent}</Text> : null}
      </View>
      {checkIn.note ? <Body muted>İstek / şikayet: {checkIn.note}</Body> : null}
      {checkIn.coachReply ? (
        <View style={styles.reply}>
          <Text style={styles.replyLabel}>{upper('Koçunun yanıtı')}</Text>
          <Body>{checkIn.coachReply}</Body>
        </View>
      ) : (
        <Text style={styles.muted}>Koçun henüz yanıtlamadı.</Text>
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  success: { color: colors.success, fontSize: 14 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5, marginTop: space.sm },
  weekTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  scores: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  score: { color: colors.textSecondary, fontSize: 13 },
  reply: { borderWidth: 1, borderColor: 'rgba(224, 137, 95, 0.3)', backgroundColor: 'rgba(224, 137, 95, 0.06)', borderRadius: radius.md, padding: space.md, gap: space.xs },
  replyLabel: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  muted: { color: colors.textMuted, fontSize: 13 },
})
