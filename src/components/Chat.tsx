import { useMemo, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

import { ErrorText, Loading } from '@/components/ui'
import { MAX_MESSAGE_LENGTH, bodyOf, chatRows, dayLabel, timeText } from '@/lib/chat'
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
  onSend,
  sending,
  sendError,
  emptyText,
  keyboardOffset = 0,
}: {
  messages: Message[] | undefined
  me: MessageSender
  loading: boolean
  error: string | null
  onSend: (body: string, done: () => void) => void
  sending: boolean
  sendError: string | null
  emptyText: string
  keyboardOffset?: number
}) {
  const [draft, setDraft] = useState('')
  const today = todayIso()
  // Inverted list: the newest row first, drawn at the bottom.
  const rows = useMemo(() => chatRows(messages ?? [], me).reverse(), [messages, me])
  const canSend = draft.trim().length > 0 && !sending

  const send = () => {
    if (!canSend) return
    onSend(draft.trim(), () => setDraft(''))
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
          ) : (
            <View style={[styles.bubbleRow, item.mine ? styles.right : styles.left]}>
              <View style={[styles.bubble, item.mine ? styles.mine : styles.theirs]}>
                <Text style={[styles.body, item.mine && { color: colors.canvas }]}>{bodyOf(item.message)}</Text>
                <Text style={[styles.time, item.mine && { color: 'rgba(10, 8, 7, 0.6)' }]}>{timeText(item.message.createdAt)}</Text>
              </View>
              {item.seen ? <Text style={styles.seen}>Görüldü</Text> : null}
            </View>
          )
        }
      />
      {sendError ? (
        <View style={{ paddingHorizontal: space.lg }}>
          <ErrorText>{sendError}</ErrorText>
        </View>
      ) : null}
      <View style={styles.bar}>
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
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: space.lg, gap: space.sm },
  empty: { padding: space.xl, transform: [{ scaleY: -1 }] },
  emptyText: { color: colors.textSecondary, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  day: { alignSelf: 'center', color: colors.textMuted, fontSize: 12, fontWeight: '700', marginVertical: space.sm },
  bubbleRow: { maxWidth: '82%', gap: 2 },
  left: { alignSelf: 'flex-start' },
  // No alignItems here: a flex-end child sizes to its content and a long link would overflow the bubble.
  right: { alignSelf: 'flex-end' },
  bubble: { borderRadius: 18, paddingHorizontal: space.md, paddingVertical: 9, gap: 2, maxWidth: '100%' },
  mine: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.surfaceHigh, borderBottomLeftRadius: 6 },
  body: { color: colors.textPrimary, fontSize: 15, lineHeight: 21 },
  time: { color: colors.textMuted, fontSize: 11, alignSelf: 'flex-end' },
  seen: { color: colors.textMuted, fontSize: 11, alignSelf: 'flex-end' },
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
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: space.md,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: colors.canvas, fontSize: 22, fontWeight: '900', marginTop: -2 },
})
