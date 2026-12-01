import Constants from 'expo-constants'
import { Platform } from 'react-native'

import { createApi } from '@/lib/api'

/**
 * The API address: the live site by default (app.json → extra.apiBaseUrl). For local development set
 * EXPO_PUBLIC_API_BASE_URL (e.g. http://192.168.1.20:8080) before `npm start`.
 */
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ?? 'https://s2000coaching.me'

/** A store build sends its build number; the web preview sends nothing. */
const clientVersion = Platform.OS === 'web' ? null : (Constants.nativeBuildVersion ?? null)

export const api = createApi({ baseUrl: API_BASE_URL, clientVersion })
