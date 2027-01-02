import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { ScalePicker, Stepper } from '@/components/form'
import { Body, Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import { formatWeek, recentWeeks, validateWeeklyCheck, weekEnd, type WeeklyScores, type WeekRange } from '@/lib/tracking'
import { useCheckIns, useSaveCheckIn } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { CHECK_IN_SCALES, type CheckIn } from '@/types/checkIn'

import { CheckInAverages } from './Averages'

/** Notes shown under the form; older ones stay stored. */
const NOTES_SHOWN = 5

/**
 * The weekly check-in: four 1–5 scores that are only stored and read back as the last month's averages, and an optional
 * note, the one part the coach answers. No weight here: that is on the Ölçüm tab, every two weeks.
 */
export function WeeklyCheckView() {
  const checkIns = useCheckIns()
  const weeks = useMemo(() => recentWeeks(5), [])
  const [index, setIndex] = useState(0)
  const week = weeks[index]

  // The form opens on what the week already holds, so it waits for the list: a resend must never wipe a note.
  if (checkIns.isLoading) return <Loading />
  if (!checkIns.data) return <ErrorText>{checkIns.error?.message ?? 'Haftalık takip yüklenemedi.'}</ErrorText>
  const notes = checkIns.data.filter((checkIn) => checkIn.note !== null).slice(0, NOTES_SHOWN)

  return (
    <>
      <CheckInAverages checkIns={checkIns.data} />
      <Card style={{ gap: space.lg }}>
        <Stepper
          caption={upper(index === 0 ? 'Bu hafta' : 'Hafta')}
          label={formatWeek(week)}
          onPrevious={() => setIndex(index + 1)}
          onNext={() => setIndex(index - 1)}
          previousDisabled={index >= weeks.length - 1}
          nextDisabled={index === 0}
        />
        <WeekForm key={week.start} week={week} earlier={checkIns.data.find((checkIn) => checkIn.weekStart === week.start) ?? null} />
      </Card>
      {notes.length > 0 ? <Text style={styles.section}>{upper('Notların ve koçunun yanıtları')}</Text> : null}
      {notes.map((checkIn) => (
        <NoteCard key={checkIn.id} checkIn={checkIn} />
      ))}
    </>
  )
}

function WeekForm({ week, earlier }: { week: WeekRange; earlier: CheckIn | null }) {
  const save = useSaveCheckIn()
  const [scores, setScores] = useState<WeeklyScores>({
    sleep: earlier?.sleep ?? null,
    stress: earlier?.stress ?? null,
    energy: earlier?.energy ?? null,
    hunger: earlier?.hunger ?? null,
  })
  const [diet, setDiet] = useState(earlier?.dietAdherencePercent != null ? String(earlier.dietAdherencePercent) : '')
  const [note, setNote] = useState(earlier?.note ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const checked = validateWeeklyCheck(scores, diet)
    if ('error' in checked) return setError(checked.error)
    setError(null)
    save.mutate({ weekOf: week.start, ...checked.scores, dietAdherencePercent: checked.dietAdherencePercent, note: note.trim() || null })
  }

  return (
    <>
      {earlier && !save.isSuccess ? <Body muted>Bu hafta kayıtlı; değiştirip yeniden kaydedebilirsin.</Body> : null}
      {CHECK_IN_SCALES.map((scale) => (
        <ScalePicker
          key={scale.key}
          label={scale.label}
          low={scale.low}
          high={scale.high}
          value={scores[scale.key]}
          onChange={(value) => setScores({ ...scores, [scale.key]: value })}
        />
      ))}
      <Field label="Beslenmeye uyum (%), isteğe bağlı" keyboardType="number-pad" placeholder="0–100" value={diet} onChangeText={setDiet} />
      <Field
        label="Koçuna not, isteğe bağlı"
        placeholder="Ağrı, zorlandığın yer, programda değişmesini istediklerin, sorular…"
        multiline
        value={note}
        onChangeText={setNote}
        style={{ minHeight: 96, textAlignVertical: 'top', paddingTop: space.md }}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {save.isSuccess ? <Text style={styles.success}>{note.trim() ? 'Kaydedildi; notun koçuna iletildi.' : 'Kaydedildi.'}</Text> : null}
      <Button label="Kaydet" busy={save.isPending} onPress={submit} />
    </>
  )
}

function NoteCard({ checkIn }: { checkIn: CheckIn }) {
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.weekTitle}>{formatWeek({ start: checkIn.weekStart, end: weekEnd(checkIn.weekStart) })}</Text>
      <Body muted>{checkIn.note}</Body>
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
  success: { color: colors.success, fontSize: 15 },
  section: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2, marginTop: space.sm },
  weekTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  reply: { borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.3)', backgroundColor: 'rgba(255, 107, 44, 0.06)', borderRadius: radius.md, padding: space.md, gap: space.xs },
  replyLabel: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  muted: { color: colors.textMuted, fontSize: 15 },
})
