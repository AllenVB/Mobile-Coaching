import { View } from 'react-native'

import { Body, Button, Card, Eyebrow, Row, Screen, Title } from '@/components/ui'
import { useAuth, useMemberSession } from '@/lib/auth'
import { space } from '@/lib/theme'
import { formatMemberNumber } from '@/types/member'

export default function MemberProfile() {
  const session = useMemberSession()
  const { signOut } = useAuth()
  if (!session) return null
  const { member } = session
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Profil</Eyebrow>
        <Title>{member.fullName}</Title>
        <Body muted>{formatMemberNumber(member.memberNumber)}</Body>
      </View>
      <Card style={{ gap: space.md }}>
        <Row label="E-posta" value={member.email} />
        <Row label="Boy" value={`${member.heightCm} cm`} />
        <Row label="Kilo" value={`${member.weightKg} kg`} />
      </Card>
      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  )
}

