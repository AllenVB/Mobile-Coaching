import { Stack, router, useLocalSearchParams } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'

import { ExerciseMedia } from '@/components/ExerciseMedia'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Loading } from '@/components/ui'
import { exercisesOf } from '@/lib/plan'
import { useTrainingPlan } from '@/lib/queries'
import { upper } from '@/lib/text'
import { SET_TONE_COLORS, setToneOf } from '@/lib/setTone'
import { colors, radius, space } from '@/lib/theme'
import type { SetType } from '@/types/training'

/** One training day to read in the gym: each exercise as a card, one line per set, then its notes. */
export default function TrainingDay() {
  const { dayId } = useLocalSearchParams<{ dayId: string }>()
  const training = useTrainingPlan()
  const day = training.data?.days.find((candidate) => candidate.id === dayId)

  return (
    <ScrollView style={{ backgroundColor: colors.canvas }} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: day?.name ?? 'Antrenman' }} />
      {training.isLoading ? <Loading /> : null}
      {training.isError ? <ErrorText>{training.error.message}</ErrorText> : null}
      {!training.isLoading && !day ? <Empty title="Bu gün programında bulunamadı" /> : null}
      {day?.note ? <Body muted>{day.note}</Body> : null}
      {day && day.exercises.length > 0 ? (
        <Button label="Antrenmanı kaydet" onPress={() => router.push({ pathname: '/kayit/[dayId]', params: { dayId: day.id } })} />
      ) : null}
      {day
        ? exercisesOf(day).map((item) => (
            <Card key={item.exercise.id} style={[styles.card, item.inSuperset && styles.superset]}>
              <View style={styles.head}>
                <View style={[styles.badge, item.inSuperset && { backgroundColor: colors.textPrimary }]}>
                  <Text style={[styles.badgeText, item.inSuperset && { color: colors.canvas }]}>{item.badge}</Text>
                </View>
                <Text style={styles.name}>{item.exercise.exercise.name}</Text>
                {item.rest ? (
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.restLabel}>{upper('Dinlenme')}</Text>
                    <Text style={styles.rest}>{item.rest}</Text>
                  </View>
                ) : null}
              </View>
              <ExerciseMedia exercise={item.exercise.exercise} />
              <View style={styles.sets}>
                {item.sets.map((set) => (
                  <View key={set.label} style={styles.setRow}>
                    <Text style={styles.setLabel}>{upper(set.label)}</Text>
                    <Text style={styles.setReps}>{set.reps}</Text>
                    <Text style={[styles.setKind, toneStyle(set.type)]}>{set.kind}</Text>
                    {set.drop ? <Text style={styles.drop}>↳ {set.drop}</Text> : null}
                  </View>
                ))}
              </View>
              {item.notes.map((note) => (
                <View key={note.label + note.text} style={styles.note}>
                  <Text style={styles.noteLabel}>{note.label}</Text>
                  <Text style={styles.noteText}>{note.text}</Text>
                </View>
              ))}
            </Card>
          ))
        : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  card: { gap: space.md },
  superset: { borderLeftColor: colors.primary, borderLeftWidth: 3 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { minWidth: 34, height: 28, borderRadius: 8, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.textPrimary, fontSize: 13, fontWeight: '900' },
  name: { flex: 1, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  restLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  rest: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  sets: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, overflow: 'hidden' },
  setRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.md,
    rowGap: 2,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    backgroundColor: colors.surfaceElevated,
  },
  setLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2, width: 52 },
  setReps: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  setKind: { fontSize: 13, fontWeight: '800', marginLeft: 'auto', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  drop: { color: colors.textSecondary, fontSize: 15, width: '100%', paddingLeft: 64 },
  note: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md },
  noteLabel: { color: colors.primary, fontSize: 15, fontWeight: '800', minWidth: 64 },
  noteText: { flex: 1, color: colors.textPrimary, fontSize: 15, lineHeight: 20 },
})

function toneStyle(type: SetType) {
  const tone = SET_TONE_COLORS[setToneOf(type)]
  return { color: tone.fg, backgroundColor: tone.bg, borderColor: tone.border }
}
