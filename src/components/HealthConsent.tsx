import { Linking, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText } from '@/components/ui'
import { useGrantHealthConsent } from '@/lib/accountQueries'
import { API_BASE_URL } from '@/lib/client'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'

/**
 * KVKK gate for health data (measurements, photos, check-ins, photo and voice messages). The consent is given on its
 * own, apart from the privacy notice, as on the website (s2000Coaching → components/member/HealthDataConsent.tsx); the
 * full texts are the coach's published legal pages.
 */
export function HealthConsent() {
  const grant = useGrantHealthConsent()
  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.heading}>{upper('Sağlık verisi açık rızası')}</Text>
      <Body muted>
        Ölçülerin (boy, kilo, çevre ölçüleri ve yağ oranı tahmini), ilerleme fotoğrafların, başlangıç anketindeki sağlık
        cevapların, günlük ve haftalık durum bildirimlerin ile mesajlarda paylaştığın fotoğraf ve ses kayıtları KVKK'ya
        göre özel nitelikli kişisel veri (sağlık verisi) sayılır.
      </Body>
      <Body muted>
        Bu veriler yalnızca sana özel antrenman ve beslenme programının hazırlanması ve ilerlemenin takibi için işlenir;
        yalnızca sen ve koçun görürsün, reklam için kullanılmaz. Sunucular Avrupa Birliği'nde (İrlanda) olduğu için
        veriler orada saklanır.
      </Body>
      <Body muted>
        Rıza vermek zorunda değilsin: vermezsen yalnızca ölçüm, fotoğraf ve durum bildirimi bölümleri kapalı kalır.
        Rızanı istediğin zaman Profil → Gizlilik ve verilerim'den geri alabilirsin.
      </Body>
      <View style={styles.links}>
        <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(`${API_BASE_URL}/yasal/acik-riza`)}>
          Açık Rıza Metni
        </Text>
        <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(`${API_BASE_URL}/yasal/kvkk`)}>
          Aydınlatma Metni
        </Text>
      </View>
      {grant.isError ? <ErrorText>Onay kaydedilemedi: {grant.error.message}</ErrorText> : null}
      <Button label="Okudum, açık rıza veriyorum" busy={grant.isPending} onPress={() => grant.mutate()} />
    </Card>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  link: { color: colors.primary, fontSize: 15, fontWeight: '700' },
})
