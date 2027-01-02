import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { ACTIVITY_SEEN_KEY, useVisibleActivity } from '@/components/coachPanel'
import { Text } from '@/components/Text'
import { Body, Button, Empty, Loading } from '@/components/ui'
import { studentRoute } from '@/lib/attentionLinks'
import { relativeTime, summariseSets, withHidden } from '@/lib/coachInsights'
import { useStoredJson } from '@/lib/siteQueries'
import { colors, radius, space } from '@/lib/theme'

/**
 * "Son girilenler" (website: CoachActivityBell's panel): the workouts students saved, newest first. Opening it is reading
 * it: the newest entry's own time is kept, not "now", so a workout that lands while it is open still counts as new.
 * Clearing an entry only takes it off this list on this phone; the workout stays in the student's record.
 */
export default function RecentEntries() {
  const { entries, hidden, hide } = useVisibleActivity()
  const [seenAt, setSeenAt] = useStoredJson<string | null>(ACTIVITY_SEEN_KEY, null)
  const [now] = useState(() => Date.now())
  const newest = entries?.[0]?.recordedAt ?? null

  useEffect(() => {
    if (newest && seenAt !== undefined && (seenAt === null || newest > seenAt)) setSeenAt(newest)
    // Only a newer entry moves the mark.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest, seenAt])

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Body muted>Öğrencilerin kaydettiği antrenmanlar. Dokununca öğrencinin antrenmanları açılır.</Body>
      {!entries ? <Loading /> : null}
      {entries && entries.length === 0 ? <Empty title="Henüz kayıt yok" /> : null}
      {entries && entries.length > 0 && hidden ? <Button label="Listeyi temizle" variant="ghost" onPress={() => hide(withHidden(hidden, entries.map((entry) => entry.id)))} /> : null}
      {entries?.map((entry) => (
        <View key={entry.id} style={styles.row}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${entry.memberName}, ${entry.dayName}`}
            onPress={() => router.push(studentRoute(entry.memberId, 'antrenman'))}
            style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}
          >
            <View style={styles.top}>
              <Text style={styles.name} numberOfLines={1}>
                {entry.memberName}
              </Text>
              <Text style={styles.time}>{relativeTime(entry.recordedAt, now)}</Text>
            </View>
            <Text style={styles.detail}>
              {entry.dayName} · {entry.sets.length} set
            </Text>
            <Text style={styles.sets} numberOfLines={2}>
              {summariseSets(entry.sets)}
            </Text>
          </Pressable>
          {hidden ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${entry.memberName} kaydını listeden kaldır`} hitSlop={8} onPress={() => hide(withHidden(hidden, [entry.id]))}>
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.sm, paddingBottom: space.xxl },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  name: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  time: { color: colors.textMuted, fontSize: 13 },
  detail: { color: colors.textSecondary, fontSize: 15 },
  sets: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  remove: { color: colors.textMuted, fontSize: 17, paddingHorizontal: 4 },
})
