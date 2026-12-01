import { Redirect } from 'expo-router'

import { Loading, Screen } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { homeOf } from '@/lib/session'

/** Opens where the signed-in person belongs: a member on their plans, the coach on the students. */
export default function Index() {
  const { session } = useAuth()
  if (session === undefined) {
    return (
      <Screen scroll={false}>
        <Loading />
      </Screen>
    )
  }
  return <Redirect href={homeOf(session)} />
}
