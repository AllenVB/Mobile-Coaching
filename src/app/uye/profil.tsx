import { StyleSheet, View } from 'react-native'

import { MembershipCard, StoryConsentPanel } from '@/components/profile'
import { Text } from '@/components/Text'
import { SettingsList } from '@/components/SettingsList'
import { Body, Button, Eyebrow, Screen, Title } from '@/components/ui'
import { useMe } from '@/lib/accountQueries'
import { useAuth, useMemberSession } from '@/lib/auth'
import { colors, radius, space } from '@/lib/theme'
import { formatMemberNumber } from '@/types/member'

/**
 * The member's profile as a short settings list: who they are at the top, the period they are in, then one row each for
 * their details, the password, notifications and reminders, and privacy and their data; a success story the coach
 * proposed, when there is one. Signing out at the bottom.
 */
export default function MemberProfile() {
  const session = useMemberSession()
  const { signOut } = useAuth()
  // Reads the member again on opening, so a change made on the website or by the coach shows here too.
  useMe()
  if (!session) return null
  const { member } = session
  const facts = [
    member.heightCm === null ? null : `${member.heightCm} cm`,
    member.weightKg === null ? null : `${String(member.weightKg).replace('.', ',')} kg`,
    member.age === null ? null : `${member.age} yaş`,
  ].filter(Boolean)

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Profil</Eyebrow>
        <Title>{member.fullName}</Title>
        <Body muted>
          {formatMemberNumber(member.memberNumber)} · {member.email}
        </Body>
      </View>
      <View style={styles.facts}>
        {facts.map((fact) => (
          <Text key={fact} style={styles.fact}>
            {fact}
          </Text>
        ))}
      </View>

      <MembershipCard />

      <SettingsList
        items={[
          { title: 'Bilgilerim', hint: 'Yaş, boy, kilo, telefon, spor geçmişi', icon: 'user', href: '/hesap/profil' },
          { title: member.hasPassword ? 'Şifre' : 'Şifre belirle', hint: member.hasPassword ? 'Şifreni değiştir' : 'E-posta koduyla giriyorsun', icon: 'key', href: '/hesap/sifre' },
          { title: 'Bildirimler ve hatırlatmalar', hint: 'Bildirim, hatırlatma, adım, Face ID, e-posta', icon: 'bell', href: '/hesap/telefon' },
          {
            title: 'Gizlilik ve verilerim',
            hint: 'Açık rıza, verilerimi indir, hesabı sil',
            icon: 'shield',
            href: '/hesap/gizlilik',
            note: member.deletionRequestedAt ? 'Silme talebi' : undefined,
          },
        ]}
      />

      <SettingsList
        items={[
          { title: 'Özetim', hint: 'Haftaların, son 30 gün, son kayıtların', icon: 'chart', href: '/gecmis/ozet' },
          { title: 'Hesapla', hint: '1RM, protein, kalori', icon: 'calculator', href: '/hesapla' },
        ]}
      />

      <StoryConsentPanel />

      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut(true)} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  fact: { color: colors.textSecondary, fontSize: 15, fontWeight: '700', borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6, overflow: 'hidden' },
})
