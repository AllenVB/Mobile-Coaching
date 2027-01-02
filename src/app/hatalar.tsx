import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Loading } from '@/components/ui'
import { useClientErrors, useDeleteClientError } from '@/lib/coachQueries'
import { confirmAction } from '@/lib/confirm'
import { colors, space } from '@/lib/theme'
import type { ClientError } from '@/types/overview'

const when = (iso: string) => new Date(iso).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** What broke on people's phones, newest first, for whoever fixes the app. It does not say who it happened to. */
export default function ClientErrors() {
  const errors = useClientErrors()
  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={errors.isRefetching} onRefresh={() => void errors.refetch()} />}
      >
        <Body muted>Uygulamanın öğrencilerde ya da sende verdiği hatalar. Kimde olduğu tutulmaz; kayıtlar 90 gün sonra silinir.</Body>
        {errors.isLoading ? <Loading /> : null}
        {errors.isError ? <ErrorText>{errors.error.message}</ErrorText> : null}
        {errors.data === null ? <Empty title="Sunucu güncellemesi bekleniyor">Liste, sunucunun yeni sürümü yayına alınınca dolacak.</Empty> : null}
        {errors.data?.length === 0 ? <Empty title="Kayıtlı hata yok" /> : null}
        {errors.data?.map((error) => <ErrorCard key={error.id} error={error} />)}
      </ScrollView>
    </SafeAreaView>
  )
}

function ErrorCard({ error }: { error: ClientError }) {
  const [open, setOpen] = useState(false)
  const remove = useDeleteClientError()
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.message} selectable>{error.message}</Text>
      <Text style={styles.small}>
        {error.occurrences} kez · son {when(error.lastSeenAt)}
        {error.fatal ? ' · uygulamayı durdurdu' : ''}
      </Text>
      <Text style={styles.small}>{[error.screen, error.platform, error.appVersion].filter(Boolean).join(' · ')}</Text>
      {error.stack ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={8} onPress={() => setOpen(!open)}>
          <Text style={styles.more}>{open ? 'Ayrıntıyı gizle' : 'Ayrıntı'}</Text>
        </Pressable>
      ) : null}
      {open ? <Text style={styles.small} selectable>{error.stack}</Text> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      <Button
        label="Kaydı sil"
        variant="ghost"
        busy={remove.isPending}
        onPress={() => confirmAction('Kayıt silinsin mi?', 'Aynı hata yine olursa yeniden listelenir.', 'Sil', () => remove.mutate(error.id))}
      />
    </Card>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  message: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  more: { color: colors.primary, fontSize: 15, fontWeight: '700' },
})
