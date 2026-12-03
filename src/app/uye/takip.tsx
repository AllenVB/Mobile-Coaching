import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { HealthConsent } from '@/components/HealthConsent'
import { MonthlyView } from '@/components/tracking/MonthlyView'
import { PhotosView } from '@/components/tracking/PhotosView'
import { WeeklyCheckView } from '@/components/tracking/WeeklyCheckView'
import { Body, Eyebrow, Segmented, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { colors, space } from '@/lib/theme'

type Tab = 'haftalik' | 'aylik' | 'fotograf'

const TABS: { value: Tab; label: string }[] = [
  { value: 'haftalik', label: 'Haftalık' },
  { value: 'aylik', label: 'Aylık' },
  { value: 'fotograf', label: 'Fotoğraf' },
]

/**
 * "Ölçümlerim", as on the website: the body data on one screen — the weekly check-in (the week's weight with it), the
 * monthly table and the progress photos. Everything here is health data, so it opens only after the explicit consent.
 */
export default function Measurements() {
  const session = useMemberSession()
  const { sekme } = useLocalSearchParams<{ sekme?: string }>()
  const [tab, setTab] = useState<Tab>(() => (TABS.some((entry) => entry.value === sekme) ? (sekme as Tab) : 'haftalik'))
  if (!session) return null
  const consented = Boolean(session.member.healthDataConsentAt)

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.xs }}>
            <Eyebrow>Ölçümlerim</Eyebrow>
            <Title>Vücut verilerin</Title>
          </View>
          {consented ? (
            <>
              <Segmented options={TABS} value={tab} onChange={setTab} />
              {tab === 'haftalik' ? <WeeklyCheckView /> : null}
              {tab === 'aylik' ? <MonthlyView /> : null}
              {tab === 'fotograf' ? <PhotosView /> : null}
            </>
          ) : (
            <>
              <Body muted>Ölçüm, fotoğraf ve haftalık takip sağlık verisi olduğu için önce açık rızan gerekiyor.</Body>
              <HealthConsent />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
})
