import AsyncStorage from '@react-native-async-storage/async-storage'
import * as LocalAuthentication from 'expo-local-authentication'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/**
 * Face ID / fingerprint sign-in, as the website's app did: after a sign-in with the password the phone asks once; if the
 * member agrees, the e-mail and password go into the phone's keychain/keystore behind the biometric lock, and the
 * sign-in screen asks for the face or finger and signs in as if they were typed. A password change on the website makes
 * the saved one wrong; then it is removed and the password is needed again. After a manual "Çıkış yap" it is not
 * asked for by itself.
 */

const CREDENTIALS_KEY = 's2000.biometricLogin'
const ENABLED_KEY = 's2000.biometricEnabled'
const ASKED_KEY = 's2000.biometricAsked'
const SIGNED_OUT_KEY = 's2000.manualSignOut'

export interface SavedLogin {
  role: 'member' | 'coach'
  email: string
  password: string
}

export async function biometricAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())
}

/** "Face ID" on a face-unlocking phone, "parmak izi" otherwise. */
export async function biometricName(): Promise<string> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync()
  return types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID' : 'parmak izi'
}

export async function biometricEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(ENABLED_KEY)) === 'true'
}

/**
 * Whether opening the app asks for the face or finger while somebody is still signed in: for the coach always (the phone
 * then holds every student's records), for a member when they chose it. A phone without either set up is never locked.
 */
export async function lockWanted(role: 'member' | 'coach'): Promise<boolean> {
  if (!(await biometricAvailable())) return false
  return role === 'coach' || (await biometricEnabled())
}

/** The phone's own Face ID / fingerprint question, with its passcode as the way round. */
export async function unlockWithPhone(): Promise<boolean> {
  const answer = await LocalAuthentication.authenticateAsync({ promptMessage: 'KoçHub’ı aç', cancelLabel: 'Vazgeç' })
  return answer.success
}

/** Whether to offer it after this password sign-in: available, not on yet and not declined before. */
export async function shouldOfferBiometric(): Promise<boolean> {
  if (!(await biometricAvailable())) return false
  return !(await biometricEnabled()) && (await AsyncStorage.getItem(ASKED_KEY)) !== 'true'
}

export async function declineBiometric(): Promise<void> {
  await AsyncStorage.setItem(ASKED_KEY, 'true')
}

export async function saveBiometricLogin(login: SavedLogin): Promise<void> {
  await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify(login), {
    requireAuthentication: true,
    authenticationPrompt: 'Girişini kaydetmek için doğrula',
    keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
  })
  await AsyncStorage.multiSet([
    [ENABLED_KEY, 'true'],
    [ASKED_KEY, 'true'],
  ])
}

/** Reading the saved login is what shows the Face ID / fingerprint prompt; null when cancelled or nothing is saved. */
export async function readBiometricLogin(): Promise<SavedLogin | null> {
  try {
    const raw = await SecureStore.getItemAsync(CREDENTIALS_KEY, { requireAuthentication: true, authenticationPrompt: 'KoçHub’a gir' })
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SavedLogin>
    if ((parsed.role === 'member' || parsed.role === 'coach') && parsed.email && parsed.password) return parsed as SavedLogin
    return null
  } catch {
    return null
  }
}

export async function forgetBiometricLogin(): Promise<void> {
  await SecureStore.deleteItemAsync(CREDENTIALS_KEY).catch(() => undefined)
  await AsyncStorage.removeItem(ENABLED_KEY)
}

/** A manual sign-out stops the automatic prompt until the next sign-in. */
export async function markManualSignOut(manual: boolean): Promise<void> {
  if (manual) await AsyncStorage.setItem(SIGNED_OUT_KEY, 'true')
  else await AsyncStorage.removeItem(SIGNED_OUT_KEY)
}

export async function signedOutByHand(): Promise<boolean> {
  return (await AsyncStorage.getItem(SIGNED_OUT_KEY)) === 'true'
}
