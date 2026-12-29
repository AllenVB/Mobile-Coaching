import { Redirect } from 'expo-router'
import { useEffect } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { AppState } from 'react-native'
import { Tabs } from 'expo-router/tabs'

import { TabBar, tabScreenOptions } from '@/components/tabs'
import { useApi, useAuth } from '@/lib/auth'
import { useFlushPendingLogs, useUnread } from '@/lib/queries'
import { homeOf } from '@/lib/session'
import { syncSteps } from '@/lib/stepsSync'
import { useAskForPush } from '@/lib/useAskForPush'

/**
 * The student's area, five places as on the website: Planlar · Ölçüm · Ana Menü (the raised middle button, where the app
 * opens) · Mesajlar · Profil. Anyone else (signed out, or the coach) is sent where they belong.
 */
export default function MemberLayout() {
  const { session } = useAuth()
  const unread = useUnread().data?.unread ?? 0
  useStepsOnOpen(session?.role === 'member' ? session.token : null)
  useSendQueuedWorkouts(session?.role === 'member')
  useAskForPush('member')
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  return (
    <Tabs
      screenOptions={tabScreenOptions}
      tabBar={(props) => (
        <TabBar
          {...props}
          items={[
            { name: 'planlar', label: 'Planlar', icon: 'dumbbell' },
            { name: 'takip', label: 'Ölçüm', icon: 'chart' },
            { name: 'index', label: 'Ana Menü', icon: 'home', center: true },
            { name: 'mesajlar', label: 'Mesajlar', icon: 'chat', badge: unread },
            { name: 'profil', label: 'Profil', icon: 'user' },
          ]}
        />
      )}
    >
      <Tabs.Screen name="planlar" options={{ title: 'Planlar' }} />
      <Tabs.Screen name="takip" options={{ title: 'Ölçüm' }} />
      <Tabs.Screen name="index" options={{ title: 'Ana Menü' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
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
