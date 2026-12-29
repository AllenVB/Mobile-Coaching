import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { firstSteps, type FirstStep } from '@/lib/firstSteps'
import { phoneStore } from '@/lib/phoneStore'
import { useTrainingPlan, useWorkoutLogs } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { useMeasurements } from '@/lib/trackingQueries'

const HIDDEN_KEY = 's2000.firstStepsHidden'

/** "İlk adımların": three things for a new member, gone when they are done, put away, or the first month is over. */
export function FirstStepsCard({ onLog }: { onLog: () => void }) {
  const session = useMemberSession()
  const plan = useTrainingPlan()
  const logs = useWorkoutLogs()
  const measurements = useMeasurements()
  const [now] = useState(() => Date.now())
  // Whose list was put away on this phone; undefined until it has been read.
  const [hiddenFor, setHiddenFor] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    void phoneStore.getItem(HIDDEN_KEY).then(setHiddenFor, () => setHiddenFor(null))
  }, [])

  const member = session?.member
  if (!member || hiddenFor === undefined || hiddenFor === member.id) return null
  const consented = Boolean(member.healthDataConsentAt)
  const steps = firstSteps({
    createdAt: member.createdAt,
    consented,
    measurements: measurements.data?.length,
    workouts: logs.data?.length,
    hasPlan: (plan.data?.days.length ?? 0) > 0,
    now,
  })
  if (!steps) return null

  const open = (step: FirstStep) => {
    if (step.id === 'consent') router.push('/hesap/gizlilik')
    else if (step.id === 'measurement') router.push('/uye/takip')
    else onLog()
  }
  const hide = () => {
    setHiddenFor(member.id)
    void phoneStore.setItem(HIDDEN_KEY, member.id).catch(() => undefined)
  }

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.top}>
        <Text style={styles.heading}>{upper('İlk adımların')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="İlk adımlar listesini gizle" onPress={hide} hitSlop={10}>
          <Text style={styles.hide}>Gizle</Text>
        </Pressable>
      </View>
      {steps.map((step) => {
        const closed = step.done || step.waiting
        return (
          <Pressable
            key={step.id}
            accessibilityRole="button"
            accessibilityLabel={`${step.title}${step.done ? ', yapıldı' : ''}`}
            accessibilityState={{ disabled: closed }}
            disabled={closed}
            onPress={() => open(step)}
            style={({ pressed }) => [styles.step, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.mark, step.done && styles.markDone]}>{step.done ? <Icon name="check" size={15} color={colors.canvas} /> : null}</View>
            <View style={styles.text}>
              <Text style={[styles.title, step.done && styles.titleDone]}>{step.title}</Text>
              {step.done ? null : <Text style={styles.hint}>{step.hint}</Text>}
            </View>
            {closed ? null : <Icon name="chevronRight" size={18} color={colors.textMuted} />}
          </Pressable>
        )
      })}
    </Card>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.6 },
  hide: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingVertical: space.xs },
  mark: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  markDone: { backgroundColor: colors.success, borderColor: colors.success },
  text: { flex: 1, flexBasis: 0, minWidth: 0, gap: 1 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  titleDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  hint: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
})
