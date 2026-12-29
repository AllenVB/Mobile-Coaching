/**
 * Whether to ask for notifications when someone comes into the app. Asked once per person and phone: a "no" is
 * respected, and Profil → Bildirimler ve hatırlatmalar stays the place to change it.
 */

export interface PushPromptFacts {
  /** Who was last asked on this phone, as `pushAccount` writes it; null when nobody was. */
  askedAccount: string | null
  account: string
  /** Notifications are on for this phone already. */
  registered: boolean
  /** The phone's own answer so far. */
  permission: { granted: boolean; canAskAgain: boolean }
}

export type PushPrompt = 'skip' | 'ask' | 'turnOn'

export const pushAccount = (role: 'member' | 'coach', id: string) => `${role}:${id}`

export function pushPrompt({ askedAccount, account, registered, permission }: PushPromptFacts): PushPrompt {
  if (registered || askedAccount === account) return 'skip'
  // Allowed before (another person on this phone, or the rest timer asked first): nothing left to ask.
  if (permission.granted) return 'turnOn'
  return permission.canAskAgain ? 'ask' : 'skip'
}
