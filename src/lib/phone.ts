import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

import type { ApiRequest } from '@/lib/api'
import { loadWithNativePart } from '@/lib/nativePart'
import { pushPrompt } from '@/lib/pushPrompt'
import { SIGNED_OUT_LINES, type WidgetLines } from '@/lib/widgetData'
import { REMINDER_IDENTIFIERS, parseReminderSettings, scheduledReminders, type ReminderSettings } from '@/lib/reminders'

/**
 * What the phone itself does: notifications (APNs on iPhone, FCM on Android) through the server's push devices — the
 * member's under /api/member/push, the coach's under /api/admin/push — and the member's reminders it schedules on its
 * own. The web preview has neither.
 */

export type PushRole = 'member' | 'coach'

const pushBase = (role: PushRole) => (role === 'coach' ? '/api/admin/push' : '/api/member/push')

const PUSH_TOKEN_KEY = 's2000.pushToken'
const REMINDERS_KEY = 's2000.reminders'
const PUSH_ASKED_KEY = 's2000.pushAsked'

export const phoneFeaturesAvailable = Platform.OS !== 'web'

/** Notifications that arrive while the app is open still show as a banner. */
export function showNotificationsInForeground(): void {
  if (!phoneFeaturesAvailable) return
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
  })
}

interface PushConfig {
  nativeEnabled: boolean
  androidEnabled: boolean
}

/** Whether the server can reach this kind of phone; Android without Firebase set up must not register (it crashes). */
export async function pushSupported(request: ApiRequest, token: string, role: PushRole = 'member'): Promise<boolean> {
  if (!phoneFeaturesAvailable || !Device.isDevice) return false
  const config = await request<Partial<PushConfig>>(`${pushBase(role)}/config`, { token })
  // A server without the coach's phone endpoints answers without these flags: then it is simply off.
  return (Platform.OS === 'ios' ? config.nativeEnabled : config.androidEnabled) === true
}

export async function pushTokenOnThisPhone(): Promise<string | null> {
  return AsyncStorage.getItem(PUSH_TOKEN_KEY)
}

export class PushPermissionError extends Error {}

/** Asks for permission, takes the phone's own APNs/FCM token and gives it to the server. */
export async function turnOnPush(request: ApiRequest, token: string, role: PushRole = 'member'): Promise<void> {
  const permission = await Notifications.requestPermissionsAsync()
  if (!permission.granted) throw new PushPermissionError('Bildirim izni verilmedi. Telefonun Ayarlar bölümünden açabilirsin.')
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Koçundan', importance: Notifications.AndroidImportance.HIGH })
  }
  const device = await Notifications.getDevicePushTokenAsync()
  const platform = Platform.OS === 'ios' ? 'IOS' : 'ANDROID'
  await request<void>(`${pushBase(role)}/devices`, {
    method: 'POST',
    token,
    body: role === 'member' ? { token: String(device.data), platform, badge: true } : { token: String(device.data), platform },
  })
  await AsyncStorage.setItem(PUSH_TOKEN_KEY, String(device.data))
}

/** Stops notifications to this phone; also done on sign-out, so the next person on the phone gets none of them. */
export async function turnOffPush(request: ApiRequest, token: string, role: PushRole = 'member'): Promise<void> {
  const deviceToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY)
  if (!deviceToken) return
  await request<void>(`${pushBase(role)}/devices`, { method: 'DELETE', token, body: { token: deviceToken } }).catch(() => undefined)
  await AsyncStorage.removeItem(PUSH_TOKEN_KEY)
}

export async function readReminderSettings(): Promise<ReminderSettings> {
  return parseReminderSettings(await AsyncStorage.getItem(REMINDERS_KEY))
}

/**
 * On coming into the app: asks for notifications, once per person on this phone (`pushPrompt`). `explain` says what
 * they are for before the phone's own question. While the server cannot send any, nothing is asked and nothing is
 * remembered, so the question comes once it can.
 */
export async function askForPushOnce(request: ApiRequest, token: string, role: PushRole, account: string, explain: () => Promise<void>): Promise<void> {
  const [askedAccount, saved] = await Promise.all([AsyncStorage.getItem(PUSH_ASKED_KEY), pushTokenOnThisPhone()])
  if (saved || askedAccount === account || !(await pushSupported(request, token, role))) return
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync()
  const prompt = pushPrompt({ askedAccount, account, registered: Boolean(saved), permission: { granted, canAskAgain } })
  if (prompt === 'skip') return
  if (prompt === 'ask') await explain()
  try {
    await turnOnPush(request, token, role)
  } catch (cause) {
    // Allowed, but the phone or the server could not be reached: the next opening finishes it without asking again.
    if (!(cause instanceof PushPermissionError)) return
  }
  await AsyncStorage.setItem(PUSH_ASKED_KEY, account)
}

export class ReminderPermissionError extends Error {}

