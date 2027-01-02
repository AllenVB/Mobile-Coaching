import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { TemplatePicker } from '@/components/comms'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Field, Loading, Pill } from '@/components/ui'
import { VoiceNote } from '@/components/Voice'
import { studentRoute } from '@/lib/attentionLinks'
import { attachmentPath, bodyOf, captionOf, dayLabel, dayOf, MAX_MESSAGE_LENGTH, timeText } from '@/lib/chat'
import { useAnswerQueueItem, useReplyQueue } from '@/lib/coachQueries'
import { tapSuccess } from '@/lib/haptics'
import { itemKey, nextItem, REPLY_KIND_LABELS, waitingText } from '@/lib/replyQueue'
import { formatWeek, weekEnd } from '@/lib/tracking'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import { CHECK_IN_SCALES } from '@/types/checkIn'
import type { ReplyQueueItem } from '@/types/replyQueue'

/** The server's limit for an answer under a check-in or a form video. */
const MAX_REPLY_LENGTH = 3000

/**
 * One queue for everything a student waits for: messages, weekly notes and form videos, longest waiting first. Answer one
 * and the next is there; "Sonraya bırak" keeps it waiting and goes on.
 */
export default function ReplyQueue() {
  const queue = useReplyQueue()
  const [handled, setHandled] = useState<ReadonlySet<string>>(new Set())
  const [later, setLater] = useState<ReadonlySet<string>>(new Set())
  const items = queue.data ?? []
  const passed = new Set([...handled, ...later])
  const current = nextItem(items, passed)
  const left = items.filter((item) => !passed.has(itemKey(item))).length
  const putOff = items.filter((item) => later.has(itemKey(item)) && !handled.has(itemKey(item))).length

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {queue.isLoading ? <Loading /> : null}
        {queue.isError && !queue.data ? <ErrorText>{queue.error.message}</ErrorText> : null}
        {queue.data === null ? <Empty title="Çok yakında">Yanıt sırası sunucu güncellenince burada açılacak. O zamana kadar Mesajlar ve öğrenci dosyasından yanıtlayabilirsin.</Empty> : null}
        {current ? (
          <>
            <Text style={styles.left}>{left === 1 ? 'Son bir yanıt' : `${left} yanıt bekliyor`}</Text>
            <QueueCard
              key={itemKey(current)}
              item={current}
              onDone={() => setHandled(new Set([...handled, itemKey(current)]))}
              onLater={() => setLater(new Set([...later, itemKey(current)]))}
            />
          </>
        ) : null}
        {queue.data && !current && putOff === 0 ? <Empty title="Sıra bitti">Yanıt bekleyen kimse yok. Yeni mesaj, haftalık not ya da form videosu gelince burada görünür.</Empty> : null}
        {queue.data && !current && putOff > 0 ? (
          <Card style={{ gap: space.md }}>
            <Body>Sonraya bıraktığın {putOff} yanıt var.</Body>
            <Button label="Onlara dön" onPress={() => setLater(new Set())} />
          </Card>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function QueueCard({ item, onDone, onLater }: { item: ReplyQueueItem; onDone: () => void; onLater: () => void }) {
  const answer = useAnswerQueueItem()
  const [text, setText] = useState('')
  const [templates, setTemplates] = useState(false)
  const [openedAt] = useState(() => Date.now())
  const send = (reply: string) =>
    answer.mutate(
      { item, reply },
      {
        onSuccess: () => {
          tapSuccess()
          onDone()
        },
      },
    )

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.head}>
        <Pressable accessibilityRole="link" accessibilityLabel={`${item.fullName} dosyasını aç`} onPress={() => router.push(studentRoute(item.memberId))} style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
          <Text style={styles.name}>{item.fullName}</Text>
          <Text style={styles.muted}>{waitingText(item.waitingSince, openedAt)}</Text>
        </Pressable>
        <Pill label={REPLY_KIND_LABELS[item.kind]} />
      </View>

      <Content item={item} />

      <Field
        label="Yanıtın"
        multiline
        maxLength={item.kind === 'MESSAGE' ? MAX_MESSAGE_LENGTH : MAX_REPLY_LENGTH}
        value={text}
        onChangeText={setText}
        style={{ minHeight: 96, textAlignVertical: 'top', paddingTop: space.md }}
      />
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: templates }} hitSlop={8} onPress={() => setTemplates(!templates)}>
        <Text style={styles.link}>{templates ? 'Hazır cevapları kapat' : 'Hazır cevap seç'}</Text>
      </Pressable>
      {templates ? (
        <TemplatePicker
          onPick={(body) => {
            setText(text.trim() ? `${text.trim()}\n${body}` : body)
            setTemplates(false)
          }}
        />
      ) : null}
      {answer.isError ? <ErrorText>{answer.error.message}</ErrorText> : null}
      <Button label="Gönder ve sıradakine geç" busy={answer.isPending} disabled={!text.trim()} onPress={() => send(text.trim())} />
      <View style={styles.actions}>
        {item.kind === 'MESSAGE' ? <SmallAction label="Yanıt gerekmiyor" disabled={answer.isPending} onPress={() => send('')} /> : null}
        <SmallAction label="Sonraya bırak" disabled={answer.isPending} onPress={onLater} />
        {item.kind === 'MESSAGE' ? (
          <SmallAction label="Sohbeti aç" disabled={answer.isPending} onPress={() => router.push({ pathname: '/sohbet/[memberId]', params: { memberId: item.memberId, ad: item.fullName } })} />
        ) : null}
      </View>
    </Card>
  )
}

