import { View } from 'react-native'

import { SettingsList } from '@/components/SettingsList'
import { Body, Button, Eyebrow, Screen, Title } from '@/components/ui'
import { useAuth, useCoachSession } from '@/lib/auth'
import { space } from '@/lib/theme'

/** "Site" (website: SitePage). For now the coach's own account: notifications on this phone, password, sign out. */
export default function Site() {
  const session = useCoachSession()
  const { signOut } = useAuth()
  if (!session) return null
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Yönetim</Eyebrow>
        <Title>Site</Title>
        <Body muted>
          {session.coach.fullName} · {session.coach.email}
        </Body>
      </View>
      <SettingsList
        items={[
          { title: 'Bildirimler', hint: 'Bu telefona bildirim, Face ID', icon: 'bell', href: '/hesap/telefon' },
          { title: 'Şifre', hint: 'Şifreni değiştir', icon: 'key', href: '/hesap/sifre' },
        ]}
      />
      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut(true)} />
    </Screen>
  )
}
