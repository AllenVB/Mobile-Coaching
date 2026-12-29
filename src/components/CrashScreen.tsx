import type { ErrorBoundaryProps } from 'expo-router'
import { useEffect } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Button } from '@/components/ui'
import { reportCrash } from '@/lib/crashReporter'
import { colors, space } from '@/lib/theme'

/**
 * What stands in for a screen that failed to draw, where the app used to close. It uses nothing that comes from the
 * app's providers (session, queries, safe area): the failure may be in one of them.
 */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    void reportCrash(error)
  }, [error])
  return (
    <ScrollView style={{ backgroundColor: colors.canvas }} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Bir şey ters gitti</Text>
      <Text style={styles.text}>Bu ekran açılamadı. Kaydettiğin veriler duruyor. Hatanın kaydı, kim olduğun yazılmadan, düzeltilmesi için gönderilir.</Text>
      <Button label="Tekrar dene" onPress={() => void retry()} />
      <View>
        <Text style={styles.hint}>Tekrar olursa uygulamayı tamamen kapatıp aç. Düzelmezse koçuna haber ver.</Text>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.lg },
  title: { color: colors.textPrimary, fontSize: 26, fontWeight: '800' },
  text: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
})
