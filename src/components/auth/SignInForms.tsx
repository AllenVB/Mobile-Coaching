import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { PasswordChecklist, ResendCode, SwitchLine } from '@/components/auth/parts'
import { Text } from '@/components/Text'
import { Body, Button, ErrorText, Field, PasswordField, Title } from '@/components/ui'
import { ApiError } from '@/lib/api'
import { api } from '@/lib/client'
import { PASSWORD_RULES_MESSAGE, isStrongPassword } from '@/lib/password'
import { isEmail } from '@/lib/register'
import type { Session } from '@/lib/session'
import { signInWith } from '@/lib/signIn'
import { colors, space } from '@/lib/theme'
import type { MemberSession } from '@/types/member'

/** What was typed to get in, so the phone can offer Face ID with it afterwards. */
export interface TypedLogin {
  email: string
  password: string
}

export type Enter = (session: Session, login?: TypedLogin) => Promise<void>

const messageOf = (failure: unknown, fallback: string) => (failure instanceof Error ? failure.message : fallback)

const requestCode = (email: string) => api<void>('/api/member/auth/request-code', { method: 'POST', body: { email } })

/** E-mail and password for everybody; the server works out whether it is the coach or a student. */
export function LoginForm({
  initialEmail,
  onSignedIn,
  onForgot,
  onRegister,
  onVerify,
}: {
  initialEmail: string
  onSignedIn: Enter
  onForgot: (email: string) => void
  onRegister: () => void
  onVerify: (email: string, password: string) => void
}) {
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    const address = email.trim()
    if (!address || !password) {
      setError('E-posta ve şifreni yaz.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSignedIn(await signInWith(api, address, password), { email: address, password })
    } catch (failure) {
      // Right password, but the address was never confirmed after signing up: a fresh code, and on to its step. A code
      // asked for less than a minute ago is refused; the one in the inbox still works then.
      if (failure instanceof ApiError && failure.status === 403) {
        await requestCode(address).catch(() => undefined)
        onVerify(address, password)
      } else setError(messageOf(failure, 'Giriş yapılamadı.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="username" />
      <PasswordField label="Şifre" value={password} onChangeText={setPassword} autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={() => void submit()} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Giriş yap" onPress={() => void submit()} busy={busy} />
      <Button label="Şifremi unuttum" variant="ghost" onPress={() => onForgot(email.trim())} />
      <Text style={styles.hint}>Hesabını koçun açtıysa ilk şifreni de "Şifremi unuttum" ile belirlersin.</Text>
      <SwitchLine text="Hesabın yok mu?" action="Kayıt ol" onPress={onRegister} />
    </View>
  )
}

export function ForgotForm({ initialEmail, onSent, onBack }: { initialEmail: string; onSent: (email: string) => void; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    const address = email.trim()
    if (!isEmail(address)) {
      setError('Geçerli bir e-posta adresi yaz.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await requestCode(address)
      onSent(address)
    } catch (failure) {
      setError(messageOf(failure, 'Kod gönderilemedi.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <Title>Şifre belirle</Title>
      <Body muted>E-posta adresine 6 haneli bir kod gönderelim; kodla yeni şifreni belirlersin.</Body>
      <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="username" onSubmitEditing={() => void submit()} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Kod gönder" onPress={() => void submit()} busy={busy} />
      <Button label="Girişe dön" variant="ghost" onPress={onBack} />
    </View>
  )
}

function CodeField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <Field
      label="E-postana gelen 6 haneli kod"
      value={value}
      onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
      keyboardType="number-pad"
      maxLength={6}
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      style={styles.code}
    />
  )
}

/** The code from the e-mail and a new password; the server takes the two together. */
export function ResetForm({ email, initialCode, onSignedIn, onBack }: { email: string; initialCode: string; onSignedIn: Enter; onBack: () => void }) {
  const [code, setCode] = useState(initialCode)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!/^\d{6}$/.test(code)) {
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
      const result = await api<MemberSession>('/api/member/auth/reset-password', { method: 'POST', body: { email, code, newPassword: password } })
      await onSignedIn({ role: 'member', ...result }, { email, password })
    } catch (failure) {
      setError(messageOf(failure, 'Şifre belirlenemedi.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <Title>Yeni şifreni belirle</Title>
      <Body muted>{initialCode ? `${email} için kodun hazır; şifreni seç.` : `Kodu ${email} adresine gönderdik; 15 dakika geçerli. Gelmediyse spam klasörüne de bak.`}</Body>
      <CodeField value={code} onChange={setCode} />
      <PasswordField label="Yeni şifre" value={password} onChangeText={setPassword} autoComplete="new-password" textContentType="newPassword" onSubmitEditing={() => void submit()} />
      <PasswordChecklist value={password} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Kaydet ve gir" onPress={() => void submit()} busy={busy} />
      <ResendCode justSent={!initialCode} onResend={() => requestCode(email)} />
      <Button label="Girişe dön" variant="ghost" onPress={onBack} />
    </View>
  )
}

/** After "Kayıt ol": the code proves the address and signs the new member in. */
export function VerifyForm({ email, password, initialCode, onSignedIn, onBack }: { email: string; password: string; initialCode: string; onSignedIn: Enter; onBack: () => void }) {
  const [code, setCode] = useState(initialCode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (typed = code) => {
    if (busy) return
    if (!/^\d{6}$/.test(typed)) {
      setError('E-postana gelen 6 haneli kodu yaz.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await api<MemberSession>('/api/member/auth/verify-code', { method: 'POST', body: { email, code: typed } })
      await onSignedIn({ role: 'member', ...result }, password ? { email, password } : undefined)
    } catch (failure) {
      setError(messageOf(failure, 'Kod doğrulanamadı.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <Title>E-postanı doğrula</Title>
      <Body muted>Son adım: {email} adresine gönderdiğimiz kodu yaz. Kod 15 dakika geçerli; gelmediyse spam klasörüne de bak.</Body>
      <CodeField
        value={code}
        onChange={(next) => {
          setCode(next)
          // The sixth digit is enough of a "go".
          if (next.length === 6 && next !== code) void submit(next)
        }}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Doğrula ve gir" onPress={() => void submit()} busy={busy} />
      <ResendCode justSent={!initialCode} onResend={() => requestCode(email)} />
      <Button label="Girişe dön" variant="ghost" onPress={onBack} />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  hint: { color: colors.textMuted, fontSize: 15, lineHeight: 19, textAlign: 'center' },
  code: { fontSize: 24, fontWeight: '800', letterSpacing: 8, textAlign: 'center' },
})
