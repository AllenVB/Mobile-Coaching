import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { ErrorText, Loading } from '@/components/ui'
import { daysSince, formatMinutes, percentText, unreadCount } from '@/lib/coachInsights'
import { DISPLAY } from '@/lib/fonts'
import { longDate } from '@/lib/profileForm'
import { useCoachActivity, useCommunicationMetrics, useStoredJson } from '@/lib/siteQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { CoachActivity } from '@/types/coachActivity'

/** Where this phone keeps when the coach last opened "Son girilenler", and what was cleared from it. */
export const ACTIVITY_SEEN_KEY = 's2000.coachActivitySeenAt'
export const ACTIVITY_HIDDEN_KEY = 's2000.coachActivityHidden'

/** The workouts students saved, without the ones the coach cleared on this phone; undefined until both are read. */
export function useVisibleActivity(): { entries: CoachActivity[] | undefined; hidden: string[] | undefined; hide: (next: string[]) => void } {
  const activity = useCoachActivity(25)
  const [hidden, hide] = useStoredJson<string[]>(ACTIVITY_HIDDEN_KEY, [])
  const entries = activity.data && hidden ? activity.data.filter((entry) => !hidden.includes(entry.id)) : undefined
  return { entries, hidden, hide }
}

/**
 * The bell on the Panel (website: CoachActivityBell): how many workouts students saved since the coach last looked on
 * this phone. "Last looked" stays on the phone, so glancing costs no write; another device counts on its own.
 */
export function ActivityBell() {
  const { entries } = useVisibleActivity()
  const [seenAt] = useStoredJson<string | null>(ACTIVITY_SEEN_KEY, null)
  const unread = entries && seenAt !== undefined ? unreadCount(entries, seenAt) : 0
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Son girilenler (${unread} yeni)` : 'Son girilenler'}
      onPress={() => router.push('/son-girilenler')}
      hitSlop={8}
      style={styles.bell}
    >
      <Icon name="bell" size={20} color={colors.textSecondary} />
      {unread > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  )
}

/**
 * "İletişim" (website: CommunicationCard): how the coach and the students are keeping in touch, in four numbers, and who
 * has not been written to (or written) in a week, each a tap away from their thread.
 */
export function CommunicationCard() {
  const metrics = useCommunicationMetrics()
  const [now] = useState(() => Date.now())
  const data = metrics.data
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>{upper('İletişim')}</Text>
        <Text style={styles.small}>Son 7 gün · {data?.activeStudents ?? '…'} aktif öğrenci</Text>
      </View>
      {metrics.isLoading ? <Loading /> : null}
      {metrics.isError ? <ErrorText>Yüklenemedi: {metrics.error.message}</ErrorText> : null}
      {data ? (
        <>
          <View style={styles.grid}>
            <Metric
              label="Öğrenci başına mesaj"
              value={data.messagesPerStudent.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}
              hint={`Sen ${data.coachMessages} · öğrenciler ${data.studentMessages}`}
            />
            <Metric
              label="Ort. cevap süresi"
              value={data.averageReplyMinutes != null ? formatMinutes(data.averageReplyMinutes) : '—'}
              hint={data.waitingOver24h > 0 ? `${data.waitingOver24h} yazışma 24 saatten uzun bekliyor` : `Son 30 gün, ${data.replies} cevap`}
              warn={data.waitingOver24h > 0}
            />
            <Metric
              label="Haftalık takip"
              value={percentText(data.checkInsSubmitted, data.activeStudents)}
              hint={`${longDate(data.checkInWeek)} haftası · ${data.checkInsSubmitted}/${data.activeStudents}`}
            />
            <Metric label="7 gündür sessiz" value={String(data.silentCount)} hint="Bir haftadır yazışılmayan" warn={data.silentCount > 0} />
          </View>
          {data.silent.length > 0 ? (
            <View style={{ gap: space.sm }}>
              <Text style={styles.label}>{upper('Bir hafta yazışılmayanlar')}</Text>
              <View style={styles.chips}>
                {data.silent.map((student) => (
                  <Pressable
                    key={student.memberId}
                    accessibilityRole="link"
                    accessibilityLabel={`${student.fullName} ile yazışmayı aç`}
                    onPress={() => router.push(`/sohbet/${student.memberId}`)}
                    style={styles.chip}
                  >
                    <Text style={styles.chipText}>
                      {student.fullName}
                      <Text style={styles.small}> · {student.lastMessageAt ? `${daysSince(student.lastMessageAt, now)} gün` : 'hiç yazışılmadı'}</Text>
                    </Text>
                  </Pressable>
                ))}
                {data.silentCount > data.silent.length ? <Text style={[styles.small, { alignSelf: 'center' }]}>ve {data.silentCount - data.silent.length} kişi daha</Text> : null}
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  )
}

function Metric({ label, value, hint, warn = false }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.small}>{label}</Text>
      <Text style={[styles.value, warn && { color: colors.warning }]}>{value}</Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  bell: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.onAction, fontSize: 13, fontWeight: '800' },
  card: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outline, padding: space.lg },
  head: { gap: 2, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.sm },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  small: { color: colors.textMuted, fontSize: 13 },
  hint: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  metric: { width: '48%', flexGrow: 1, minWidth: 0, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md, gap: 2 },
  value: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '900' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 38, justifyContent: 'center', maxWidth: '100%' },
  chipText: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
})
