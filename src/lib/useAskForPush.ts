import { useEffect, useRef } from 'react'
import { Alert } from 'react-native'

import { useApi, useAuth } from '@/lib/auth'
import { askForPushOnce, phoneFeaturesAvailable } from '@/lib/phone'
import { pushAccount } from '@/lib/pushPrompt'

const WHY = {
  member: 'Koçun yazdığında, planın hazır olduğunda ve antrenmanına yorum geldiğinde haberin olsun. Birazdan telefonun izin isteyecek.',
  coach: 'Öğrencin yazdığında, takip ya da form videosu gönderdiğinde haberin olsun. Birazdan telefonun izin isteyecek.',
} as const

/**
 * Asks for notifications the first time someone comes in. The explanation has one button on purpose: the choice is
 * made in the phone's own question that follows (App Review turns down a "not now" in front of it).
 */
export function useAskForPush(role: 'member' | 'coach'): void {
  const request = useApi()
  const { session } = useAuth()
  const token = session?.role === role ? session.token : null
  const account = session?.role === 'member' ? pushAccount('member', session.member.id) : session?.role === 'coach' ? pushAccount('coach', session.coach.id) : null
  const running = useRef(false)
  useEffect(() => {
    if (!phoneFeaturesAvailable || !token || !account || running.current) return
    running.current = true
    const explain = () =>
      new Promise<void>((resolve) => Alert.alert('Bildirimler', WHY[role], [{ text: 'Devam', onPress: () => resolve() }], { cancelable: false }))
    askForPushOnce(request, token, role, account, explain)
      .catch(() => undefined)
      .finally(() => {
        running.current = false
      })
  }, [request, token, account, role])
}
