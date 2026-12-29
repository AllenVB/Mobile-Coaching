import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { TabBar, tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { useUnread } from '@/lib/queries'
import { homeOf } from '@/lib/session'
import { useAskForPush } from '@/lib/useAskForPush'

/**
 * The coach's area, after the website's management panel and its phone tab bar: Panel · Öğrenci · Plan · Mesaj · Site.
 * The website's Satış tab stays there: no prices, orders or coupons in the store app.
 */
export default function CoachLayout() {
  const { session } = useAuth()
  const unread = useUnread().data?.unread ?? 0
  useAskForPush('coach')
  if (session === undefined) return null
  if (session?.role !== 'coach') return <Redirect href={homeOf(session)} />
  return (
    <Tabs
      screenOptions={tabScreenOptions}
      tabBar={(props) => (
        <TabBar
          {...props}
          items={[
            { name: 'index', label: 'Panel', icon: 'home' },
            { name: 'ogrenciler', label: 'Öğrenci', icon: 'users' },
            { name: 'planlar', label: 'Plan', icon: 'dumbbell' },
            { name: 'mesajlar', label: 'Mesaj', icon: 'chat', badge: unread },
            { name: 'site', label: 'Site', icon: 'globe' },
          ]}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Panel' }} />
      <Tabs.Screen name="ogrenciler" options={{ title: 'Öğrenciler' }} />
      <Tabs.Screen name="planlar" options={{ title: 'Planlar' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar' }} />
      <Tabs.Screen name="site" options={{ title: 'Site' }} />
    </Tabs>
  )
}
