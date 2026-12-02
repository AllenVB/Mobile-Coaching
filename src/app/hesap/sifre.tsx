import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'

import { Body, Button, ErrorText, Field } from '@/components/ui'
import { useChangeCoachPassword, useChangeMemberPassword } from '@/lib/accountQueries'
import { useAuth } from '@/lib/auth'
import { validatePasswordChange, type PasswordDraft, type PasswordErrors } from '@/lib/profileForm'
import { colors, space } from '@/lib/theme'

const EMPTY: PasswordDraft = { currentPassword: '', newPassword: '', newPasswordRepeat: '' }

/**
 * Changing the password, for the member and the coach. A member who signs in with e-mailed codes sets one here instead.
 * The coach's change ends every session of the account, so the coach signs in again afterwards.
 */
export default function ChangePassword() {
  const { session } = useAuth()
  const member = useChangeMemberPassword()
  const coach = useChangeCoachPassword()
  const [draft, setDraft] = useState<PasswordDraft>(EMPTY)
  const [errors, setErrors] = useState<PasswordErrors>({})
  if (session === undefined) return null
  // The coach's change signs the phone out; the sign-in screen takes over.
  if (!session) return <Redirect href="/giris" />

  const isCoach = session.role === 'coach'
  const hasPassword = isCoach || session.member.hasPassword
  const minLength = isCoach ? 10 : 8
  const change = isCoach ? coach : member
  const set = (key: keyof PasswordDraft) => (value: string) => setDraft({ ...draft, [key]: value })

  const save = () => {
    const result = validatePasswordChange(draft, hasPassword, minLength)
    if (result.errors) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    if (isCoach) coach.mutate({ currentPassword: draft.currentPassword, newPassword: draft.newPassword })
    else member.mutate(result.body, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/uye/profil')) })
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Body muted>
          {isCoach
            ? 'Şifren değişince bu telefon dahil bütün oturumların kapanır; yeni şifrenle tekrar girersin.'
            : hasPassword
              ? 'Şifreni değiştirdiğinde diğer cihazlardaki oturumların kapanır.'
              : 'Bir şifre belirlersen bundan sonra e-posta ve şifrenle girebilirsin.'}
        </Body>
        {hasPassword ? (
          <Field
            label="Mevcut şifre"
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            value={draft.currentPassword}
            onChangeText={set('currentPassword')}
            error={errors.currentPassword}
          />
        ) : null}
        <Field
          label={`Yeni şifre (en az ${minLength} karakter; büyük, küçük harf, rakam ve özel karakter)`}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          value={draft.newPassword}
          onChangeText={set('newPassword')}
          error={errors.newPassword}
        />
        <Field
          label="Yeni şifre (tekrar)"
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          value={draft.newPasswordRepeat}
          onChangeText={set('newPasswordRepeat')}
          error={errors.newPasswordRepeat}
          onSubmitEditing={save}
        />
        {change.isError ? <ErrorText>{change.error.message}</ErrorText> : null}
        <Button label="Şifreyi kaydet" busy={change.isPending} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
})
