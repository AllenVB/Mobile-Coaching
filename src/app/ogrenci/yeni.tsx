import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'

import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { Body, Button, ErrorText, Field } from '@/components/ui'
import { useCreateStudent } from '@/lib/coachQueries'
import { confirmAction } from '@/lib/confirm'
import { EMPTY_NEW_STUDENT, validateNewStudent, type NewStudentDraft, type NewStudentErrors } from '@/lib/studentAdmin'
import { colors, space } from '@/lib/theme'
import { genderLabel, GENDERS } from '@/types/member'

/**
 * The coach opens a student's account (website: NewMemberPage → CreateMemberForm). The student gets a six-digit code
 * by e-mail; the account is complete once it is confirmed, by the student in the app or by the coach in the file. No
 * height or weight: they are health data, which the student enters with the consent. Nothing is sent before the coach
 * confirms the summary, because creating the account mails that person.
 */
export default function NewStudent() {
  const create = useCreateStudent()
  const [draft, setDraft] = useState<NewStudentDraft>(EMPTY_NEW_STUDENT)
  const [errors, setErrors] = useState<NewStudentErrors>({})
  const set = (key: keyof NewStudentDraft) => (value: string) => setDraft({ ...draft, [key]: value })

  const submit = () => {
    const result = validateNewStudent(draft)
    if (result.errors) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    const body = result.body
    const summary = [
      `E-posta: ${body.email}`,
      `Ad soyad: ${body.fullName}`,
      `Telefon: ${body.phone || '—'}`,
      `Cinsiyet: ${genderLabel(body.gender)}`,
      `Yaş: ${body.age ?? '—'}`,
      '',
      'Onaylarsan bu adrese onay kodu içeren bir e-posta gider.',
    ].join('\n')
    confirmAction('Öğrenci oluşturulsun mu?', summary, 'Evet, oluştur', () =>
      create.mutate(body, {
        onSuccess: ({ member, inviteDelivery }) =>
          router.replace({ pathname: '/ogrenci/[memberId]', params: { memberId: member.id, sekme: 'bilgiler', davet: inviteDelivery } }),
      }),
    )
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Body muted>Öğrenci oluşturulunca e-posta adresine 6 haneli bir onay kodu gider; hesap kod doğrulanınca tamamlanır.</Body>
        <Field label="E-posta *" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="sporcu@example.com" value={draft.email} onChangeText={set('email')} error={errors.email} />
        <Field label="Ad soyad *" placeholder="Ad Soyad" value={draft.fullName} onChangeText={set('fullName')} error={errors.fullName} />
        <Field label="Telefon" keyboardType="phone-pad" placeholder="+90 5XX XXX XX XX" value={draft.phone} onChangeText={set('phone')} error={errors.phone} />
        <Chips label="Cinsiyet" options={GENDERS} value={draft.gender} onChange={(gender) => setDraft({ ...draft, gender: draft.gender === gender ? null : gender })} />
        <Field label="Yaş" keyboardType="number-pad" maxLength={3} placeholder="28" value={draft.age} onChangeText={set('age')} error={errors.age} />
        <Field
          label="Spor geçmişi *"
          multiline
          placeholder="Kaç yıldır antrenman yapıyor, hangi branşlar, sakatlık geçmişi…"
          value={draft.sportsBackground}
          onChangeText={set('sportsBackground')}
          error={errors.sportsBackground}
          style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: space.md }}
        />
        <View style={{ gap: space.xs }}>
          <Text style={styles.small}>Boy ve kilo sağlık verisidir; öğrenci açık rızasını verince kendisi girer.</Text>
        </View>
        {create.isError ? <ErrorText>Öğrenci oluşturulamadı: {create.error.message}</ErrorText> : null}
        <Button label="Öğrenciyi oluştur" busy={create.isPending} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
})
