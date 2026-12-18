import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { useApi, useAuth } from '@/lib/auth'
import { youtubeVideo } from '@/lib/chat'
import { confirmAction } from '@/lib/confirm'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { shortDate } from '@/lib/workout'
import type { CreateFormCheckInput, FormCheck } from '@/types/formCheck'

function useFormChecks() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'form-checks'],
    queryFn: async () => (await request<FormCheck[]>('/api/member/form-checks')) ?? [],
    enabled: session?.role === 'member',
  })
}

function useFormCheckChange<T>(send: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: send, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['member', 'form-checks'] }) })
}

/**
 * Form check videos, as on the website: the member films 1–3 reps, uploads them to YouTube as unlisted and sends the
 * link with the exercise; the coach answers on the card. The server takes YouTube links only.
 */
export default function FormChecks() {
  const request = useApi()
  const checks = useFormChecks()
  const create = useFormCheckChange((body: CreateFormCheckInput) => request<FormCheck>('/api/member/form-checks', { method: 'POST', body }))
  const remove = useFormCheckChange((id: string) => request<void>(`/api/member/form-checks/${id}`, { method: 'DELETE' }))
  const [exerciseName, setExerciseName] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    if (!exerciseName.trim()) {
      setError('Hareketin adını yaz.')
      return
    }
    if (!youtubeVideo(videoUrl)) {
      setError('Geçerli bir YouTube bağlantısı yapıştır (youtu.be/… ya da youtube.com/…).')
      return
    }
    setError(null)
    create.mutate(
      { exerciseName: exerciseName.trim(), videoUrl: videoUrl.trim(), note: note.trim() || null },
      {
        onSuccess: () => {
          setExerciseName('')
          setVideoUrl('')
          setNote('')
        },
      },
    )
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space.md }}>
          <Text style={styles.heading}>{upper('Nasıl gönderilir?')}</Text>
          <Body muted>1. Hareketi yandan ya da önden, tüm vücudun görünecek şekilde 1–3 tekrar çek.</Body>
          <Body muted>2. YouTube'a "Listelenmemiş" olarak yükle — yalnızca bağlantıyı bilen izleyebilir.</Body>
          <Body muted>3. Bağlantıyı aşağıya yapıştır.</Body>
          <Field label="Hareket" placeholder="örn. Squat" value={exerciseName} onChangeText={setExerciseName} maxLength={120} />
          <Field label="YouTube bağlantısı" placeholder="https://youtu.be/…" autoCapitalize="none" keyboardType="url" value={videoUrl} onChangeText={setVideoUrl} maxLength={500} />
          <Field
            label="Not (isteğe bağlı)"
            placeholder="Neye baktırmak istiyorsun? Ağırlık, hangi tekrar, nerede zorlanıyorsun…"
            multiline
            maxLength={2000}
            value={note}
            onChangeText={setNote}
            style={{ minHeight: 90, textAlignVertical: 'top', paddingTop: space.md }}
          />
          {error ? <ErrorText>{error}</ErrorText> : null}
          {create.isError ? <ErrorText>{create.error.message}</ErrorText> : null}
          <Button label={create.isPending ? 'Gönderiliyor…' : 'Koça gönder'} busy={create.isPending} onPress={submit} />
        </Card>

        {checks.isLoading ? <Loading /> : null}
        {checks.isError ? <ErrorText>{checks.error.message}</ErrorText> : null}
        {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
        {checks.data?.length === 0 ? <Empty title="Henüz form videosu göndermedin" /> : null}
        {checks.data?.map((check) => (
          <Card key={check.id} style={{ gap: space.sm }}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{check.exerciseName}</Text>
              <Text style={styles.muted}>{shortDate(check.createdAt.slice(0, 10))}</Text>
            </View>
            {check.video ? (
              <Button
                label="Videoyu aç"
                variant="secondary"
                onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${check.video!.id}${check.video!.startSeconds ? `&t=${check.video!.startSeconds}s` : ''}`)}
              />
            ) : null}
            {check.note ? <Body muted>{check.note}</Body> : null}
            {check.coachReply ? (
              <View style={styles.reply}>
                <Text style={styles.replyLabel}>{upper('Koçunun yanıtı')}</Text>
                <Body>{check.coachReply}</Body>
              </View>
            ) : (
              <Text style={styles.muted}>Koçun henüz yanıtlamadı.</Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${check.exerciseName} videosunu sil`}
              onPress={() => confirmAction('Video silinsin mi?', `${check.exerciseName} form kontrolü silinecek.`, 'Sil', () => remove.mutate(check.id))}
              style={{ alignSelf: 'flex-start', paddingVertical: space.xs }}
            >
              <Text style={styles.delete}>Sil</Text>
            </Pressable>
          </Card>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  muted: { color: colors.textMuted, fontSize: 13 },
  reply: { borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.3)', backgroundColor: 'rgba(255, 107, 44, 0.06)', borderRadius: radius.md, padding: space.md, gap: space.xs },
  replyLabel: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  delete: { color: colors.error, fontSize: 13, fontWeight: '700' },
})
