import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { CheckRow, LegalLink, PasswordChecklist, SwitchLine } from '@/components/auth/parts'
import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { Body, Button, ErrorText, Field, PasswordField, Title } from '@/components/ui'
import { ApiError } from '@/lib/api'
import { api } from '@/lib/client'
import { EMPTY_REGISTER, aboutErrors, accountErrors, registerBody, type RegisterDraft, type RegisterErrors } from '@/lib/register'
import { colors, radius, space } from '@/lib/theme'
import { GENDERS, type MemberSession, type RegistrationResponse } from '@/types/member'

/**
 * "Kayıt ol": the account first, then what the coach needs for a plan (website: MemberLogin → RegisterForm, the same
 * fields and the same endpoint). KVKK: the privacy notice is only shown; the health-data consent is a tick of its own
 * and the account opens without it.
 */
export function RegisterForm({
  onVerify,
  onSignedIn,
  onLogin,
  onForgot,
}: {
  /** The account is open and a code is on its way to the address. */
  onVerify: (email: string, password: string) => void
  onSignedIn: (session: MemberSession, login: { email: string; password: string }) => Promise<void>
  onLogin: () => void
  onForgot: (email: string) => void
}) {
  const [draft, setDraft] = useState<RegisterDraft>(EMPTY_REGISTER)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [page, setPage] = useState<1 | 2>(1)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<{ text: string; taken: boolean } | null>(null)

  const set = <K extends keyof RegisterDraft>(key: K, value: RegisterDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const next = () => {
    const found = accountErrors(draft)
    setErrors(found)
    if (Object.keys(found).length === 0) {
      setFailure(null)
      setPage(2)
    }
  }

  const submit = async () => {
    const found = aboutErrors(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setBusy(true)
    setFailure(null)
    const body = registerBody(draft)
    try {
      const result = await api<RegistrationResponse>('/api/member/auth/register', { method: 'POST', body })
      if (result.verificationRequired || !result.session) onVerify(body.email, body.password)
      else await onSignedIn(result.session, body)
    } catch (cause) {
      const taken = cause instanceof ApiError && cause.status === 409
      setFailure({ text: cause instanceof Error ? cause.message : 'Hesap oluşturulamadı.', taken })
      if (taken) setPage(1)
    } finally {
      setBusy(false)
    }
  }

  const problem = failure ? (
    <View style={{ gap: space.sm }}>
      <ErrorText>{failure.taken ? 'Bu e-posta adresiyle zaten bir hesap var. Koçun senin için açmış olabilir; şifreni belirleyip girebilirsin.' : failure.text}</ErrorText>
      {failure.taken ? <Button label="Şifremi belirle" variant="secondary" onPress={() => onForgot(draft.email.trim())} /> : null}
    </View>
  ) : null

  if (page === 1) {
    return (
      <View style={styles.form}>
        <View style={{ gap: space.xs }}>
          <Text style={styles.step}>Adım 1 / 2</Text>
          <Title>Kayıt ol</Title>
        </View>
        <View style={styles.pair}>
          <View style={styles.cell}>
            <Field label="Ad" value={draft.firstName} onChangeText={(value) => set('firstName', value)} error={errors.firstName} autoComplete="given-name" textContentType="givenName" maxLength={80} />
          </View>
          <View style={styles.cell}>
            <Field label="Soyad" value={draft.lastName} onChangeText={(value) => set('lastName', value)} error={errors.lastName} autoComplete="family-name" textContentType="familyName" maxLength={80} />
          </View>
        </View>
        <Field label="E-posta" value={draft.email} onChangeText={(value) => set('email', value)} error={errors.email} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="username" />
        <PasswordField label="Şifre" value={draft.password} onChangeText={(value) => set('password', value)} error={errors.password} autoComplete="new-password" textContentType="newPassword" />
        <PasswordChecklist value={draft.password} />
        {problem}
        <Button label="Devam" onPress={next} />
        <SwitchLine text="Zaten hesabın var mı?" action="Giriş yap" onPress={onLogin} />
      </View>
    )
  }

  return (
    <View style={styles.form}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.step}>Adım 2 / 2</Text>
        <Title>Seni tanıyalım</Title>
        <Body muted>Koçun programını bu bilgilere göre hazırlar.</Body>
      </View>
      <Field label="Yaş" value={draft.age} onChangeText={(value) => set('age', value)} error={errors.age} keyboardType="number-pad" maxLength={3} />
      <View style={{ gap: space.xs }}>
        <Text style={styles.label}>Cinsiyet</Text>
        <Chips label="Cinsiyet" options={GENDERS} value={draft.gender} onChange={(value) => set('gender', value)} />
        {errors.gender ? <Text style={styles.error}>{errors.gender}</Text> : null}
      </View>
      <Field
        label="Spor geçmişi"
        value={draft.sportsBackground}
        onChangeText={(value) => set('sportsBackground', value)}
        error={errors.sportsBackground}
        placeholder="Ne kadar süredir, hangi sporlar? Yoksa “Yok” yaz."
        multiline
        maxLength={5000}
        style={styles.multiline}
      />
      <View style={styles.consent}>
        <CheckRow checked={draft.healthDataConsent} onChange={(value) => set('healthDataConsent', value)} label="Sağlık verisi açık rızası, isteğe bağlı">
          <Text style={styles.strong}>Sağlık verisi açık rızası (isteğe bağlı).</Text> Boy, kilo ve ölçülerimin, bana özel program hazırlanması ve
          ilerlememin takibi için işlenmesine <LegalLink slug="acik-riza">Açık Rıza Metni</LegalLink> kapsamında açık rıza veriyorum.
        </CheckRow>
        <Text style={styles.small}>Vermezsen hesabın yine açılır; ölçüm, fotoğraf ve durum bildirimi bölümleri kapalı kalır. İstediğin zaman Profil'den verebilir ya da geri alabilirsin.</Text>
        {draft.healthDataConsent ? (
          <View style={styles.pair}>
            <View style={styles.cell}>
              <Field label="Boy (cm)" value={draft.heightCm} onChangeText={(value) => set('heightCm', value)} error={errors.heightCm} keyboardType="number-pad" maxLength={3} />
            </View>
            <View style={styles.cell}>
              <Field label="Kilo (kg)" value={draft.weightKg} onChangeText={(value) => set('weightKg', value)} error={errors.weightKg} keyboardType="decimal-pad" maxLength={5} />
            </View>
          </View>
        ) : null}
      </View>
      <CheckRow checked={draft.acceptedTerms} onChange={(value) => set('acceptedTerms', value)} label="Kullanım koşullarını okudum ve onaylıyorum" error={errors.acceptedTerms}>
        <LegalLink slug="kullanim-kosullari">Kullanım Koşulları</LegalLink>'nı okudum ve onaylıyorum.
      </CheckRow>
      <Text style={styles.small}>
        Kişisel verilerinin nasıl işlendiğini <LegalLink slug="kvkk">Aydınlatma Metni</LegalLink>'nde okuyabilirsin.
      </Text>
      {problem}
      <Button label="Hesabı oluştur" busy={busy} onPress={() => void submit()} />
      <Button label="Geri" variant="ghost" onPress={() => setPage(1)} />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  step: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  pair: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  label: { color: colors.textSecondary, fontSize: 15, fontWeight: '600' },
  strong: { color: colors.textPrimary, fontWeight: '700' },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  error: { color: colors.error, fontSize: 15 },
  multiline: { minHeight: 92, paddingTop: space.md, textAlignVertical: 'top' },
  consent: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outline, padding: space.lg },
})
