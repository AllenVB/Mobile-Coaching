import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/tabs'

import { tabScreenOptions } from '@/components/tabs'
import { useAuth } from '@/lib/auth'
import { homeOf } from '@/lib/session'

/** The student's area. Anyone else (signed out, or the coach) is sent where they belong. */
export default function MemberLayout() {
  const { session } = useAuth()
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Planlarım' }} />
      <Tabs.Screen name="kayitlar" options={{ title: 'Kayıtlarım' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
    </Tabs>
  )
}
