import { View } from 'react-native'

import { SettingsList } from '@/components/SettingsList'
import { Body, Button, Eyebrow, Screen, Title } from '@/components/ui'
import { useAuth, useCoachSession } from '@/lib/auth'
import { space } from '@/lib/theme'

/** The coach's profile as a short settings list; sales and the site's settings stay on the website's panel. */
export default function CoachProfile() {
  const session = useCoachSession()
  const { signOut } = useAuth()
  if (!session) return null
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Koç</Eyebrow>
        <Title>{session.coach.fullName}</Title>
        <Body muted>{session.coach.email}</Body>
      </View>
      <SettingsList
        items={[
          { title: 'Plan şablonları', hint: 'Bir kez hazırla, öğrencilere ver', icon: 'copy-outline', href: '/sablonlar' },
          { title: 'İletişim araçları', hint: 'Duyuru, zamanlı mesaj, hazır cevaplar', icon: 'megaphone-outline', href: '/iletisim' },
          { title: 'Bildirimler', hint: 'Bu telefona bildirim, Face ID', icon: 'notifications-outline', href: '/hesap/telefon' },
          { title: 'Şifre', hint: 'Şifreni değiştir', icon: 'key-outline', href: '/hesap/sifre' },
        ]}
      />
      <Body muted>Satış, kupon ve site ayarları sitedeki yönetim panelinde.</Body>
      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut(true)} />
    </Screen>
  )
}
