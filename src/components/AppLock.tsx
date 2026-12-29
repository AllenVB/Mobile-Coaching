import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, StyleSheet, View } from 'react-native'

import { Logo } from '@/components/Logo'
import { Text } from '@/components/Text'
import { Button } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { awayTooLong } from '@/lib/appLock'
import { biometricName, lockWanted, unlockWithPhone } from '@/lib/biometric'
import { DISPLAY } from '@/lib/fonts'
import { colors, space } from '@/lib/theme'

/**
 * A session now lasts as long as the app is used, so opening the app asks for Face ID / the fingerprint instead of the
 * password: on a cold start, and after a long time in the background. It covers everything until the answer is right.
 * Someone who just signed in is not asked.
 */
export function AppLock() {
  const { session, signOut } = useAuth()
  // False only at start-up, until it is known whether the stored session needs the lock.
  const [checked, setChecked] = useState(false)
  // Which session is locked, by its token: signing out and in again is a new one, and never starts locked.
  const [lockedToken, setLockedToken] = useState<string | null>(null)
  const [name, setName] = useState('Face ID')
  const asking = useRef(false)
  const role = session?.role ?? null
  const token = session?.token ?? null

  const unlock = useCallback(async () => {
    if (asking.current) return
    asking.current = true
    try {
      if (await unlockWithPhone()) setLockedToken(null)
    } catch {
      // The buttons stay: try again, or sign in with the password.
    } finally {
      asking.current = false
    }
  }, [])

  // The start-up question, once: from then on only a long absence locks.
  const started = useRef(false)
  useEffect(() => {
    if (session === undefined || started.current) return
    started.current = true
    const wanted = session ? lockWanted(session.role) : Promise.resolve(false)
    wanted
      .then(async (lock) => {
        if (lock) {
          setName(await biometricName())
          setLockedToken(session!.token)
        }
        setChecked(true)
        if (lock) await unlock()
      })
      .catch(() => setChecked(true))
  }, [session, unlock])

  useEffect(() => {
    if (!role || !token) return
    let leftAt: number | null = null
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') leftAt = Date.now()
      if (next !== 'active') return
      const away = awayTooLong(leftAt, Date.now())
      leftAt = null
      if (!away) return
      lockWanted(role)
        .then(async (wanted) => {
          if (!wanted) return
          setLockedToken(token)
          await unlock()
        })
        .catch(() => undefined)
    })
    return () => subscription.remove()
  }, [role, token, unlock])

  if (!token || (checked && lockedToken !== token)) return null
  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Logo size={120} />
      {checked ? (
        <>
          <Text style={styles.title}>KoçHub kilitli</Text>
          <View style={styles.buttons}>
            <Button label={`${name} ile aç`} onPress={() => void unlock()} />
            <Button
              label="Şifreyle gir"
              variant="ghost"
              // By hand: the sign-in screen then waits for the password instead of asking for the face again.
              onPress={() => void signOut(true)}
            />
          </View>
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, zIndex: 10, elevation: 10 },
  title: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 26, fontWeight: '800' },
  buttons: { alignSelf: 'stretch', gap: space.sm, marginTop: space.lg },
})
