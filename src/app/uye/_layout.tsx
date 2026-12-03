import { Redirect } from 'expo-router'
import { useEffect } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { AppState } from 'react-native'
import { Tabs } from 'expo-router/tabs'

import { centerTabIcon, tabIcon, tabScreenOptions } from '@/components/tabs'
import { useApi, useAuth } from '@/lib/auth'
import { useFlushPendingLogs, useUnread } from '@/lib/queries'
import { homeOf } from '@/lib/session'
import { syncSteps } from '@/lib/stepsSync'

/**
 * The student's area, five places as on the website: Planlar · Ölçüm · Ana Menü (the raised middle button, where the app
 * opens) · Mesajlar · Profil. Anyone else (signed out, or the coach) is sent where they belong.
 */
export default function MemberLayout() {
  const { session } = useAuth()
  const unread = useUnread().data?.unread ?? 0
  useStepsOnOpen(session?.role === 'member' ? session.token : null)
  useSendQueuedWorkouts(session?.role === 'member')
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="planlar" options={{ title: 'Planlar', tabBarIcon: tabIcon('barbell', 'barbell-outline') }} />
      <Tabs.Screen name="takip" options={{ title: 'Ölçüm', tabBarIcon: tabIcon('pulse', 'pulse-outline') }} />
      <Tabs.Screen name="index" options={{ title: 'Ana Menü', tabBarIcon: centerTabIcon, tabBarAccessibilityLabel: 'Ana Menü' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar', tabBarIcon: tabIcon('chatbubbles', 'chatbubbles-outline'), tabBarBadge: unread > 0 ? unread : undefined }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil', tabBarIcon: tabIcon('person', 'person-outline') }} />
    </Tabs>
  )
}

/** Sends the week's steps when the app opens or comes back to the front; quiet on failure, the next opening retries. */
function useStepsOnOpen(token: string | null) {
  const request = useApi()
  useEffect(() => {
    if (!token) return
    const run = () => void syncSteps(request, token).catch(() => undefined)
    run()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run()
    })
    return () => subscription.remove()
  }, [token, request])
}

/** Workouts saved without a connection go when the app opens, comes back to the front, or the connection returns. */
function useSendQueuedWorkouts(active: boolean) {
  const flush = useFlushPendingLogs()
  useEffect(() => {
    if (!active) return
    const run = () => void flush().catch(() => undefined)
    run()
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') run()
    })
    let wasOnline = true
    const connection = NetInfo.addEventListener((state) => {
      const online = state.isConnected === true && state.isInternetReachable !== false
      if (online && !wasOnline) run()
      wasOnline = online
    })
    return () => {
      foreground.remove()
      connection()
    }
  }, [active, flush])
}
