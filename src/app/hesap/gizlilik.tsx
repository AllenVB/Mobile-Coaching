import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { HealthConsent } from '@/components/HealthConsent'
import { Body, Button, Card, ErrorText } from '@/components/ui'
import { useDeletionRequest, useWithdrawHealthConsent } from '@/lib/accountQueries'
import { useMemberSession } from '@/lib/auth'
import { downloadMyData } from '@/lib/dataExport'
import { longDate } from '@/lib/profileForm'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import type { Member } from '@/types/member'

/**
 * "Gizlilik ve verilerim" (Profil): the health-data consent and taking it back, a copy of everything kept about the
 * member (KVKK article 11), and the account deletion request the stores require.
 */
export default function Privacy() {
  const session = useMemberSession()
  if (!session) return null
  const { member } = session
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {member.healthDataConsentAt ? <GivenConsent givenAt={member.healthDataConsentAt} /> : <HealthConsent />}
      <DataExport token={session.token} />
      <AccountDeletion member={member} />
    </ScrollView>
  )
}

function Heading({ children }: { children: string }) {
  return <Text style={styles.heading}>{upper(children)}</Text>
}

/** The consent already given, as easy to take back as it was to give (website: MemberProfilePage, HealthConsentCard). */
function GivenConsent({ givenAt }: { givenAt: string }) {
  const withdraw = useWithdrawHealthConsent()
  const [confirming, setConfirming] = useState(false)
  return (
    <Card style={{ gap: space.md }}>
      <Heading>Sağlık verisi açık rızası</Heading>
      <Body muted>
        {longDate(givenAt)} tarihinde sağlık verilerinin işlenmesine açık rıza verdin. Geri alırsan ölçüm, fotoğraf ve
        durum bildirimi bölümleri ile telefondan adım aktarımı kapanır, profilindeki boy ve kilo silinir; kayıtlı diğer
        sağlık verilerini koçun en geç 30 gün içinde siler.
      </Body>
      {confirming ? (
        <View style={{ gap: space.sm }}>
          <Button label="Evet, rızamı geri al" variant="danger" busy={withdraw.isPending} onPress={() => withdraw.mutate()} />
          <Button label="Vazgeç" variant="ghost" onPress={() => setConfirming(false)} />
        </View>
      ) : (
        <Button label="Rızamı geri al" variant="secondary" onPress={() => setConfirming(true)} />
      )}
      {withdraw.isError ? <ErrorText>İşlem yapılamadı, tekrar dene.</ErrorText> : null}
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
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  danger: { borderColor: 'rgba(180, 35, 24, 0.3)' },
})
