import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'

import { Body, Button, ErrorText, Field, Loading } from '@/components/ui'
import { useChangeSummary } from '@/lib/planQueries'
import { useSendMessage } from '@/lib/queries'
import { colors, space } from '@/lib/theme'

/**
 * "Öğrenciye bildir" (website: NotifyStudentDialog): a message that says what changed in the active plan since its
 * previous day ("Bench 80 → 82,5 kg"), written by the server from the plan history. The coach edits it and sends it into
 * the student's thread, which also notifies their phone.
 */
export default function NotifyStudent() {
  const { planId, uye } = useLocalSearchParams<{ planId: string; uye: string }>()
  const summary = useChangeSummary(planId)
  const send = useSendMessage(uye)
  const [text, setText] = useState<string | null>(null)
  const body = text ?? summary.data?.text ?? ''

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Body muted>Değişiklikleri senin ağzından yazdık; düzeltip gönder. Mesajlar'a düşer, öğrencinin telefonuna bildirim gider.</Body>
        {summary.isLoading ? <Loading /> : null}
        {summary.isError ? <ErrorText>Özet hazırlanamadı: {summary.error.message}. Mesajı kendin yazabilirsin.</ErrorText> : null}
        {send.isSuccess ? (
          <>
            <Body>Gönderildi.</Body>
            <Button label="Kapat" onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Field
              label="Mesaj"
              multiline
              maxLength={4000}
              value={body}
              onChangeText={setText}
              style={{ minHeight: 220, textAlignVertical: 'top', paddingTop: space.md }}
            />
            {send.isError ? <ErrorText>{send.error.message}</ErrorText> : null}
            <Button label="Gönder" disabled={body.trim() === ''} busy={send.isPending} onPress={() => send.mutate(body.trim())} />
            <Button label="Vazgeç" variant="ghost" disabled={send.isPending} onPress={() => router.back()} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
})
