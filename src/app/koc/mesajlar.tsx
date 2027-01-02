import { router } from 'expo-router'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { Empty, ErrorText, Eyebrow, Loading, Title } from '@/components/ui'
import { dayLabel, dayOf, timeText } from '@/lib/chat'
import { formatMinutes } from '@/lib/coachInsights'
import { useConversations } from '@/lib/queries'
import { useReplyStats } from '@/lib/siteQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import type { ConversationSummary } from '@/types/message'

/** The coach's inbox: threads waiting for a reply first, then the rest by the last message. */
export default function CoachInbox() {
  const threads = useConversations()
  const stats = useReplyStats()
  const shown = (threads.data ?? []).filter((thread) => thread.lastMessageAt)
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <FlatList
        data={shown}
        keyExtractor={(thread) => thread.memberId}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={threads.isRefetching} onRefresh={() => void threads.refetch()} />}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
              <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
                <Eyebrow>Koç</Eyebrow>
                <Title>Mesajlar</Title>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="İletişim araçları: duyuru, zamanlı mesaj, hazır cevaplar"
                onPress={() => router.push('/iletisim')}
                style={styles.tools}
              >
                <Text style={styles.toolsText}>{upper('Araçlar')}</Text>
              </Pressable>
            </View>
            {stats.data && stats.data.averageMinutes != null ? (
              <Text style={styles.stats}>
                Son 30 günde ortalama cevap süren: <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{formatMinutes(stats.data.averageMinutes)}</Text>
                {stats.data.waitingOver24h > 0 ? <Text style={{ color: colors.warning }}> · {stats.data.waitingOver24h} öğrenci 24 saatten uzun süredir bekliyor</Text> : null}
              </Text>
            ) : null}
            {threads.isLoading ? <Loading /> : null}
            {threads.isError ? <ErrorText>{threads.error.message}</ErrorText> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => <ThreadRow thread={item} />}
        ListEmptyComponent={threads.data ? <Empty title="Henüz mesaj yok">Öğrenciler listesinden birine dokunup yazabilirsin.</Empty> : undefined}
      />
    </SafeAreaView>
  )
}

function ThreadRow({ thread }: { thread: ConversationSummary }) {
  const today = todayIso()
  const when = thread.lastMessageAt
    ? dayOf(thread.lastMessageAt) === today
      ? timeText(thread.lastMessageAt)
      : dayLabel(dayOf(thread.lastMessageAt), today)
    : ''
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${thread.fullName} ile mesajlar`}
      onPress={() => router.push({ pathname: '/sohbet/[memberId]', params: { memberId: thread.memberId, ad: thread.fullName } })}
      style={({ pressed }) => [styles.row, thread.awaitingReply && styles.waiting, pressed && { opacity: 0.85 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.top}>
          <Text style={styles.name} numberOfLines={1}>
            {thread.fullName}
          </Text>
          <Text style={styles.when}>{when}</Text>
        </View>
        <Text style={[styles.preview, thread.unreadFromMember > 0 && { color: colors.textPrimary, fontWeight: '700' }]} numberOfLines={2}>
          {thread.lastSender === 'COACH' ? 'Sen: ' : ''}
          {thread.lastMessagePreview ?? ''}
        </Text>
      </View>
      {thread.unreadFromMember > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{thread.unreadFromMember}</Text>
        </View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  tools: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', marginBottom: 4 },
  toolsText: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  stats: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, paddingBottom: space.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderColor: colors.outline,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
  },
  waiting: { borderLeftColor: colors.primary, borderLeftWidth: 3 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  name: { flex: 1, color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  when: { color: colors.textMuted, fontSize: 13 },
  preview: { color: colors.textSecondary, fontSize: 15, lineHeight: 19 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.onAction, fontSize: 13, fontWeight: '900' },
})
