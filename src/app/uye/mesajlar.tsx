import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { Chat } from '@/components/Chat'
import { Eyebrow, Title } from '@/components/ui'
import { useSendMessage, useThread } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/** The member's conversation with the coach. */
export default function MemberMessages() {
  const thread = useThread()
  const send = useSendMessage()
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
          <Eyebrow>Mesajlar</Eyebrow>
          <Title>Koçun</Title>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Form kontrol videoları" onPress={() => router.push('/form-kontrol')} style={styles.formCheck}>
          <Text style={styles.formCheckText}>{upper('Form kontrol')}</Text>
        </Pressable>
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.sm,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  formCheck: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', marginBottom: 4 },
  formCheckText: { color: colors.textPrimary, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
})
