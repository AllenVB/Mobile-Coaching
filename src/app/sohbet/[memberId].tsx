import { Stack, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'

import { Chat } from '@/components/Chat'
import { ThreadTools } from '@/components/ThreadTools'
import { useSendMessage, useStudents, useThread } from '@/lib/queries'
import { colors } from '@/lib/theme'

/** The coach's conversation with one member. */
export default function CoachThread() {
  const { memberId, ad } = useLocalSearchParams<{ memberId: string; ad?: string }>()
  const students = useStudents()
  const thread = useThread(memberId)
  const send = useSendMessage(memberId)
  const name = ad ?? students.data?.find((member) => member.id === memberId)?.fullName ?? 'Mesajlar'
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Stack.Screen options={{ title: name }} />
      <Chat
        messages={thread.data}
        me="COACH"
        loading={thread.isLoading}
        error={thread.isError ? thread.error.message : null}
        onSend={(body, done) => send.mutate(body, { onSuccess: done })}
        sending={send.isPending}
        sendError={send.isError ? send.error.message : null}
        emptyText="Henüz mesaj yok. İlk mesajı sen yaz."
        keyboardOffset={90}
        memberId={memberId}
        composerTools={(draft, setDraft) => <ThreadTools memberId={memberId} draft={draft} setDraft={setDraft} />}
      />
    </View>
  )
}
