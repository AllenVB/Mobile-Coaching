import { Platform } from 'react-native'

import { loadWithNativePart } from '@/lib/nativePart'
import { phoneStore } from '@/lib/phoneStore'
import { goodMomentToRate, type WorkoutResult } from '@/lib/workoutResult'

const ASKED_KEY = 's2000.ratingAskedAt'

/**
 * The store's own rating question, at a moment the member is glad of ({@link goodMomentToRate}). The phone decides whether
 * it really appears and never tells us; nothing shows in TestFlight, on the web or in a build without the native part.
 */
export async function maybeAskForRating(result: WorkoutResult): Promise<void> {
  if (Platform.OS === 'web') return
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const store = loadWithNativePart('ExpoStoreReview', () => require('expo-store-review') as typeof import('expo-store-review'))
  if (!store) return
  try {
    const asked = Number((await phoneStore.getItem(ASKED_KEY)) ?? Number.NaN)
    if (!goodMomentToRate(result, Number.isFinite(asked) ? asked : null, Date.now()) || !(await store.hasAction())) return
    await phoneStore.setItem(ASKED_KEY, String(Date.now()))
    await store.requestReview()
  } catch {
    // A question that could not be asked is not worth an error.
  }
}
