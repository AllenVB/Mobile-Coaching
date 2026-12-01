import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { useUnread } from '@/lib/queries'
import { homeOf } from '@/lib/session'

/** The coach's area in the app. Plans are still best built on the website's panel; here the coach keeps an eye on things. */
export default function CoachLayout() {
  const { session } = useAuth()
  const unread = useUnread().data?.unread ?? 0
  if (session === undefined) return null
  if (session?.role !== 'coach') return <Redirect href={homeOf(session)} />
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Öğrenciler' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar', tabBarBadge: unread > 0 ? unread : undefined }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
    </Tabs>
  )
}
