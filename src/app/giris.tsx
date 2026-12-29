import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native'

import { RegisterForm } from '@/components/auth/RegisterForm'
import { ForgotForm, LoginForm, ResetForm, VerifyForm, type TypedLogin } from '@/components/auth/SignInForms'
import { Logo } from '@/components/Logo'
import { Text } from '@/components/Text'
import { Button, ErrorText, Loading, Screen, Title } from '@/components/ui'
import {
  biometricEnabled,
  biometricName,
  declineBiometric,
  forgetBiometricLogin,
  readBiometricLogin,
  saveBiometricLogin,
  shouldOfferBiometric,
  signedOutByHand,
  type SavedLogin,
} from '@/lib/biometric'
import { ApiError } from '@/lib/api'
import { api } from '@/lib/client'
import { useAuth } from '@/lib/auth'
import { DISPLAY } from '@/lib/fonts'
import { phoneStore } from '@/lib/phoneStore'
import { homeOf, type Session } from '@/lib/session'
import { codeLinkOf, readLastEmail, rememberEmail, signInWith, type CodeLink } from '@/lib/signIn'
import { colors, space } from '@/lib/theme'

type Step =
  /** Nobody has signed in on this phone yet: "Giriş yap" or "Kayıt ol". */
  | { name: 'welcome' }
  | { name: 'login'; email: string }
  | { name: 'register' }
  | { name: 'verify'; email: string; password: string; code: string }
  | { name: 'forgot'; email: string }
  | { name: 'reset'; email: string; code: string }

/**
 * The way in for students and the coach alike (the server tells them apart), and "Kayıt ol" for a new student. A
 * code e-mail's link opens it on the right step with the code filled in (`?adim=sifre|onay&kod=&eposta=`).
 */
export default function SignIn() {
  const link = codeLinkOf(useLocalSearchParams<{ adim?: string; kod?: string; eposta?: string }>())
  const [lastEmail, setLastEmail] = useState<string | null>(null)
  useEffect(() => {
    void readLastEmail(phoneStore).then(setLastEmail)
  }, [])
  if (lastEmail === null) return <Screen scroll={false}><Loading /></Screen>
  // Another link while this screen is open starts it over on that link's step.
  return <Steps key={link ? `${link.step}${link.code}${link.email}` : 'plain'} link={link} lastEmail={lastEmail} />
}

function firstStep(link: CodeLink | null, lastEmail: string): Step {
  if (link?.step === 'reset') return { name: 'reset', email: link.email, code: link.code }
  if (link?.step === 'verify') return { name: 'verify', email: link.email, password: '', code: link.code }
  return lastEmail ? { name: 'login', email: lastEmail } : { name: 'welcome' }
}

