import { Platform } from 'react-native'

import { loadWithNativePart } from '@/lib/nativePart'

type HapticsModule = typeof import('expo-haptics')
let loaded: HapticsModule | null | undefined

/** Loaded on first use and only where the build has it, so an older development client does not close on it. */
function haptics(): HapticsModule | null {
  if (Platform.OS === 'web') return null
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (loaded === undefined) loaded = loadWithNativePart('ExpoHaptics', () => require('expo-haptics') as HapticsModule)
  return loaded
}

/** A light tap: a set ticked, the logo landing at start-up. */
export function tapLight(): void {
  const module = haptics()
  void module?.impactAsync(module.ImpactFeedbackStyle.Light).catch(() => undefined)
}

/** A clear double tap: a new record, a workout saved. */
export function tapSuccess(): void {
  const module = haptics()
  void module?.notificationAsync(module.NotificationFeedbackType.Success).catch(() => undefined)
}
