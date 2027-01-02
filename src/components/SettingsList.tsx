import { router, type Href } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon, type IconName } from '@/components/icons'
import { Text } from '@/components/Text'
import { colors, radius, space } from '@/lib/theme'

export interface SettingsItem {
  title: string
  hint?: string
  icon: IconName
  href: Href
  /** A short word on the right, e.g. "Talep gönderildi". */
  note?: string
}

/** A settings-style list, as on a phone's own settings: one row per place, an icon, a line of hint and a chevron. */
export function SettingsList({ items }: { items: SettingsItem[] }) {
  return (
    <View style={styles.list}>
      {items.map((item, index) => (
        <Pressable
          key={item.title}
          accessibilityRole="button"
          accessibilityLabel={item.title}
          onPress={() => router.push(item.href)}
          style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && { backgroundColor: colors.surfaceElevated }]}
        >
          <View style={styles.icon}>
            <Icon name={item.icon} size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
            <Text style={styles.title}>{item.title}</Text>
            {item.hint ? <Text style={styles.hint}>{item.hint}</Text> : null}
          </View>
          {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
          <Icon name="chevronRight" size={18} color={colors.textMuted} />
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outline, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.md, minHeight: 60 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  hint: { color: colors.textSecondary, fontSize: 13 },
  note: { color: colors.error, fontSize: 13, fontWeight: '700' },
})
