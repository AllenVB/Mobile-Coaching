import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Button, Empty, ErrorText, Loading } from '@/components/ui'
import { timeText } from '@/lib/chat'
import { confirmAction } from '@/lib/confirm'
import { appRouteFor } from '@/lib/notificationLinks'
import { useNotificationChange, useNotifications } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import { shortDate } from '@/lib/workout'

/** What the coach and the site told the member, newest first; opening the list marks them read. */
export default function Notifications() {
  const list = useNotifications()
  const change = useNotificationChange()
  const queryClient = useQueryClient()
  const hasUnread = list.data?.some((entry) => entry.unread) ?? false
  const { mutate } = change

  useEffect(() => {
    if (!hasUnread) return
    // Read once seen; the list refreshes, and the bell's number goes.
    mutate({ kind: 'read' }, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['member', 'notifications', 'unread'] }) })
  }, [hasUnread, mutate, queryClient])

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {list.isLoading ? <Loading /> : null}
      {list.isError ? <ErrorText>{list.error.message}</ErrorText> : null}
      {change.isError ? <ErrorText>{change.error.message}</ErrorText> : null}
      {list.data?.length === 0 ? <Empty title="Bildirim yok">Koçun yanıtladığında ya da yeni bir şey olduğunda burada görünür.</Empty> : null}
      {list.data?.map((entry) => (
        <View key={entry.id} style={[styles.row, entry.unread && styles.unread]}>
          <Pressable accessibilityRole="link" accessibilityLabel={entry.title} onPress={() => router.push(appRouteFor(entry.linkPath))} style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
            <Text style={styles.title}>{entry.title}</Text>
            <Text style={styles.time}>
              {shortDate(entry.createdAt.slice(0, 10))} · {timeText(entry.createdAt)}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${entry.title} bildirimini sil`} hitSlop={8} onPress={() => change.mutate({ kind: 'delete', id: entry.id })}>
            <Text style={styles.delete}>Sil</Text>
          </Pressable>
        </View>
      ))}
      {(list.data?.length ?? 0) > 0 ? (
        <Button label="Tümünü temizle" variant="ghost" onPress={() => confirmAction('Bildirimler silinsin mi?', 'Bütün bildirimlerin silinecek.', 'Temizle', () => change.mutate({ kind: 'clear' }))} />
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.sm, paddingBottom: space.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline },
  unread: { borderColor: 'rgba(255, 107, 44, 0.45)' },
  title: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  time: { color: colors.textMuted, fontSize: 13 },
  delete: { color: colors.error, fontSize: 15, fontWeight: '700' },
})
