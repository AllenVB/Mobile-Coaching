import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Switch, Text, View } from 'react-native'

import { HealthConsent } from '@/components/HealthConsent'
import { Body, Button, Card, ErrorText, Eyebrow, Row, Screen, Title } from '@/components/ui'
import { useDeletionRequest, useMe, useSetReminders } from '@/lib/accountQueries'
import { useAuth, useMemberSession } from '@/lib/auth'
import { downloadMyData } from '@/lib/dataExport'
import { longDate } from '@/lib/profileForm'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { formatMemberNumber, genderLabel, type Member } from '@/types/member'

/** The member's profile: their details, password, health-data consent, e-mail reminders, their data and the account. */
export default function MemberProfile() {
  const session = useMemberSession()
  const { signOut } = useAuth()
  // Reads the member again on opening, so a change made on the website or by the coach shows here too.
  useMe()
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
        <Row label="Cinsiyet" value={genderLabel(member.gender)} />
        <Row label="Yaş" value={member.age === null ? '—' : String(member.age)} />
        <Row label="Telefon" value={member.phone || '—'} />
        <Row label="Boy" value={`${member.heightCm} cm`} />
        <Row label="Kilo" value={`${String(member.weightKg).replace('.', ',')} kg`} />
        <Row label="Üyelik başlangıcı" value={longDate(member.createdAt)} />
        <Body muted>Ad, cinsiyet ve e-posta değişikliği için koçuna yaz.</Body>
        <Button label="Bilgilerimi düzenle" variant="secondary" onPress={() => router.push('/hesap/profil')} />
      </Card>

      <Card style={{ gap: space.md }}>
        <Heading>{member.hasPassword ? 'Şifre' : 'Şifre belirle'}</Heading>
        <Body muted>
          {member.hasPassword
            ? 'Şifreni değiştirdiğinde diğer cihazlardaki oturumların kapanır.'
            : 'Henüz şifren yok; e-posta koduyla giriş yapıyorsun. Bir şifre belirlersen bundan sonra e-posta ve şifrenle girebilirsin.'}
        </Body>
        <Button label={member.hasPassword ? 'Şifreyi değiştir' : 'Şifre belirle'} variant="secondary" onPress={() => router.push('/hesap/sifre')} />
      </Card>

      {member.healthDataConsentAt ? (
        <Card style={{ gap: space.sm }}>
          <Heading>Sağlık verisi açık rızası</Heading>
          <Body muted>{longDate(member.healthDataConsentAt)} tarihinde verdin. Geri almak istersen koçuna yazman yeterli.</Body>
        </Card>
      ) : (
        <HealthConsent />
      )}

      <Card style={{ gap: space.md }}>
        <Heading>Bu telefonda</Heading>
        <Body muted>Bildirimler, Face ID ile giriş ve antrenman, öğün, su hatırlatmaları.</Body>
        <Button label="Ayarlar" variant="secondary" onPress={() => router.push('/hesap/telefon')} />
      </Card>

      <Reminders member={member} />
      <DataExport token={session.token} />
      <AccountDeletion member={member} />

      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut(true)} />
    </Screen>
  )
}

function Heading({ children }: { children: string }) {
  return <Text style={styles.heading}>{upper(children)}</Text>
}

function Reminders({ member }: { member: Member }) {
  const reminders = useSetReminders()
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.switchRow}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
          <Heading>E-posta hatırlatmaları</Heading>
          <Body muted>Üyelik yenileme, haftalık takip ve ölçüm günü için e-posta.</Body>
        </View>
        <Switch
          accessibilityLabel="E-posta hatırlatmaları"
          value={reminders.isPending ? reminders.variables : member.remindersEnabled}
          disabled={reminders.isPending}
          onValueChange={(enabled) => reminders.mutate(enabled)}
          trackColor={{ true: colors.primary, false: colors.surfaceHigh }}
          thumbColor={colors.textPrimary}
        />
      </View>
      {reminders.isError ? <ErrorText>{reminders.error.message}</ErrorText> : null}
    </Card>
  )
}

function DataExport({ token }: { token: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const download = async () => {
    setBusy(true)
    setError(null)
    try {
      await downloadMyData(token)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'İndirilemedi.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card style={{ gap: space.md }}>
      <Heading>Verilerim</Heading>
      <Body muted>
        Seninle ilgili tutulan her şeyin bir kopyası: ölçümler, takipler, antrenman ve beslenme kayıtları, koçunla
        yazışmaların, fotoğrafların ve sesli mesajlar. Tek bir ZIP dosyası olarak iner; içindeki BENIOKU.txt neyin nerede
        olduğunu anlatır.
      </Body>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={busy ? 'Hazırlanıyor…' : 'Verilerimi indir'} variant="secondary" busy={busy} onPress={() => void download()} />
    </Card>
  )
}

/**
 * Deleting an account stays with the coach, but the member starts it here (the stores require that it can be started
 * from inside the app). Until the coach deletes the account, the member can take the request back.
 */
function AccountDeletion({ member }: { member: Member }) {
  const request = useDeletionRequest()
  const [confirming, setConfirming] = useState(false)
  const requestedAt = member.deletionRequestedAt ?? null
  return (
    <Card style={[{ gap: space.md }, styles.danger]}>
      <Heading>Hesabı sil</Heading>
      {requestedAt ? (
        <>
          <Body muted>
            {longDate(requestedAt)} tarihinde silme talebinde bulundun; koçun hesabını ve verilerini silecek. Sorusu olursa
            Mesajlar'dan yazar.
          </Body>
          <Button label="Vazgeçtim, talebi geri al" variant="ghost" busy={request.isPending} onPress={() => request.mutate(false)} />
        </>
      ) : (
        <>
          <Body muted>
            Hesabını ve tüm verilerini (ölçümler, fotoğraflar, planlar, mesajlar) silmek istersen talebini koça gönderirsin.
            Koçun hesabı siler; bu geri alınamaz.
          </Body>
          {confirming ? (
            <View style={{ gap: space.sm }}>
              <Button
                label="Evet, silme talebi gönder"
                variant="danger"
                busy={request.isPending}
                onPress={() => request.mutate(true, { onSuccess: () => setConfirming(false) })}
              />
              <Button label="Vazgeç" variant="ghost" onPress={() => setConfirming(false)} />
            </View>
          ) : (
            <Button label="Hesabımı sil" variant="dangerOutline" onPress={() => setConfirming(true)} />
          )}
        </>
      )}
      {request.isError ? <ErrorText>İşlem yapılamadı, tekrar dene.</ErrorText> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  danger: { borderColor: 'rgba(255, 90, 90, 0.3)' },
})
