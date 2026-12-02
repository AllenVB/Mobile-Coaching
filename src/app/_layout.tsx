import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { AuthProvider } from '@/lib/auth'
import { colors } from '@/lib/theme'

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }),
  )
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.canvas },
              headerStyle: { backgroundColor: colors.canvas },
              headerTintColor: colors.textPrimary,
              headerTitleStyle: { fontWeight: '700' },
            }}
          >
            <Stack.Screen name="antrenman/[dayId]" options={{ headerShown: true, title: 'Antrenman', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="kayit/[dayId]" options={{ headerShown: true, title: 'Antrenman kaydı', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="sohbet/[memberId]" options={{ headerShown: true, title: 'Mesajlar', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hesap/profil" options={{ headerShown: true, title: 'Bilgilerim', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="hesap/sifre" options={{ headerShown: true, title: 'Şifre', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="takip/haftalik" options={{ headerShown: true, title: 'Haftalık takip', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="takip/olcumler" options={{ headerShown: true, title: 'Ölçümler', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="takip/fotograflar" options={{ headerShown: true, title: 'İlerleme fotoğrafları', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="form-kontrol" options={{ headerShown: true, title: 'Form kontrol', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="takip/ogunler" options={{ headerShown: true, title: 'Öğün fotoğrafları', headerBackTitle: 'Geri' }} />
          </Stack>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
