import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { tabScreenOptions } from '@/components/tabs'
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
      <Tabs.Screen name="index" options={{ title: 'Planlarım' }} />
      <Tabs.Screen name="kayitlar" options={{ title: 'Kayıtlarım' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar', tabBarBadge: unread > 0 ? unread : undefined }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
    </Tabs>
  )
}
