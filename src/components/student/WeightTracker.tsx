import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { LiftProgress } from '@/components/tracking/LiftProgress'
import { Card, ErrorText } from '@/components/ui'
import { useStudentTrainingStats } from '@/lib/coachQueries'
import { liftDays, liftsOf } from '@/lib/liftProgress'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { kgText } from '@/lib/workout'

/** The chip for every day together; a day cannot be called this, names are never blank. */
const ALL_DAYS = ''

/**
 * "Ağırlık takibi" in the student's file: pick an exercise and see its estimated 1RM move from workout to workout,
 * across programmes. The day chips narrow it to one training day.
 */
export function WeightTracker({ memberId, today }: { memberId: string; today: string }) {
  const stats = useStudentTrainingStats(memberId)
  const [day, setDay] = useState(ALL_DAYS)
  const [openId, setOpenId] = useState<string | null>(null)
  if (stats.isError) return <ErrorText>{stats.error.message}</ErrorText>
  const exercises = stats.data?.exercises ?? []
  if (liftsOf(exercises).length === 0) return null
  const days = liftDays(exercises)

  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.heading}>{upper('Ağırlık takibi')}</Text>
      <Text style={styles.muted}>Harekete dokun. Her nokta o antrenmanın en güçlü setinden tahmini 1RM; eski programlardakiler de burada kalır.</Text>
      {days.length > 1 ? (
        <Chips label="Antrenman günü" options={[{ value: ALL_DAYS, label: 'Tüm günler' }, ...days.map((name) => ({ value: name, label: name }))]} value={day} onChange={setDay} />
      ) : null}
      {liftsOf(exercises, day === ALL_DAYS ? null : day).map((lift) => {
        const open = lift.id === openId
        return (
          <View key={lift.id} style={[styles.exercise, open && { borderColor: colors.primary }]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpenId(open ? null : lift.id)} style={styles.head}>
              <Text style={styles.name}>{lift.name}</Text>
              <Text style={styles.muted}>1RM {kgText(lift.points[lift.points.length - 1].estimatedOneRepMaxKg)} kg</Text>
              <Text style={{ color: colors.primary }}>{open ? '▴' : '▾'}</Text>
            </Pressable>
            {open ? (
              <View style={styles.body}>
                <LiftProgress lift={lift} today={today} />
              </View>
            ) : null}
          </View>
        )
      })}
    </Card>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  muted: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  exercise: { borderWidth: 1, borderColor: colors.outline, borderRadius: radius.md, backgroundColor: colors.surfaceHigh },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.sm },
  name: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  body: { padding: space.md, borderTopWidth: 1, borderTopColor: colors.border },
})