/** What the student sent, whole: nothing has to be opened to answer it, except a form video. */
function Content({ item }: { item: ReplyQueueItem }) {
  const { checkIn, formCheck } = item
  if (checkIn) {
    return (
      <View style={{ gap: space.sm }}>
        <Text style={styles.label}>{upper(formatWeek({ start: checkIn.weekStart, end: weekEnd(checkIn.weekStart) }))}</Text>
        <View style={styles.pills}>
          {CHECK_IN_SCALES.map((scale) => (
            <Pill key={scale.key} label={`${scale.label} ${checkIn[scale.key]}/5`} />
          ))}
          {checkIn.dietAdherencePercent !== null ? <Pill label={`Uyum %${checkIn.dietAdherencePercent}`} /> : null}
        </View>
        <View style={styles.bubble}>
          <Body>{checkIn.note}</Body>
        </View>
      </View>
    )
  }
  if (formCheck) {
    const video = formCheck.video
    return (
      <View style={{ gap: space.sm }}>
        <Text style={styles.exercise}>{formCheck.exerciseName}</Text>
        {video ? (
          <Button
            label="Videoyu aç"
            variant="secondary"
            onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${video.id}${video.startSeconds ? `&t=${video.startSeconds}s` : ''}`)}
          />
        ) : null}
        {formCheck.note ? (
          <View style={styles.bubble}>
            <Body>{formCheck.note}</Body>
          </View>
        ) : null}
      </View>
    )
  }
  const today = todayIso()
  return (
    <View style={{ gap: space.sm }}>
      {(item.messages ?? []).map((message) => (
        <View key={message.id} style={styles.bubble}>
          {message.attachment?.kind === 'IMAGE' ? <AuthedImage path={attachmentPath(message.id, 'COACH')} style={styles.photo} /> : null}
          {message.attachment?.kind === 'AUDIO' ? <VoiceNote path={attachmentPath(message.id, 'COACH')} seconds={message.attachment.durationSeconds} mine={false} /> : null}
          {!message.attachment || captionOf(message) ? <Body>{captionOf(message) ?? bodyOf(message)}</Body> : null}
          <Text style={styles.time}>
            {dayLabel(dayOf(message.createdAt), today)} {timeText(message.createdAt)}
          </Text>
        </View>
      ))}
    </View>
  )
}

function SmallAction({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  left: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  name: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  muted: { color: colors.textMuted, fontSize: 15 },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  exercise: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  bubble: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md, gap: space.xs },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius.sm },
  time: { color: colors.textMuted, fontSize: 13 },
  link: { color: colors.primary, fontSize: 15, fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  action: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center' },
  actionText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
})
