import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Chips } from '@/components/form'
import { Text, TextInput } from '@/components/Text'
import { Button, Empty, ErrorText, Eyebrow, Loading, Pill, Title } from '@/components/ui'
import { useAttention, useMemberOverview } from '@/lib/coachQueries'
import { useStudents } from '@/lib/queries'
import { useRefreshAll } from '@/lib/refresh'
import { STUDENT_ORDERS, arrangeStudents, studentEntries, studentFacts, studentFilters, type StudentEntry, type StudentFact, type StudentFilter, type StudentOrder } from '@/lib/studentList'
import { colors, radius, space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import { formatMemberNumber } from '@/types/member'

const FACT_COLOR: Record<StudentFact['tone'], string> = { plain: colors.textMuted, warn: colors.warning, bad: colors.error }

/**
 * The coach's students, each with the last workout and the membership's end. The first row of chips picks who to see,
 * the second the order; the search looks inside the chosen group.
 */

export default function Students() {
  const students = useStudents()
  const [query, setQuery] = useState('')
  const overview = useMemberOverview()
  const attention = useAttention()
  const [filter, setFilter] = useState<StudentFilter>('hepsi')
  const [order, setOrder] = useState<StudentOrder>('yeni')
  const { refreshing, refresh } = useRefreshAll()
  const today = todayIso()
  const entries = useMemo(
    () => studentEntries(students.data ?? [], overview.data, (attention.data?.items ?? []).map((item) => item.memberId)),
    [students.data, overview.data, attention.data],
  )
  const shown = useMemo(() => arrangeStudents(entries, { query, filter, order, today }), [entries, query, filter, order, today])

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <FlatList
        data={shown}
        keyExtractor={(entry) => entry.member.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.md }}>
            <View style={styles.head}>
              <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
                <Eyebrow>Koç</Eyebrow>
                <Title>Öğrenciler</Title>
                {students.data ? <Text style={styles.muted}>{students.data.length} öğrenci</Text> : null}
              </View>
              <Button label="+ Yeni" variant="secondary" onPress={() => router.push('/ogrenci/yeni')} />
            </View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Ad, e-posta ya da numara ara"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Öğrenci ara"
              autoCapitalize="none"
              style={styles.search}
            />
            {entries.length > 1 ? (
              <>
                <Chips label="Öğrenci süz" options={studentFilters(entries, filter, today)} value={filter} onChange={setFilter} />
                {overview.data ? (
                  <View style={{ gap: space.xs }}>
                    <Text style={styles.muted}>Sırala</Text>
                    <Chips label="Sırala" options={STUDENT_ORDERS} value={order} onChange={setOrder} />
                  </View>
                ) : null}
              </>
            ) : null}
            {students.isLoading ? <Loading /> : null}
            {students.isError ? <ErrorText>{students.error.message}</ErrorText> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => <StudentRow entry={item} today={today} />}
        ListEmptyComponent={students.data ? <Empty title={entries.length === 0 ? 'Henüz öğrenci yok' : query ? 'Aramaya uyan öğrenci yok' : 'Bu grupta öğrenci yok'} /> : undefined}
      />
    </SafeAreaView>
  )
}

function StudentRow({ entry, today }: { entry: StudentEntry; today: string }) {
  const { member } = entry
  const facts = studentFacts(entry, today)
  const active = member.status === 'ACTIVE'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${member.fullName} dosyasını aç`}
      onPress={() => router.push({ pathname: '/ogrenci/[memberId]', params: { memberId: member.id } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{member.fullName.trim().charAt(0).toLocaleUpperCase('tr-TR')}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name} numberOfLines={1}>
          {member.fullName}
        </Text>
        <Text style={styles.muted} numberOfLines={1}>
          {formatMemberNumber(member.memberNumber)} · {member.email}
        </Text>
        {facts.length > 0 ? (
          <View style={styles.facts}>
            {facts.map((fact) => (
              <Text key={fact.text} style={[styles.fact, { color: FACT_COLOR[fact.tone] }]}>{fact.text}</Text>
            ))}
          </View>
        ) : null}
      </View>
      <Pill label={active ? 'Aktif' : 'Onay bekliyor'} tone={active ? 'success' : 'muted'} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, paddingBottom: space.xxl },
  muted: { color: colors.textSecondary, fontSize: 15 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  search: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: space.lg,
    fontSize: 17,
  },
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
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontSize: 17, fontWeight: '900' },
  name: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  fact: { fontSize: 13, lineHeight: 19, fontWeight: '600' },
})
