import { router, useLocalSearchParams } from 'expo-router'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { HealthConsent } from '@/components/HealthConsent'
import { MonthlyView } from '@/components/tracking/MonthlyView'
import { PhotosView } from '@/components/tracking/PhotosView'
import { WeeklyCheckView } from '@/components/tracking/WeeklyCheckView'
import { Body, Segmented, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { colors, space } from '@/lib/theme'

type Tab = 'aylik' | 'haftalik' | 'fotograf'

const TABS: { value: Tab; label: string }[] = [
  { value: 'aylik', label: 'Ölçüm' },
  { value: 'haftalik', label: 'Haftalık' },
  { value: 'fotograf', label: 'Fotoğraf' },
]

/**
 * "Ölçümlerim", as on the website: the body data on one screen — the two-weekly check (weight, measures), the weekly
 * check-in and the progress photos. Everything here is health data, so it opens only after the explicit consent.
 */
export default function Measurements() {
  const session = useMemberSession()
  const { sekme } = useLocalSearchParams<{ sekme?: string }>()
  // The address holds the open tab: this screen stays mounted, and a link or notification changes only the address.
  const tab: Tab = TABS.some((entry) => entry.value === sekme) ? (sekme as Tab) : 'aylik'
  const setTab = (next: Tab) => router.setParams({ sekme: next })
  if (!session) return null
  const consented = Boolean(session.member.healthDataConsentAt)

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Title>Ölçümlerim</Title>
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
