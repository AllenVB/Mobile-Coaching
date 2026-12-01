import { StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Chat } from '@/components/Chat'
import { Eyebrow, Title } from '@/components/ui'
import { useSendMessage, useThread } from '@/lib/queries'
import { colors, space } from '@/lib/theme'

/** The member's conversation with the coach. */
export default function MemberMessages() {
  const thread = useThread()
  const send = useSendMessage()
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Eyebrow>Mesajlar</Eyebrow>
        <Title>Koçun</Title>
      </View>
      <Chat
        messages={thread.data}
        me="MEMBER"
        loading={thread.isLoading}
        error={thread.isError ? thread.error.message : null}
        onSend={(body, done) => send.mutate(body, { onSuccess: done })}
        sending={send.isPending}
        sendError={send.isError ? send.error.message : null}
        emptyText="Koçuna buradan yazabilirsin. Antrenman, beslenme ya da aklına takılan her şey."
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm, gap: space.xs, borderBottomColor: colors.border, borderBottomWidth: 1 },
})
