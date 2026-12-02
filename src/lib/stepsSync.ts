import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'

import type { ApiRequest } from '@/lib/api'
import { dailyTotals, parseStepsSetting, syncDue, weekStart, type StepsSetting } from '@/lib/steps'

/**
 * Reading the step count from Apple Health (iPhone) or Health Connect (Android). The native modules are loaded only
 * when needed, so the web preview and phones without them never touch them.
 */

const STEPS_KEY = 's2000.steps'

export async function readStepsSetting(): Promise<StepsSetting> {
  return parseStepsSetting(await AsyncStorage.getItem(STEPS_KEY))
}

async function writeStepsSetting(setting: StepsSetting): Promise<void> {
  await AsyncStorage.setItem(STEPS_KEY, JSON.stringify(setting))
}

export class StepsUnavailable extends Error {}

/** Whether this phone has a health store to read from; the reason when not. */
export async function stepsAvailable(): Promise<{ available: boolean; reason?: string }> {
  if (Platform.OS === 'ios') {
    const HealthKit = await import('@kingstinct/react-native-healthkit')
    return (await HealthKit.isHealthDataAvailableAsync()) ? { available: true } : { available: false, reason: 'Bu cihazda Apple Sağlık yok.' }
  }
  if (Platform.OS === 'android') {
    const HealthConnect = await import('react-native-health-connect')
    // 3 = SDK_AVAILABLE
    const status = await HealthConnect.getSdkStatus()
    return status === 3 ? { available: true } : { available: false, reason: 'Health Connect yüklü değil ya da güncellenmesi gerekiyor.' }
  }
  return { available: false, reason: 'Adım aktarımı yalnızca telefonda çalışır.' }
}

/** Asks to read the step count only; true when allowed. */
export async function requestStepsAccess(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    const HealthKit = await import('@kingstinct/react-native-healthkit')
    // Apple never says whether reading was refused; a refused read just returns nothing.
    return HealthKit.requestAuthorization({ toRead: ['HKQuantityTypeIdentifierStepCount'] })
  }
  if (Platform.OS === 'android') {
    const HealthConnect = await import('react-native-health-connect')
    await HealthConnect.initialize()
    const granted = await HealthConnect.requestPermission([{ accessType: 'read', recordType: 'Steps' }])
    return granted.some((permission) => 'recordType' in permission && permission.recordType === 'Steps' && permission.accessType === 'read')
  }
  return false
}

/** The last 7 days' totals, one entry per day with steps. */
export async function readDailySteps(now = new Date()): Promise<{ date: string; steps: number }[]> {
  const start = weekStart(now)
  if (Platform.OS === 'ios') {
    const HealthKit = await import('@kingstinct/react-native-healthkit')
    const buckets = await HealthKit.queryStatisticsCollectionForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], start, { day: 1 }, {
      filter: { date: { startDate: start, endDate: now } },
    })
    return dailyTotals(buckets.map((bucket) => ({ startDate: (bucket.startDate ?? start).toISOString(), value: bucket.sumQuantity?.quantity ?? 0 })))
  }
  if (Platform.OS === 'android') {
    const HealthConnect = await import('react-native-health-connect')
    await HealthConnect.initialize()
    const groups = await HealthConnect.aggregateGroupByPeriod({
      recordType: 'Steps',
      timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: now.toISOString() },
      timeRangeSlicer: { period: 'DAYS', length: 1 },
    })
    return dailyTotals(groups.map((group) => ({ startDate: group.startTime, value: group.result.COUNT_TOTAL })))
  }
  throw new StepsUnavailable('Adım aktarımı yalnızca telefonda çalışır.')
}

/**
 * Reads the week and sends it, when the member turned it on and it was not done a moment ago (`force` skips that
 * wait). Returns how many days changed on the server, or null when nothing was sent.
 */
export async function syncSteps(request: ApiRequest, token: string, force = false): Promise<number | null> {
  if (Platform.OS === 'web') return null
  const setting = await readStepsSetting()
  if (!syncDue(setting, Date.now(), force)) return null
  const days = await readDailySteps()
  const result = await request<{ changed: number }>('/api/member/activity/steps', { method: 'POST', token, body: { days } })
  await writeStepsSetting({ enabled: true, lastSyncAt: Date.now() })
  return result?.changed ?? 0
}

export async function setStepsEnabled(enabled: boolean): Promise<void> {
  await writeStepsSetting({ enabled, lastSyncAt: null })
}
