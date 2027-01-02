import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { Chips } from '@/components/form'
import { Body, Button, Card, ErrorText, Field } from '@/components/ui'
import { MAX_CARDIO_SESSIONS, cardioInput, emptySessionDraft, sessionDraftOf, type SessionDraft } from '@/lib/planDrafts'
import { useSaveCardioPlan } from '@/lib/planQueries'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { INTENSITY_LABELS, type CardioIntensity, type CardioPlan } from '@/types/cardio'

const INTENSITIES = (Object.keys(INTENSITY_LABELS) as CardioIntensity[]).map((value) => ({ value, label: INTENSITY_LABELS[value] }))

/** The cardio plan, saved whole: its name and note, and up to 21 sessions. */
export function CardioEditor({ plan, memberId }: { plan: CardioPlan; memberId?: string }) {
  const save = useSaveCardioPlan(plan.id, memberId)
  const [name, setName] = useState(plan.name)
  const [note, setNote] = useState(plan.note ?? '')
  const [sessions, setSessions] = useState<SessionDraft[]>(() => plan.sessions.map(sessionDraftOf))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const setAt = (index: number, change: Partial<SessionDraft>) => {
    setSaved(false)
    setSessions(sessions.map((session, at) => (at === index ? { ...session, ...change } : session)))
  }

  const submit = () => {
    const result = cardioInput(name, note, sessions)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    save.mutate(result.input, { onSuccess: () => setSaved(true) })
  }

  return (
    <>
      <Card style={{ gap: space.md }}>
        <Field label="Plan adı" value={name} onChangeText={setName} maxLength={120} />
        <Field label="Not (öğrenci görür)" multiline value={note} onChangeText={setNote} maxLength={2000} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space.md }} />
      </Card>

      {sessions.length === 0 ? <Body muted>Henüz seans yok.</Body> : null}
      {sessions.map((session, index) => (
        <Card key={index} style={{ gap: space.sm }}>
          <View style={styles.head}>
            <Text style={styles.heading}>{upper(`${index + 1}. seans`)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${index + 1}. seansı çıkar`} hitSlop={8} onPress={() => setSessions(sessions.filter((_entry, at) => at !== index))}>
              <Icon name="trash" size={18} color={colors.error} />
            </Pressable>
          </View>
          <View style={styles.pair}>
            <View style={styles.half}>
              <Field label="Gün" placeholder="Pazartesi" value={session.dayLabel} onChangeText={(dayLabel) => setAt(index, { dayLabel })} maxLength={40} />
            </View>
            <View style={styles.half}>
              <Field label="Süre (dk)" keyboardType="number-pad" value={session.minutes} onChangeText={(minutes) => setAt(index, { minutes })} />
            </View>
          </View>
          <Field label="Aktivite" placeholder="örn. Eğimli yürüyüş" value={session.activity} onChangeText={(activity) => setAt(index, { activity })} maxLength={80} />
          <Chips label="Şiddet" options={INTENSITIES} value={session.intensity ?? ('' as CardioIntensity)} onChange={(intensity) => setAt(index, { intensity: session.intensity === intensity ? null : intensity })} />
          <Field label="Hedef" placeholder="örn. Nabız 120-130" value={session.target} onChangeText={(target) => setAt(index, { target })} maxLength={120} />
          <Field label="Not" value={session.note} onChangeText={(sessionNote) => setAt(index, { note: sessionNote })} maxLength={1000} />
        </Card>
      ))}
      {sessions.length < MAX_CARDIO_SESSIONS ? (
        <Button
          label="Seans ekle"
          variant="ghost"
          onPress={() => {
            setSaved(false)
            setSessions([...sessions, emptySessionDraft()])
          }}
        />
      ) : null}

      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {saved ? <Text style={styles.success}>Kardiyo planı kaydedildi.</Text> : null}
      <Button label="Kaydet" busy={save.isPending} onPress={submit} />
    </>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  pair: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  success: { color: colors.success, fontSize: 15 },
})
