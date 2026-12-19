import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text, TextInput } from '@/components/Text'
import { Button, Empty, ErrorText, Eyebrow, Loading, Pill, Title } from '@/components/ui'
import { useStudents } from '@/lib/queries'
import { fold } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { formatMemberNumber, type Member } from '@/types/member'

export default function Students() {
  const students = useStudents()
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const needle = fold(query.trim())
    const list = students.data ?? []
    if (!needle) return list
    return list.filter((member) => fold(`${member.fullName} ${member.email} ${member.memberNumber}`).includes(needle))
  }, [students.data, query])

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <FlatList
        data={shown}
        keyExtractor={(member) => member.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={students.isRefetching} onRefresh={() => void students.refetch()} />}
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
            {students.isLoading ? <Loading /> : null}
            {students.isError ? <ErrorText>{students.error.message}</ErrorText> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => <StudentRow member={item} />}
        ListEmptyComponent={students.data ? <Empty title={query ? 'Aramaya uyan öğrenci yok' : 'Henüz öğrenci yok'} /> : undefined}
      />
    </SafeAreaView>
  )
}

function StudentRow({ member }: { member: Member }) {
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
      </View>
      <Pill label={active ? 'Aktif' : 'Onay bekliyor'} tone={active ? 'success' : 'muted'} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, paddingBottom: space.xxl },
  muted: { color: colors.textSecondary, fontSize: 13 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  search: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: space.lg,
    fontSize: 15,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
  },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontSize: 17, fontWeight: '900' },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
})
