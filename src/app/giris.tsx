import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native'

import { Body, Button, ErrorText, Eyebrow, Field, Screen, Segmented, Title } from '@/components/ui'
import { api } from '@/lib/client'
import { useAuth } from '@/lib/auth'
import { PASSWORD_RULES_MESSAGE, isStrongPassword } from '@/lib/password'
import { homeOf, type Session } from '@/lib/session'
import { colors, space } from '@/lib/theme'
import type { CoachSession } from '@/types/coach'
import type { MemberSession } from '@/types/member'

type Role = 'member' | 'coach'
type Step = { name: 'login' } | { name: 'forgot' } | { name: 'reset'; email: string }

/**
 * Sign-in for both sides: students ("Öğrenci") and the coach ("Koç"). There is no sign-up here: a student's account is
 * opened by the coach (or on the website), and on first use the student sets a password with "Şifremi unuttum".
 */
export default function SignIn() {
  const { session, signIn } = useAuth()
  const [role, setRole] = useState<Role>('member')
  const [step, setStep] = useState<Step>({ name: 'login' })

  if (session) return <Redirect href={homeOf(session)} />

  const enter = async (next: Session) => {
    await signIn(next)
    router.replace(homeOf(next))
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={styles.brand}>
          <Eyebrow>Süleyman Emre Arlı</Eyebrow>
          <Text style={styles.wordmark}>S2000 Fitness{'\n'}Coaching</Text>
          <Body muted>Programların, kayıtların ve koçunla yazışmaların tek yerde.</Body>
        </View>

        {step.name === 'login' ? (
          <>
            <Segmented
              options={[
                { value: 'member', label: 'Öğrenci' },
                { value: 'coach', label: 'Koç' },
              ]}
              value={role}
              onChange={setRole}
            />
            <LoginForm role={role} onSignedIn={enter} onForgot={() => setStep({ name: 'forgot' })} />
          </>
        ) : null}
        {step.name === 'forgot' ? <ForgotForm onSent={(email) => setStep({ name: 'reset', email })} onBack={() => setStep({ name: 'login' })} /> : null}
        {step.name === 'reset' ? <ResetForm email={step.email} onSignedIn={enter} onBack={() => setStep({ name: 'login' })} /> : null}
      </Screen>
    </KeyboardAvoidingView>
  )
}

function LoginForm({ role, onSignedIn, onForgot }: { role: Role; onSignedIn: (session: Session) => Promise<void>; onForgot: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('E-posta ve şifreni yaz.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (role === 'member') {
        const result = await api<MemberSession>('/api/member/auth/login', { method: 'POST', body: { email: email.trim(), password } })
        await onSignedIn({ role: 'member', ...result })
      } else {
        const result = await api<CoachSession>('/api/admin/auth/login', { method: 'POST', body: { email: email.trim(), password } })
        await onSignedIn({ role: 'coach', ...result })
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Giriş yapılamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <Field label="Şifre" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={() => void submit()} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Giriş yap" onPress={() => void submit()} busy={busy} />
      {role === 'member' ? (
        <>
          <Button label="Şifremi unuttum" variant="ghost" onPress={onForgot} />
          <Text style={styles.hint}>Hesabını koçun açar. İlk girişte "Şifremi unuttum" ile e-postana gelen kodla kendi şifreni belirle.</Text>
        </>
      ) : null}
    </View>
  )
}

function ForgotForm({ onSent, onBack }: { onSent: (email: string) => void; onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!email.trim()) {
      setError('E-posta adresini yaz.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api<void>('/api/member/auth/request-code', { method: 'POST', body: { email: email.trim() } })
      onSent(email.trim())
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Kod gönderilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <Title>Şifre belirle</Title>
      <Body muted>E-posta adresini yaz; 6 haneli bir kod gönderelim. Kodla yeni şifreni belirlersin.</Body>
      <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Kod gönder" onPress={() => void submit()} busy={busy} />
      <Button label="Girişe dön" variant="ghost" onPress={onBack} />
    </View>
  )
}

function ResetForm({ email, onSignedIn, onBack }: { email: string; onSignedIn: (session: Session) => Promise<void>; onBack: () => void }) {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setError('E-postana gelen 6 haneli kodu yaz.')
      return
    }
    if (!isStrongPassword(password)) {
      setError(PASSWORD_RULES_MESSAGE)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await api<MemberSession>('/api/member/auth/reset-password', {
        method: 'POST',
        body: { email, code: code.trim(), newPassword: password },
      })
      await onSignedIn({ role: 'member', ...result })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Şifre belirlenemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <Title>Kodu gir</Title>
      <Body muted>{email} adresine gelen 6 haneli kodu ve yeni şifreni yaz.</Body>
      <Field label="Kod" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode" />
      <Field label="Yeni şifre (en az 8 karakter; büyük, küçük harf, rakam ve özel karakter)" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Şifreyi kaydet ve gir" onPress={() => void submit()} busy={busy} />
      <Button label="Girişe dön" variant="ghost" onPress={onBack} />
    </View>
  )
}

const styles = StyleSheet.create({
  brand: { gap: space.sm, paddingTop: space.xxl, paddingBottom: space.lg },
  wordmark: { color: colors.textPrimary, fontSize: 38, fontWeight: '900', letterSpacing: -1, lineHeight: 42, textTransform: 'uppercase' },
  form: { gap: space.lg },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
})
