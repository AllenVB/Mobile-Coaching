import { Ionicons } from '@expo/vector-icons'

import { colors } from '@/lib/theme'

type IconName = keyof typeof Ionicons.glyphMap

/** The bottom bar of both areas: an icon over a label on the dark canvas, the current tab in the brand colour. */
export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.textMuted,
  tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 64, paddingTop: 6 },
  tabBarLabelStyle: { fontSize: 12, fontWeight: '700' as const },
  sceneStyle: { backgroundColor: colors.canvas },
}

/** A tab's icon: the outlined glyph when idle, the filled one when it is the current tab. */
export function tabIcon(filled: IconName, outline: IconName) {
  return function TabIcon({ size, focused }: { size: number; focused: boolean }) {
    return <Ionicons name={focused ? filled : outline} size={size} color={focused ? colors.primary : colors.textMuted} />
  }
}
