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
  badge?: number
}

/**
 * The bar at the bottom: an icon over each label, the current section in black, nothing else. Only the listed
 * routes are drawn; the area's other screens are opened from inside it.
 */
export function TabBar({ state, navigateToTab, items }: TabBarProps & { items: TabItem[] }) {
  const insets = useSafeAreaInsets()
  const current = state.routes[state.index]?.name
  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.row}>
        {items.map((item) => {
          const active = item.name === current
          const go = () => {
            const route = state.routes.find((entry) => entry.name === item.name)
            if (route && !active) navigateToTab(route.key)
          }
          const tint = active ? colors.textPrimary : colors.textMuted
          const label = item.badge ? `${item.label}, ${item.badge} okunmamış` : item.label
          return (
            <Pressable
              key={item.name}
              onPress={go}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              style={styles.item}
            >
              <View>
                <Icon name={item.icon} color={tint} />
                {item.badge ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge > 9 ? '9+' : item.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={[styles.label, { color: tint }, active && { fontWeight: '700' }]}>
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
  outer: { backgroundColor: colors.canvas, paddingHorizontal: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border },
  row: { flexDirection: 'row', maxWidth: 560, width: '100%', alignSelf: 'center' },
  item: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { fontSize: 13, fontWeight: '600', letterSpacing: 0 },
  badge: {
    position: 'absolute',
    right: -10,
    top: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.onAction, fontSize: 13, fontWeight: '700' },
})
