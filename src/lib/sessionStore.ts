import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

import { parseStoredSession, type Session } from '@/lib/session'

const KEY = 's2000.session'

/**
 * The session lives in the phone's keychain (iOS) / keystore (Android), never in plain storage. The web preview, used
 * only while developing, keeps it in localStorage.
 */
export async function loadSession(): Promise<Session | null> {
  const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) ?? null : await SecureStore.getItemAsync(KEY)
  return parseStoredSession(raw)
}

export async function saveSession(session: Session | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (session) globalThis.localStorage?.setItem(KEY, JSON.stringify(session))
    else globalThis.localStorage?.removeItem(KEY)
    return
  }
  if (session) await SecureStore.setItemAsync(KEY, JSON.stringify(session))
  else await SecureStore.deleteItemAsync(KEY)
}
