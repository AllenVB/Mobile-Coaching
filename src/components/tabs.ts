import { colors } from '@/lib/theme'

/** The bottom bar of both areas: text tabs on the dark canvas, the current one in the brand colour. */
export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.textMuted,
  tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 64, paddingTop: 6 },
  tabBarLabelStyle: { fontSize: 13, fontWeight: '700' as const },
  tabBarIconStyle: { display: 'none' as const },
  sceneStyle: { backgroundColor: colors.canvas },
}
