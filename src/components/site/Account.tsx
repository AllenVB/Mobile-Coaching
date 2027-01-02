import { StyleSheet, View } from 'react-native'

import { SettingsList } from '@/components/SettingsList'
import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText } from '@/components/ui'
import { useAuth, useCoachSession } from '@/lib/auth'
import { testMailText } from '@/lib/coachInsights'
import { useSendTestMail } from '@/lib/siteQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

const TONE = { success: colors.success, warning: colors.warning, error: colors.error }

/** "Hesap" (website: AccountSection): notifications on this phone, the password, a check that e-mail goes out, sign out. */
export function SiteAccount() {
  const session = useCoachSession()
  const { signOut } = useAuth()
  if (!session) return null
  return (
    <View style={{ gap: space.md }}>
      <Body muted>
        {session.coach.fullName} · {session.coach.email}
      </Body>
      <SettingsList
        items={[
          { title: 'Bildirimler', hint: 'Bu telefona bildirim, Face ID', icon: 'bell', href: '/hesap/telefon' },
          { title: 'Şifre', hint: 'Şifreni değiştir', icon: 'key', href: '/hesap/sifre' },
          { title: 'Uygulama hataları', hint: 'Telefonlarda çıkan hataların kaydı', icon: 'pulse', href: '/hatalar' },
        ]}
      />
      <MailCard />
      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut(true)} />
    </View>
  )
}

function MailCard() {
  const send = useSendTestMail()
  const notice = send.data ? testMailText(send.data) : null
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{upper('E-posta gönderimi')}</Text>
      <Text style={styles.small}>
        Onay ve giriş kodları SMTP üzerinden gönderilir. Sunucuda MAIL_HOST tanımlı değilse kodlar yalnızca sunucu günlüğüne yazılır ve öğrencilere e-posta
        ulaşmaz. Aynı adrese iki kod arasında en az bir dakika, saatte en çok beş kod gider.
      </Text>
      <Text style={styles.small}>Yeni öğrenci açmadan önce ayarların çalıştığını buradan gör: kendi adresine bir test e-postası gider.</Text>
      <Button label="Test e-postası gönder" variant="secondary" busy={send.isPending} onPress={() => send.mutate()} />
      {send.isError ? <ErrorText>{send.error.message}</ErrorText> : null}
      {notice ? <Text style={[styles.notice, { color: TONE[notice.tone], borderColor: TONE[notice.tone] }]}>{notice.text}</Text> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  notice: { fontSize: 15, lineHeight: 19, borderWidth: 1, borderRadius: radius.md, padding: space.md },
})
