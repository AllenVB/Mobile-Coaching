import type { Tabs } from 'expo-router/tabs'
import type { ComponentProps } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icon, type IconName } from '@/components/icons'
import { Text } from '@/components/Text'
import { colors } from '@/lib/theme'

/** Both areas draw their own bar (TabBar below); these only set the screens behind it. */
export const tabScreenOptions = {
  headerShown: false,
  sceneStyle: { backgroundColor: colors.canvas },
}

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

export interface TabItem {
  /** The route's file name in the area: "index", "planlar"… */
  name: string
  label: string
  icon: IconName
  /** The member's "Ana Menü": a raised round button in the middle of the bar, as on the website. */
  center?: boolean
  badge?: number
}

/**
 * The website's phone tab bar (PortalTabBar): a rounded capsule above the bottom edge, an icon over each label, the
 * current section in a soft bubble and the brand colour. Only the listed routes are drawn; the area's other screens
 * are opened from inside it.
 */
export function TabBar({ state, navigateToTab, items }: TabBarProps & { items: TabItem[] }) {
  const insets = useSafeAreaInsets()
  const current = state.routes[state.index]?.name
  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.capsule}>
        {items.map((item) => {
          const active = item.name === current
          const go = () => {
            const route = state.routes.find((entry) => entry.name === item.name)
            if (route && !active) navigateToTab(route.key)
          }
          const tint = active ? colors.primary : colors.textMuted
          const label = item.badge ? `${item.label}, ${item.badge} okunmamış` : item.label
          if (item.center) {
            return (
              <Pressable key={item.name} onPress={go} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={label} style={styles.centerItem}>
                <View style={[styles.centerButton, { opacity: active ? 1 : 0.88 }]}>
                  <Icon name={item.icon} color={colors.canvas} size={24} />
                </View>
                <Text numberOfLines={1} style={[styles.label, { color: tint }]}>
                  {item.label}
                </Text>
              </Pressable>
            )
          }
          return (
            <Pressable
              key={item.name}
              onPress={go}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              style={[styles.item, active && styles.bubble]}
            >
              <View>
                <Icon name={item.icon} color={tint} />
                {item.badge ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge > 9 ? '9+' : item.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={[styles.label, { color: tint }]}>
                {item.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  outer: { backgroundColor: colors.canvas, paddingHorizontal: 12, paddingTop: 6 },
  // The site's .glass: a near-solid fallback (no blur behind a native view), a light top edge and a drop shadow.
  capsule: {
    flexDirection: 'row',
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    borderRadius: 28,
    padding: 6,
    backgroundColor: 'rgba(27, 22, 21, 0.97)',
    borderWidth: 1,
    borderColor: 'rgba(255, 237, 226, 0.1)',
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.07), 0px 12px 32px -12px rgba(0, 0, 0, 0.7)',
  },
  item: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 22, paddingHorizontal: 4 },
  // The site's .glass-bubble around the current section.
  bubble: {
    backgroundColor: 'rgba(255, 245, 238, 0.11)',
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.14), inset 0px -1px 0px rgba(0, 0, 0, 0.18), 0px 4px 14px -6px rgba(0, 0, 0, 0.6)',
  },
  centerItem: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 52, alignItems: 'center', justifyContent: 'flex-end', gap: 2, paddingHorizontal: 4 },
  centerButton: {
    marginTop: -28,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.canvas,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.45)',
  },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: -0.3 },
  badge: {
    position: 'absolute',
    right: -10,
    top: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.canvas, fontSize: 12, fontWeight: '700' },
})
