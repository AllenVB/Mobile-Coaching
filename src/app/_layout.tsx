import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import * as Notifications from 'expo-notifications'
import { Stack, router, useSegments } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect, useState } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { AppLock } from '@/components/AppLock'
import { CrashScreen } from '@/components/CrashScreen'
import { StartUp } from '@/components/StartUp'
import { AuthProvider } from '@/lib/auth'
import { noteScreen, sendCrashReports, watchForCrashes } from '@/lib/crashReporter'
import { FONT_ASSETS } from '@/lib/fontAssets'
import { HEADER_FONT } from '@/lib/fonts'
import { appRouteFor } from '@/lib/notificationLinks'
import { phoneFeaturesAvailable, showNotificationsInForeground } from '@/lib/phone'
import { colors } from '@/lib/theme'

watchForCrashes()
// The phone's own start-up picture stays until ours, which begins as the same picture, is drawn (StartUp).
void SplashScreen.preventAutoHideAsync().catch(() => undefined)
showNotificationsInForeground()

/** Any screen that fails to draw shows this instead of closing the app (expo-router looks for this export). */
export { CrashScreen as ErrorBoundary }

/** Tells the crash record which screen is open, and sends what an earlier crash left behind. */
function useCrashRecord() {
  const segments = useSegments()
  useEffect(() => noteScreen(segments), [segments])
  useEffect(() => void sendCrashReports(), [])
}

/** A tapped notification opens its screen: a reminder carries the app route, the coach's notifications a website path. */
function routeOf(response: Notifications.NotificationResponse): string {
  const data = response.notification.request.content.data as { route?: unknown; url?: unknown } | undefined
  if (typeof data?.route === 'string') return data.route
  return appRouteFor(typeof data?.url === 'string' ? data.url : null)
}

function useNotificationTaps() {
  useEffect(() => {
    if (!phoneFeaturesAvailable) return
    // The tap that opened the app from closed, then every later one.
    // Waits a tick so the navigator is mounted before the first push.
    const first = Notifications.getLastNotificationResponse()
    const timer = first ? setTimeout(() => router.push(routeOf(first)), 0) : null
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => router.push(routeOf(response)))
    return () => {
      if (timer) clearTimeout(timer)
      subscription.remove()
    }
  }, [])
}

export default function RootLayout() {
  useNotificationTaps()
  useCrashRecord()
  const [queryClient] = useState(
    () => {
      const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })
      // An unsent message is not an answer that can be asked for again: it is never thrown away on its own.
      client.setQueryDefaults(['outbox'], { gcTime: Infinity })
      return client
    },
  )
  // The website's typeface, from the app bundle. Nothing is drawn until they are in (a split second); if they cannot
  // be loaded the app goes on in the phone's own font rather than stay blank.
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS)
  if (!fontsLoaded && !fontError) return null
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.canvas },
              headerStyle: { backgroundColor: colors.canvas },
              headerTintColor: colors.textPrimary,
              headerShadowVisible: false,
              headerTitleStyle: { fontFamily: HEADER_FONT },
            }}
          >
            <Stack.Screen name="antrenman/[dayId]" options={{ headerShown: true, title: 'Antrenman', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="kayit/[dayId]" options={{ headerShown: true, title: 'Antrenman kaydı', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="antrenman-ozeti" options={{ headerShown: true, title: 'Antrenman özeti', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="plan/[kind]/[planId]" options={{ headerShown: true, title: 'Plan', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="plan/hareket" options={{ headerShown: true, title: 'Hareket', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="plan/gecmis" options={{ headerShown: true, title: 'Plan geçmişi', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="plan/bildir" options={{ headerShown: true, title: 'Öğrenciye bildir', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="iletisim" options={{ headerShown: true, title: 'İletişim araçları', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hesapla" options={{ headerShown: true, title: 'Hesapla', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="randevular" options={{ headerShown: true, title: 'Randevular', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="rapor" options={{ headerShown: true, title: 'Haftalık rapor', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="guc/index" options={{ headerShown: true, title: '1RM takibi', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="guc/[memberId]" options={{ headerShown: true, title: '1RM grafikleri', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="yanit-sirasi" options={{ headerShown: true, title: 'Yanıt sırası', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hatalar" options={{ headerShown: true, title: 'Uygulama hataları', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="son-girilenler" options={{ headerShown: true, title: 'Son girilenler', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="basvurular" options={{ headerShown: true, title: 'Başvurular', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="ogrenci/[memberId]" options={{ headerShown: true, title: 'Öğrenci', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="ogrenci/yeni" options={{ headerShown: true, title: 'Yeni öğrenci', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="sohbet/[memberId]" options={{ headerShown: true, title: 'Mesajlar', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hesap/profil" options={{ headerShown: true, title: 'Bilgilerim', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hesap/sifre" options={{ headerShown: true, title: 'Şifre', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="gecmis/antrenman" options={{ headerShown: true, title: 'Geçmiş antrenmanlarım', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="gecmis/ozet" options={{ headerShown: true, title: 'Özetim', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="gecmis/gelisim" options={{ headerShown: true, title: 'Gelişim kayıtlarım', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="programlarim/index" options={{ headerShown: true, title: 'Kendi programlarım', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="programlarim/[planId]" options={{ headerShown: true, title: 'Programım', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="programlarim/hareket" options={{ headerShown: true, title: 'Hareket', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hesap/telefon" options={{ headerShown: true, title: 'Bildirimler ve hatırlatmalar', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hesap/gizlilik" options={{ headerShown: true, title: 'Gizlilik ve verilerim', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="bildirimler" options={{ headerShown: true, title: 'Bildirimler', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="kas-haritasi" options={{ headerShown: true, title: 'Kas haritam', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="takip/beslenme" options={{ headerShown: true, title: 'Beslenme kaydı', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="takip/aktivite" options={{ headerShown: true, title: 'Adım ve kardiyo', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="takip/ogunler" options={{ headerShown: true, title: 'Öğün fotoğrafları', headerBackTitle: 'Geri' }} />
          </Stack>
          <AppLock />
          <StartUp />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
