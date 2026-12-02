import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { tabIcon, tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { useUnread } from '@/lib/queries'
import { homeOf } from '@/lib/session'

/** The student's area. Anyone else (signed out, or the coach) is sent where they belong. */
export default function MemberLayout() {
  const { session } = useAuth()
  const unread = useUnread().data?.unread ?? 0
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Planlarım', tabBarIcon: tabIcon('barbell', 'barbell-outline') }} />
      <Tabs.Screen name="takip" options={{ title: 'Takibim', tabBarIcon: tabIcon('pulse', 'pulse-outline') }} />
      <Tabs.Screen name="kayitlar" options={{ title: 'Kayıtlarım', tabBarIcon: tabIcon('stats-chart', 'stats-chart-outline') }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar', tabBarIcon: tabIcon('chatbubbles', 'chatbubbles-outline'), tabBarBadge: unread > 0 ? unread : undefined }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil', tabBarIcon: tabIcon('person', 'person-outline') }} />
    </Tabs>
  )
}
