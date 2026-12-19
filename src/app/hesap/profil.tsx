import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'

import { Body, Button, ErrorText, Field } from '@/components/ui'
import { useUpdateProfile } from '@/lib/accountQueries'
import { useMemberSession } from '@/lib/auth'
import { profileDraftOf, validateProfile, type ProfileDraft, type ProfileErrors } from '@/lib/profileForm'
import { colors, space } from '@/lib/theme'

/** The member edits what is theirs to change: age, phone, height, weight and sports background. */
export default function EditProfile() {
  const session = useMemberSession()
  const update = useUpdateProfile()
  const [draft, setDraft] = useState<ProfileDraft | null>(() => (session ? profileDraftOf(session.member) : null))
  const [errors, setErrors] = useState<ProfileErrors>({})
  if (!session || !draft) return <Redirect href="/" />

  // Height and weight are health data: only with the consent (KVKK m. 6); the member gives it under Gizlilik.
  const consented = session.member.healthDataConsentAt !== null
  const set = (key: keyof ProfileDraft) => (value: string) => setDraft({ ...draft, [key]: value })
  const save = () => {
    const result = validateProfile(draft, consented)
    if (result.errors) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    update.mutate(result.body, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/uye/profil')) })
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Body muted>Ad, cinsiyet ve e-posta değişikliği için koçuna yaz.</Body>
        <View style={styles.pair}>
          <View style={styles.half}>
            <Field label="Yaş" keyboardType="number-pad" value={draft.age} onChangeText={set('age')} error={errors.age} />
          </View>
          {consented ? (
            <View style={styles.half}>
              <Field label="Boy (cm)" keyboardType="number-pad" value={draft.heightCm} onChangeText={set('heightCm')} error={errors.heightCm} />
            </View>
          ) : null}
        </View>
        {consented ? (
          <Field label="Kilo (kg)" keyboardType="decimal-pad" value={draft.weightKg} onChangeText={set('weightKg')} error={errors.weightKg} />
        ) : (
          <Body muted>Boy ve kilo sağlık verisidir; girmek için Profil → Gizlilik ve verilerim'den açık rıza ver.</Body>
        )}
        <Field label="Telefon" keyboardType="phone-pad" autoComplete="tel" value={draft.phone} onChangeText={set('phone')} error={errors.phone} />
        <Field
          label="Spor geçmişi"
          multiline
          value={draft.sportsBackground}
          onChangeText={set('sportsBackground')}
          error={errors.sportsBackground}
          style={{ minHeight: 120, textAlignVertical: 'top', paddingTop: space.md }}
        />
        {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
        <Button label="Kaydet" busy={update.isPending} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  pair: { flexDirection: 'row', gap: space.md },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
})
