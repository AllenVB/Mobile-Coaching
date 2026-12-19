import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { amountText } from '@/lib/home'
import { formatWeek, weekEnd } from '@/lib/tracking'
import { colors, space } from '@/lib/theme'
import type { WeeklyNutrition } from '@/types/weeklyNutrition'

type Macros = WeeklyNutrition['weekly']

/** "8 Aralık – 14 Aralık 2026" */
export function weekText(start: string): string {
  return formatWeek({ start, end: weekEnd(start) })
}

/**
 * One week of the food album (website: WeeklyNutritionAlbum): its photo, the week's calories and the macro split in
 * grams, weekly and per day. `photoBase` is the member's or the coach's address; `actions` sit beside the title.
 */
export function WeekNutritionCard({ entry, photoBase, actions }: { entry: WeeklyNutrition; photoBase: string; actions?: ReactNode }) {
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text style={[styles.title, { flex: 1, flexBasis: 0, minWidth: 0 }]}>{weekText(entry.weekStart)}</Text>
        {actions}
      </View>
      {entry.hasPhoto ? (
        <AuthedImage path={`${photoBase}/${entry.id}/photo?v=${encodeURIComponent(entry.updatedAt)}`} style={styles.photo} />
      ) : (
        <View style={styles.noPhoto}>
          <Text style={styles.small}>Bu hafta için fotoğraf yok</Text>
        </View>
      )}
      <View style={{ padding: space.md, gap: space.sm }}>
        <Text style={styles.small}>
          Haftalık toplam <Text style={styles.title}>{amountText(entry.calories)} kcal</Text>
        </Text>
        <MacroTable percents={[entry.carbsPercent, entry.fatPercent, entry.proteinPercent]} weekly={entry.weekly} daily={entry.dailyAverage} />
      </View>
    </Card>
  )
}

/** Grams of each macro for the week and per day, from the week's calories and the split. */
export function MacroTable({ percents, weekly, daily }: { percents: [number, number, number]; weekly: Macros; daily: Macros }) {
  const rows = [
    { label: 'Karbonhidrat', percent: percents[0], weekly: `${amountText(weekly.carbsG)} g`, daily: `${amountText(daily.carbsG)} g` },
    { label: 'Yağ', percent: percents[1], weekly: `${amountText(weekly.fatG)} g`, daily: `${amountText(daily.fatG)} g` },
    { label: 'Protein', percent: percents[2], weekly: `${amountText(weekly.proteinG)} g`, daily: `${amountText(daily.proteinG)} g` },
    { label: 'Kalori', percent: 100, weekly: `${amountText(weekly.calories)}`, daily: `${amountText(daily.calories)} kcal` },
  ]
  return (
    <View>
      <View style={styles.tableRow}>
        <Text style={[styles.th, styles.tableName]} />
        <Text style={[styles.th, styles.tablePercent]}>%</Text>
        <Text style={[styles.th, styles.tableNumber]}>Haftalık</Text>
        <Text style={[styles.th, styles.tableNumber]}>Günlük ort.</Text>
      </View>
      {rows.map((row) => (
        <View key={row.label} style={styles.tableRow}>
          <Text style={[styles.td, styles.tableName]} numberOfLines={1}>
            {row.label}
          </Text>
          <Text style={[styles.td, styles.tablePercent]}>{row.percent}</Text>
          <Text style={[styles.td, styles.tableNumber]}>{row.weekly}</Text>
          <Text style={[styles.td, styles.tableNumber, { fontWeight: '800', color: row.label === 'Kalori' ? colors.primary : colors.textPrimary }]}>{row.daily}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { padding: 0, overflow: 'hidden', gap: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.md, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  photo: { width: '100%', height: 220 },
  noPhoto: { height: 72, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceElevated },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  th: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  td: { color: colors.textSecondary, fontSize: 13 },
  tableName: { flex: 1.4, flexBasis: 0, minWidth: 0 },
  tablePercent: { width: 34, textAlign: 'right' },
  tableNumber: { flex: 1.2, flexBasis: 0, minWidth: 0, textAlign: 'right' },
})
