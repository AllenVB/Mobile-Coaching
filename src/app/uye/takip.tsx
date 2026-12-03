import { Ionicons } from '@expo/vector-icons'
import { router, type Href } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { HealthConsent } from '@/components/HealthConsent'
import { Body, Eyebrow, Screen, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { colors, radius, space } from '@/lib/theme'

type IconName = keyof typeof Ionicons.glyphMap

const SECTIONS: { href: Href; icon: IconName; title: string; text: string }[] = [
  { href: '/takip/haftalik', icon: 'calendar-outline', title: 'Haftalık takip', text: 'Kilon, uyku, stres, enerji, açlık ve istek/şikayetlerin. Koçun aynı kartta yanıtlar.' },
  { href: '/takip/olcumler', icon: 'resize-outline', title: 'Ölçümler', text: 'Kilo ve çevre ölçülerin; ayda bir de aylık ölçü tablosu.' },
  { href: '/takip/fotograflar', icon: 'body-outline', title: 'İlerleme fotoğrafları', text: 'Her ay 5 pozda fotoğraf; yalnızca sen ve koçun görürsün.' },
]

/**
 * "Ölçümlerim": the body data only, as on the website — weekly check-in, measurements with the monthly table, and
 * progress photos (meal photos live under Planlarım → Beslenme). Everything here is health data, so it opens only after
 * the explicit consent.
 */
export default function Tracking() {
  const session = useMemberSession()
  if (!session) return null
  const consented = Boolean(session.member.healthDataConsentAt)
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Ölçümlerim</Eyebrow>
        <Title>Vücut verilerin</Title>
      </View>
      {consented ? (
        SECTIONS.map((section) => (
          <Pressable
            key={section.title}
            accessibilityRole="button"
            accessibilityLabel={section.title}
            onPress={() => router.push(section.href)}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.icon}>
              <Ionicons name={section.icon} size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
              <Text style={styles.title}>{section.title}</Text>
              <Text style={styles.text}>{section.text}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ))
      ) : (
        <>
          <Body muted>Ölçüm, fotoğraf ve haftalık takip bölümleri sağlık verisi olduğu için önce açık rızan gerekiyor.</Body>
          <HealthConsent />
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  icon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: 'rgba(224, 137, 95, 0.12)', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  text: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
})