/** Saves the settings and replaces whatever was scheduled before with what they call for. */
export async function applyReminders(settings: ReminderSettings): Promise<void> {
  const wanted = scheduledReminders(settings)
  if (wanted.length > 0) {
    const permission = await Notifications.requestPermissionsAsync()
    if (!permission.granted) throw new ReminderPermissionError('Hatırlatmalar için bildirim izni gerekiyor. Telefonun Ayarlar bölümünden açabilirsin.')
  }
  await Promise.all(REMINDER_IDENTIFIERS.map((identifier) => Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined)))
  for (const item of wanted) {
    await Notifications.scheduleNotificationAsync({
      identifier: item.identifier,
      content: { title: item.title, body: item.body, data: { route: item.route } },
      trigger:
        item.weekday === undefined
          ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: item.hour, minute: item.minute }
          : { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: item.weekday, hour: item.hour, minute: item.minute },
    })
  }
  await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(settings))
}

/** Puts the lines on the home-screen widget; a phone or build without the widget just skips it. */
export function showOnWidget(lines: WidgetLines): void {
  if (!phoneFeaturesAvailable) return
  try {
    todayWidget()?.updateSnapshot(lines)
  } catch {
    // The widget may not have been added to the home screen yet; the app goes on either way.
  }
}

type WidgetHandle = { updateSnapshot(lines: WidgetLines): void }
let widgetHandle: WidgetHandle | null | undefined

/**
 * The widget module is loaded on first use, not at import, and only in a build with its native part: elsewhere (Expo Go,
 * an older development client) loading it would take the app down.
 */
function todayWidget(): WidgetHandle | null {
  if (widgetHandle === undefined) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    widgetHandle = loadWithNativePart('ExpoWidgets', () => (require('@/widgets/TodayWidget') as { default: WidgetHandle }).default)
  }
  return widgetHandle
}

type RestActivityHandle = typeof import('@/widgets/RestActivity').default
let restHandle: RestActivityHandle | null | undefined

/** Loaded like the widget: on first use, and only in a build with its native part. */
function restActivity(): RestActivityHandle | null {
  if (restHandle === undefined) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    restHandle = Platform.OS === 'ios' ? loadWithNativePart('ExpoWidgets', () => (require('@/widgets/RestActivity') as { default: RestActivityHandle }).default) : null
  }
  return restHandle
}

/**
 * The countdown on the iPhone's lock screen and in the Dynamic Island. Started while the app is open; from then on the
 * phone counts by itself. A phone that has Live Activities off, or is too old for them, just goes without.
 */
export function showRestOnLockScreen(seconds: number): void {
  try {
    hideRestFromLockScreen()
    const startsAt = Date.now()
    const endsAt = startsAt + seconds * 1000
    restActivity()?.start({ startsAt, endsAt }, 's2000fitness://', new Date(endsAt))
  } catch {
    // Live Activities switched off in Settings.
  }
}

/** Removes it: the rest was stopped, or it ended and the member is back in the app. */
export function hideRestFromLockScreen(): void {
  try {
    for (const activity of restActivity()?.getInstances() ?? []) void activity.end('immediate').catch(() => undefined)
  } catch {
    // Nothing to remove.
  }
}

const REST_END_ID = 'rest-end'

/**
 * Tells the member the rest is over even when the phone is locked. Asks for permission the first time; without it
 * the timer still runs on screen, just without the notification.
 */
export async function scheduleRestEnd(seconds: number): Promise<void> {
  if (!phoneFeaturesAvailable) return
  await Notifications.cancelScheduledNotificationAsync(REST_END_ID).catch(() => undefined)
  const permission = await Notifications.requestPermissionsAsync().catch(() => null)
  if (!permission?.granted) return
  await Notifications.scheduleNotificationAsync({
    identifier: REST_END_ID,
    content: { title: 'Dinlenme bitti', body: 'Sıradaki sete geç 💪', sound: true, data: { route: '/uye' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)) },
  }).catch(() => undefined)
}

export async function cancelRestEnd(): Promise<void> {
  if (!phoneFeaturesAvailable) return
  await Notifications.cancelScheduledNotificationAsync(REST_END_ID).catch(() => undefined)
}

/** On sign-out: no reminders, no badge, no notifications for the person who left. */
export async function forgetPhoneSession(request: ApiRequest, token: string, role: PushRole = 'member'): Promise<void> {
  showOnWidget(SIGNED_OUT_LINES)
  hideRestFromLockScreen()
  if (!phoneFeaturesAvailable) return
  // Someone who had notifications on gets them back at the next sign-in; a "no" is remembered.
  if (await pushTokenOnThisPhone()) await AsyncStorage.removeItem(PUSH_ASKED_KEY)
  await turnOffPush(request, token, role).catch(() => undefined)
  await Promise.all(REMINDER_IDENTIFIERS.concat(REST_END_ID).map((identifier) => Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined)))
  await AsyncStorage.removeItem(REMINDERS_KEY)
  await Notifications.setBadgeCountAsync(0).catch(() => undefined)
}