function Steps({ link, lastEmail }: { link: CodeLink | null; lastEmail: string }) {
  const { session, signIn } = useAuth()
  const [step, setStep] = useState<Step>(() => firstStep(link, lastEmail))
  const [biometric, setBiometric] = useState<{ name: string } | null>(null)
  const [biometricError, setBiometricError] = useState<string | null>(null)

  const enter = async (next: Session, login?: TypedLogin) => {
    if (login) {
      await rememberEmail(phoneStore, login.email)
      await offerBiometric({ role: next.role, ...login }).catch(() => undefined)
    }
    await signIn(next)
    router.replace(homeOf(next))
  }

  const signInWithBiometric = async () => {
    setBiometricError(null)
    const saved = await readBiometricLogin()
    if (!saved) return
    try {
      await enter(await signInWith(api, saved.email, saved.password))
    } catch (failure) {
      // The password changed elsewhere: the saved one is useless now.
      if (failure instanceof ApiError && failure.status === 401) {
        await forgetBiometricLogin()
        setBiometric(null)
        setBiometricError('Şifren değişmiş; kayıtlı giriş silindi. Şifrenle gir.')
      } else setBiometricError(failure instanceof Error ? failure.message : 'Giriş yapılamadı.')
    }
  }

  // The opening prompt runs once; it reaches the current session and handler through this.
  const latest = useRef({ session, signInWithBiometric })
  useEffect(() => {
    latest.current = { session, signInWithBiometric }
  })

  const cameByLink = link !== null
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (cameByLink || latest.current.session || !(await biometricEnabled())) return
      const name = await biometricName()
      if (cancelled) return
      setBiometric({ name })
      setStep((current) => (current.name === 'welcome' ? { name: 'login', email: '' } : current))
      // Asked for by itself on opening, unless the member signed out by hand.
      if (!(await signedOutByHand())) await latest.current.signInWithBiometric()
    })().catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [cameByLink])

  if (session) return <Redirect href={homeOf(session)} />

  const toLogin = (email = lastEmail) => setStep({ name: 'login', email })
  const toForgot = (email: string) => setStep({ name: 'forgot', email })
  const toVerify = (email: string, password: string) => setStep({ name: 'verify', email, password, code: '' })

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Brand large={step.name === 'welcome'} />

        {step.name === 'welcome' ? (
          <View style={{ gap: space.md }}>
            <Button label="Giriş yap" onPress={() => toLogin()} />
            <Button label="Kayıt ol" variant="secondary" onPress={() => setStep({ name: 'register' })} />
          </View>
        ) : null}
        {step.name === 'login' ? (
          <>
            <Title>Giriş yap</Title>
            {biometric ? <Button label={`${biometric.name} ile gir`} variant="secondary" onPress={() => void signInWithBiometric()} /> : null}
            {biometricError ? <ErrorText>{biometricError}</ErrorText> : null}
            <LoginForm initialEmail={step.email} onSignedIn={enter} onForgot={toForgot} onRegister={() => setStep({ name: 'register' })} onVerify={toVerify} />
          </>
        ) : null}
        {step.name === 'register' ? (
          <RegisterForm onVerify={toVerify} onSignedIn={(opened, login) => enter({ role: 'member', ...opened }, login)} onLogin={() => toLogin()} onForgot={toForgot} />
        ) : null}
        {step.name === 'verify' ? <VerifyForm email={step.email} password={step.password} initialCode={step.code} onSignedIn={enter} onBack={() => toLogin(step.email)} /> : null}
        {step.name === 'forgot' ? <ForgotForm initialEmail={step.email} onSent={(email) => setStep({ name: 'reset', email, code: '' })} onBack={() => toLogin(step.email)} /> : null}
        {step.name === 'reset' ? <ResetForm email={step.email} initialCode={step.code} onSignedIn={enter} onBack={() => toLogin(step.email)} /> : null}
      </Screen>
    </KeyboardAvoidingView>
  )
}

/** The mark and the name: large on the welcome step, one line above the forms. */
function Brand({ large }: { large: boolean }) {
  if (!large) {
    return (
      <View style={styles.brandRow}>
        <Logo size={44} />
        <Text style={styles.wordmarkSmall}>KoçHub</Text>
      </View>
    )
  }
  return (
    <View style={styles.brand}>
      <Logo size={132} />
      <Text style={styles.wordmark}>KoçHub</Text>
      <Text style={styles.tagline}>Fitness Koçluk Sistemi</Text>
      <Text style={styles.pitch}>Programların, kayıtların ve koçunla yazışmaların tek yerde.</Text>
    </View>
  )
}

/** After a sign-in with the password, asks once whether to use Face ID / fingerprint from now on. */
async function offerBiometric(login: SavedLogin): Promise<void> {
  if (!(await shouldOfferBiometric())) return
  const name = await biometricName()
  await new Promise<void>((resolve) => {
    Alert.alert(`${name} ile giriş`, `Bundan sonra uygulamayı ${name} ile açmak ister misin? Profil'den kapatabilirsin.`, [
      { text: 'Şimdi değil', style: 'cancel', onPress: () => void declineBiometric().finally(resolve) },
      { text: 'Aç', onPress: () => void saveBiometricLogin(login).catch(() => undefined).finally(resolve) },
    ])
  })
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', gap: space.sm, paddingTop: 72, paddingBottom: space.xxl },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md },
  wordmark: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 48, fontWeight: '900', letterSpacing: -1, lineHeight: 54, marginTop: space.md },
  wordmarkSmall: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  tagline: { color: colors.primary, fontSize: 16, fontWeight: '800', marginTop: -space.xs, marginBottom: space.sm },
  pitch: { color: colors.textSecondary, fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 300 },
})
