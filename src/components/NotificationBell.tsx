import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { useNotificationUnread } from '@/lib/queries'
import { colors, space } from '@/lib/theme'

/** The member's bell, with the number of unread notifications; opens the list. */
export function NotificationBell() {
  const unread = useNotificationUnread().data?.unread ?? 0
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Bildirimler, ${unread} okunmamış` : 'Bildirimler'}
      onPress={() => router.push('/bildirimler')}
      style={styles.bell}
      hitSlop={6}
    >
      <Icon name="bell" size={24} color={colors.textPrimary} />
      {unread > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bell: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  badgeText: { color: colors.textPrimary, fontSize: 10, fontWeight: '800' },
})
