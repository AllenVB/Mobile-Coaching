import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { MemberAppointments } from '@/components/appointments'
import { Chat } from '@/components/Chat'
import { FormCheckPanel } from '@/components/FormCheckPanel'
import { Text } from '@/components/Text'
import { Eyebrow, Segmented, Title } from '@/components/ui'
import { useSendMessage, useThread, useUnread } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

const SECTIONS = [
  { value: 'mesaj', label: 'Mesaj' },
  { value: 'form', label: 'Hareket formu' },
  { value: 'randevu', label: 'Randevu' },
] as const

type Section = (typeof SECTIONS)[number]['value']

/** Quick starts, as on the website: one tap fills the box with the opening of a question. Nothing about paying. */
const TOPICS = [
  { label: 'Antrenman sorusu', draft: 'Antrenmanla ilgili bir sorum var: ' },
  { label: 'Beslenme sorusu', draft: 'Beslenmeyle ilgili bir sorum var: ' },
  { label: 'İstek / şikayet', draft: 'Programla ilgili isteğim / şikayetim: ' },
  { label: 'Üyelik sorusu', draft: 'Üyeliğimle ilgili bir sorum var: ' },
]

function sectionOf(value: string | undefined): Section {
  return SECTIONS.find((section) => section.value === value)?.value ?? 'mesaj'
}

/**
 * "Mesajlar" (website: MemberMessagesPage): the conversation with the coach, a lift's video for the coach to look at,
 * and a call with the coach. `?sekme=form|randevu` opens a section (notifications land there).
 */
export default function MemberMessages() {
  const { sekme } = useLocalSearchParams<{ sekme?: string }>()
  // The section the member picked, until the address asks for another one.
  const [picked, setPicked] = useState<{ sekme: string | undefined; section: Section } | null>(null)
  const section = picked && picked.sekme === sekme ? picked.section : sectionOf(sekme)
  const unread = useUnread().data?.unread ?? 0

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Eyebrow>Mesajlar</Eyebrow>
        <Title>Koçun</Title>
        <Text style={styles.hint}>{unread > 0 ? `${unread} yeni yanıtın var.` : 'Yazdıklarını koçun okuyup buradan yanıtlar.'}</Text>
        <Segmented options={[...SECTIONS]} value={section} onChange={(next) => setPicked({ sekme, section: next })} />
      </View>
      {section === 'mesaj' ? <Conversation /> : null}
      {section !== 'mesaj' ? (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {section === 'form' ? <FormCheckPanel /> : <MemberAppointments />}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : null}
    </SafeAreaView>
  )
}

function Conversation() {
  const thread = useThread()
  const send = useSendMessage()
  const [draft, setDraft] = useState('')
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.topicStrip} contentContainerStyle={styles.topics}>
        {TOPICS.map((topic) => (
          <Pressable key={topic.label} accessibilityRole="button" onPress={() => setDraft(topic.draft)} style={styles.topic}>
            <Text style={styles.topicText}>{upper(topic.label)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Chat
        // A topic chip starts the writing box over with its opening.
        key={draft}
        initialDraft={draft || undefined}
        messages={thread.data}
        me="MEMBER"
        loading={thread.isLoading}
        error={thread.isError ? thread.error.message : null}
        onSend={(body, done) => send.mutate(body, { onSuccess: done })}
        sending={send.isPending}
        sendError={send.isError ? send.error.message : null}
        emptyText="Henüz mesaj yok. İlk mesajı sen yazabilirsin; yukarıdaki konulardan birine dokunmak başlamayı kolaylaştırır."
      />
    </>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md, borderBottomColor: colors.border, borderBottomWidth: 1 },
  hint: { color: colors.textSecondary, fontSize: 13 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  topicStrip: { flexGrow: 0 },
  topics: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  topic: { borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center' },
  topicText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
})
