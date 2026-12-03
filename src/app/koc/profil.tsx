import { router } from 'expo-router'
import { View } from 'react-native'

import { Body, Button, Card, Eyebrow, Screen, Title } from '@/components/ui'
import { useAuth, useCoachSession } from '@/lib/auth'
import { space } from '@/lib/theme'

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
      <Card>
        <Body muted>Planları öğrencinin dosyasındaki Planlar sekmesinden ya da şablonlardan hazırlarsın. Satış ve site ayarları sitedeki yönetim panelinde.</Body>
      </Card>
      <Button label="Plan şablonları" variant="secondary" onPress={() => router.push('/sablonlar')} />
      <Button label="Bu telefonda" variant="secondary" onPress={() => router.push('/hesap/telefon')} />
      <Button label="Şifreyi değiştir" variant="secondary" onPress={() => router.push('/hesap/sifre')} />
      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut(true)} />
    </Screen>
  )
}
