import { useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native'

import { Icon, type IconName } from '@/components/icons'
import { Text, TextInput } from '@/components/Text'
import { AuthedImage } from '@/components/AuthedImage'
import { ErrorText, Loading } from '@/components/ui'
import { VoiceNote, VoiceRecorder } from '@/components/Voice'
import { MAX_MESSAGE_LENGTH, attachmentPath, bodyOf, captionOf, chatRows, dayLabel, timeText } from '@/lib/chat'
import { pickPhoto } from '@/lib/photoFile'
import { useOutbox, useSendAttachment } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import type { Message, MessageSender } from '@/types/message'

/**
 * A conversation between a member and the coach: bubbles (mine on the right, in the brand colour), day separators,
 * "Görüldü" under my newest read message, and the writing bar at the bottom. Newest messages stay at the bottom.
 */
export function Chat({
  messages,
  me,
  loading,
  error,
  emptyText,
  keyboardOffset = 0,
  memberId,
  composerTools,
  initialDraft,
}: {
  messages: Message[] | undefined
  me: MessageSender
  loading: boolean
  error: string | null
  emptyText: string
  keyboardOffset?: number
  /** The member's id when the coach is writing; the member's own thread otherwise. */
  memberId?: string
  /** Extra tools above the writing bar (the coach's saved replies and scheduling); they can read and set the draft. */
  composerTools?: (draft: string, setDraft: (text: string) => void) => React.ReactNode
  /** What the writing box starts with (a topic chip's opening); give the Chat a new key to start over with another. */
  initialDraft?: string
}) {
  const [draft, setDraft] = useState(initialDraft ?? '')
  const [recording, setRecording] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [attachError, setAttachError] = useState<string | null>(null)
  const attachment = useSendAttachment(memberId)
  const outbox = useOutbox(memberId)

  const sendPhoto = async (source: 'camera' | 'library') => {
    setMenuOpen(false)
    setAttachError(null)
    try {
      const photo = await pickPhoto(source, 2048, 0.85)
      if (photo) attachment.mutate({ kind: 'IMAGE', uri: photo.uri, name: 'foto.jpg', type: 'image/jpeg' })
    } catch (cause) {
      setAttachError(cause instanceof Error ? cause.message : 'Fotoğraf alınamadı.')
    }
  }
  const today = todayIso()
  // Inverted list: the newest row first, drawn at the bottom.
  const rows = useMemo(() => chatRows(messages ?? [], me, outbox.outgoing).reverse(), [messages, me, outbox.outgoing])
  const canSend = draft.trim().length > 0

  const send = () => {
    if (!canSend) return
    outbox.send(draft.trim())
    setDraft('')
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={keyboardOffset}>
      {loading ? <Loading /> : null}
      {error ? (
        <View style={{ padding: space.lg }}>
          <ErrorText>{error}</ErrorText>
        </View>
      ) : null}
      <FlatList
        style={styles.flex}
        data={rows}
        inverted
        keyExtractor={(row) => row.key}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          !loading && messages ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{emptyText}</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <Text style={styles.day}>{dayLabel(item.day, today)}</Text>
          ) : item.kind === 'outgoing' ? (
            <View style={[styles.bubbleRow, styles.right]}>
              <View style={[styles.bubble, styles.mine, { opacity: 0.6 }]}>
                <Text style={[styles.body, { color: colors.canvas }]}>{item.entry.body}</Text>
                {item.entry.status === 'sending' ? <Text style={[styles.time, { color: 'rgba(255, 255, 255, 0.72)' }]}>Gönderiliyor…</Text> : null}
              </View>
              {item.entry.status === 'failed' ? (
                <View style={styles.failed}>
                  <Text accessibilityRole="alert" style={styles.failedText}>{item.entry.error ?? 'Gönderilemedi.'}</Text>
                  <View style={styles.failedActions}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Mesajı sil" onPress={() => outbox.discard(item.entry)} hitSlop={6} style={styles.failedAction}>
                      <Text style={styles.failedText}>Sil</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel="Mesajı tekrar gönder" onPress={() => outbox.retry(item.entry)} hitSlop={6} style={styles.failedAction}>
                      <Text style={styles.retry}>Tekrar dene</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={[styles.bubbleRow, item.mine ? styles.right : styles.left]}>
              <View style={[styles.bubble, item.mine ? styles.mine : styles.theirs]}>
                {item.message.attachment?.kind === 'IMAGE' ? (
                  <AuthedImage path={attachmentPath(item.message.id, me)} style={styles.photo} />
                ) : null}
                {item.message.attachment?.kind === 'AUDIO' ? (
                  <VoiceNote path={attachmentPath(item.message.id, me)} seconds={item.message.attachment.durationSeconds} mine={item.mine} />
                ) : null}
                {!item.message.attachment || captionOf(item.message) ? (
                  <Text style={[styles.body, item.mine && { color: colors.canvas }]}>{captionOf(item.message) ?? bodyOf(item.message)}</Text>
                ) : null}
                <Text style={[styles.time, item.mine && { color: 'rgba(255, 255, 255, 0.72)' }]}>{timeText(item.message.createdAt)}</Text>
              </View>
              {item.seen ? <Text style={styles.seen}>Görüldü</Text> : null}
            </View>
          )
        }
      />
      {attachError || attachment.isError ? (
        <View style={{ paddingHorizontal: space.lg }}>
          <ErrorText>{attachError ?? attachment.error?.message}</ErrorText>
        </View>
      ) : null}
      {composerTools ? composerTools(draft, setDraft) : null}
      {menuOpen ? (
        <View style={styles.menu}>
          <MenuButton icon="camera" label="Kamera" onPress={() => void sendPhoto('camera')} />
          <MenuButton icon="image" label="Galeri" onPress={() => void sendPhoto('library')} />
          <MenuButton
            icon="mic"
            label="Sesli mesaj"
            onPress={() => {
              setMenuOpen(false)
              setAttachError(null)
              setRecording(true)
            }}
          />
        </View>
      ) : null}
      <View style={styles.bar}>
        {recording ? (
          <VoiceRecorder
            onCancel={() => setRecording(false)}
            onError={(message) => {
              setRecording(false)
              setAttachError(message)
            }}
            onDone={(voice) => {
              setRecording(false)
              attachment.mutate({ kind: 'AUDIO', uri: voice.uri, name: voice.name, type: voice.type, durationSeconds: voice.seconds })
            }}
          />
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fotoğraf ya da sesli mesaj ekle"
              accessibilityState={{ expanded: menuOpen, busy: attachment.isPending }}
              disabled={attachment.isPending}
              onPress={() => setMenuOpen(!menuOpen)}
              style={styles.attach}
            >
              {attachment.isPending ? <ActivityIndicator color={colors.primary} /> : <Icon name={menuOpen ? 'close' : 'plus'} size={26} color={colors.textPrimary} />}
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Mesaj yaz"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={MAX_MESSAGE_LENGTH}
              accessibilityLabel="Mesaj"
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gönder"
              accessibilityState={{ disabled: !canSend }}
              disabled={!canSend}
              onPress={send}
              style={({ pressed }) => [styles.send, !canSend && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.94 }] }]}
            >
              <Text style={styles.sendText}>↑</Text>
            </Pressable>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  )
}

function MenuButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.menuButton}>
      <Icon name={icon} size={22} color={colors.primary} />
      <Text style={styles.menuLabel}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  photo: { width: 220, maxWidth: '100%', aspectRatio: 3 / 4, borderRadius: 12, marginBottom: 4 },
  attach: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated },
  menu: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, borderTopColor: colors.border, borderTopWidth: 1 },
  menuButton: { flex: 1, flexBasis: 0, minWidth: 0, alignItems: 'center', gap: 4, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  menuLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  list: { padding: space.lg, gap: space.sm },
  empty: { padding: space.xl, transform: [{ scaleY: -1 }] },
  emptyText: { color: colors.textSecondary, fontSize: 15, textAlign: 'center', lineHeight: 20 },
  day: { alignSelf: 'center', color: colors.textMuted, fontSize: 13, fontWeight: '700', marginVertical: space.sm },
  failed: { alignItems: 'flex-end' },
  failedActions: { flexDirection: 'row', gap: space.lg },
  failedAction: { minHeight: 32, justifyContent: 'center' },
  failedText: { color: colors.error, fontSize: 13, textAlign: 'right' },
  retry: { color: colors.primary, fontSize: 15, fontWeight: '800' },
  bubbleRow: { maxWidth: '82%', gap: 2 },
  left: { alignSelf: 'flex-start' },
  // No alignItems here: a flex-end child sizes to its content and a long link would overflow the bubble.
  right: { alignSelf: 'flex-end' },
  bubble: { borderRadius: 18, paddingHorizontal: space.md, paddingVertical: 9, gap: 2, maxWidth: '100%' },
  mine: { backgroundColor: colors.textPrimary, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.surfaceHigh, borderBottomLeftRadius: 6 },
  body: { color: colors.textPrimary, fontSize: 17, lineHeight: 21 },
  time: { color: colors.textMuted, fontSize: 13, alignSelf: 'flex-end' },
  seen: { color: colors.textMuted, fontSize: 13, alignSelf: 'flex-end' },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    backgroundColor: colors.canvas,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: space.md,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 17,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: colors.onAction, fontSize: 20, fontWeight: '900', marginTop: -2 },
})
