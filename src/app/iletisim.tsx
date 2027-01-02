import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'

import { Text } from '@/components/Text'
import { DayTimePicker } from '@/components/comms'
import { Body, Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import {
  useBroadcast,
  useCancelScheduled,
  useDeleteMessageTemplate,
  useMessageTemplates,
  useSaveMessageTemplate,
  useSaveWelcomeMessage,
  useScheduleMessage,
  useScheduledMessages,
  useWelcomeMessage,
} from '@/lib/commsQueries'
import { confirmAction, inform } from '@/lib/confirm'
import { useStudents } from '@/lib/queries'
import { localDay, sendAtFrom, sendAtLabel } from '@/lib/schedule'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/**
 * The coach's communication tools, as on the website's Mesajlar page: an announcement to many students (now or at a
 * set time), every scheduled message waiting, saved replies, and the welcome message new students find.
 */
export default function Communication() {
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Broadcast />
        <Scheduled />
        <Templates />
        <Welcome />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Heading({ children }: { children: string }) {
  return <Text style={styles.heading}>{upper(children)}</Text>
}

function Broadcast() {
  const students = useStudents()
  const broadcast = useBroadcast()
  const schedule = useScheduleMessage()
  const [picked, setPicked] = useState<string[]>([])
  const [body, setBody] = useState('')
  const [later, setLater] = useState(false)
  const [day, setDay] = useState(() => localDay(new Date(), 1))
  const [time, setTime] = useState('09:00')
  const [error, setError] = useState<string | null>(null)
  const active = (students.data ?? []).filter((member) => member.status === 'ACTIVE')
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((entry) => entry !== id) : [...picked, id])

  const send = () => {
    if (!body.trim()) return setError('Mesajı yaz.')
    if (picked.length === 0) return setError('En az bir öğrenci seç.')
    setError(null)
    const done = () => {
      setBody('')
      setPicked([])
    }
    if (!later) {
      confirmAction('Duyuru gönderilsin mi?', `${picked.length} öğrenciye şimdi gidecek.`, 'Gönder', () =>
        broadcast.mutate(
          { body: body.trim(), memberIds: picked },
          {
            onSuccess: (result) => {
              inform('Gönderildi', `${result?.sent ?? picked.length} öğrenciye iletildi.`)
              done()
            },
          },
        ),
      )
      return
    }
    const when = sendAtFrom(day, time)
    if ('error' in when) return setError(when.error)
    schedule.mutate(
      { body: body.trim(), memberIds: picked, sendAt: when.iso },
      {
        onSuccess: () => {
          inform('Zamanlandı', `${picked.length} öğrenciye ${sendAtLabel(when.iso)} gönderilecek.`)
          done()
        },
      },
    )
  }

  return (
    <Card style={{ gap: space.md }}>
      <Heading>Toplu duyuru</Heading>
      <Body muted>Her öğrenciye kendi yazışmasında, ayrı ayrı gider.</Body>
      {students.isLoading ? <Loading /> : null}
      <View style={styles.wrap}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setPicked(picked.length === active.length ? [] : active.map((member) => member.id))}
          style={[styles.chip, picked.length === active.length && active.length > 0 && styles.chipOn]}
        >
          <Text style={styles.chipText}>{picked.length === active.length && active.length > 0 ? 'Seçimi kaldır' : `Tüm aktifler (${active.length})`}</Text>
        </Pressable>
        {active.map((member) => (
          <Pressable
            key={member.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: picked.includes(member.id) }}
            onPress={() => toggle(member.id)}
            style={[styles.chip, picked.includes(member.id) && styles.chipOn]}
          >
            <Text style={[styles.chipText, picked.includes(member.id) && { color: colors.canvas }]}>{member.fullName}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Mesaj" multiline maxLength={4000} value={body} onChangeText={setBody} style={{ minHeight: 100, textAlignVertical: 'top', paddingTop: space.md }} />
      <View style={styles.switchRow}>
        <Text style={[styles.chipText, { flex: 1 }]}>Sonra gönder</Text>
        <Switch accessibilityLabel="Sonra gönder" value={later} onValueChange={setLater} trackColor={{ true: colors.action, false: colors.surfaceHigh }} thumbColor={colors.textPrimary} />
      </View>
      {later ? <DayTimePicker day={day} time={time} onDay={setDay} onTime={setTime} /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {broadcast.isError ? <ErrorText>{broadcast.error.message}</ErrorText> : null}
      {schedule.isError ? <ErrorText>{schedule.error.message}</ErrorText> : null}
      <Button label={later ? 'Zamanla' : `${picked.length} öğrenciye gönder`} busy={broadcast.isPending || schedule.isPending} onPress={send} />
    </Card>
  )
}

function Scheduled() {
  const scheduled = useScheduledMessages()
  const cancel = useCancelScheduled()
  return (
    <Card style={{ gap: space.sm }}>
      <Heading>Zamanlanmış mesajlar</Heading>
      {scheduled.isLoading ? <Loading /> : null}
      {(scheduled.data ?? []).length === 0 && !scheduled.isLoading ? <Body muted>Bekleyen mesaj yok.</Body> : null}
      {(scheduled.data ?? []).map((message) => (
        <View key={message.id} style={styles.row}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
            <Text style={styles.when}>
              {sendAtLabel(message.sendAt)} · {message.memberName}
            </Text>
            <Text style={styles.muted} numberOfLines={2}>
              {message.body}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${message.memberName} mesajını iptal et`} hitSlop={8} onPress={() => cancel.mutate(message.id)}>
            <Text style={styles.delete}>İptal</Text>
          </Pressable>
        </View>
      ))}
      {cancel.isError ? <ErrorText>{cancel.error.message}</ErrorText> : null}
    </Card>
  )
}

function Templates() {
  const templates = useMessageTemplates()
  const save = useSaveMessageTemplate()
  const remove = useDeleteMessageTemplate()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  return (
    <Card style={{ gap: space.sm }}>
      <Heading>Hazır cevaplar</Heading>
      <Body muted>Yazışmada "Hazır cevap" ile kutuya eklenir.</Body>
      {(templates.data ?? []).map((template) => (
        <View key={template.id} style={styles.row}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
            <Text style={styles.title}>{template.title}</Text>
            <Text style={styles.muted} numberOfLines={2}>
              {template.body}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${template.title} hazır cevabını sil`}
            hitSlop={8}
            onPress={() => confirmAction('Hazır cevap silinsin mi?', template.title, 'Sil', () => remove.mutate(template.id))}
          >
            <Text style={styles.delete}>Sil</Text>
          </Pressable>
        </View>
      ))}
      <Field label="Başlık" placeholder="örn. Haftalık takip hatırlatması" value={title} onChangeText={setTitle} maxLength={80} />
      <Field label="Metin" multiline maxLength={4000} value={body} onChangeText={setBody} style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: space.md }} />
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      <Button
        label="Hazır cevap ekle"
        variant="secondary"
        disabled={!title.trim() || !body.trim()}
        busy={save.isPending}
        onPress={() =>
          save.mutate(
            { title: title.trim(), body: body.trim() },
            {
              onSuccess: () => {
                setTitle('')
                setBody('')
              },
            },
          )
        }
      />
    </Card>
  )
}

function Welcome() {
  const welcome = useWelcomeMessage()
  const save = useSaveWelcomeMessage()
  const [text, setText] = useState<string | null>(null)
  const current = welcome.data?.text ?? ''
  // Until the coach types, the box shows what is saved.
  const value = text ?? current
  return (
    <Card style={{ gap: space.sm }}>
      <Heading>Karşılama mesajı</Heading>
      <Body muted>Yeni öğrenci ilk girdiğinde Mesajlar'da bunu görür. Boş bırakırsan gönderilmez.</Body>
      <Field label="Mesaj" multiline maxLength={2000} value={value} onChangeText={setText} style={{ minHeight: 100, textAlignVertical: 'top', paddingTop: space.md }} />
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {save.isSuccess && value === (save.data?.text ?? '') ? <Text style={styles.success}>Kaydedildi.</Text> : null}
      <Button label="Kaydet" variant="secondary" busy={save.isPending} disabled={value === current} onPress={() => save.mutate(value.trim())} />
    </Card>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', maxWidth: '100%' },
  chipOn: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
  chipText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.sm },
  when: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 15 },
  delete: { color: colors.error, fontSize: 15, fontWeight: '700' },
  success: { color: colors.success, fontSize: 15 },
})
