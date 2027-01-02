import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text, TextInput } from '@/components/Text'
import { Button, ErrorText } from '@/components/ui'
import { ChipStrip } from '@/components/form'
import { useMessageTemplates, useReactToWorkout } from '@/lib/commsQueries'
import { localDay } from '@/lib/schedule'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { WORKOUT_REACTIONS, type WorkoutLog } from '@/types/training'

/** The next fourteen days as chips: "Bugün", "Yarın", then the date (5 Ara …). */
export function DayChips({ day, onDay }: { day: string; onDay: (day: string) => void }) {
  const days = useMemo(() => {
    const now = new Date()
    return Array.from({ length: 14 }, (_v, index) => {
      const value = localDay(now, index)
      const label = index === 0 ? 'Bugün' : index === 1 ? 'Yarın' : new Date(`${value}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
      return { value, label }
    })
  }, [])
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
      {days.map((entry) => (
        <Pressable
          key={entry.value}
          accessibilityRole="radio"
          accessibilityState={{ selected: entry.value === day }}
          onPress={() => onDay(entry.value)}
          style={[styles.chip, entry.value === day && styles.chipOn]}
        >
          <Text style={[styles.chipText, entry.value === day && { color: colors.canvas }]}>{entry.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  )
}

/** The day chips and a time box: when a scheduled message goes. */
export function DayTimePicker({ day, time, onDay, onTime }: { day: string; time: string; onDay: (day: string) => void; onTime: (time: string) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <DayChips day={day} onDay={onDay} />
      <TextInput
        accessibilityLabel="Saat"
        value={time}
        onChangeText={onTime}
        placeholder="09:30"
        placeholderTextColor={colors.textMuted}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
        style={styles.input}
      />
    </View>
  )
}

/** The coach's saved replies as chips; tapping one puts its text in the box. */
export function TemplatePicker({ onPick }: { onPick: (body: string) => void }) {
  const templates = useMessageTemplates()
  if (templates.isLoading) return null
  if ((templates.data ?? []).length === 0) return <Text style={styles.hint}>Hazır cevap yok. Mesajlar → Araçlar'dan ekleyebilirsin.</Text>
  return (
    <ChipStrip label="Hazır cevaplar" bleed={space.md}>
      {templates.data!.map((template) => (
        <Pressable key={template.id} accessibilityRole="button" accessibilityLabel={`Hazır cevap: ${template.title}`} onPress={() => onPick(template.body)} style={styles.chip}>
          <Text style={styles.chipText} numberOfLines={1}>
            {template.title}
          </Text>
        </Pressable>
      ))}
    </ChipStrip>
  )
}

/** Under a workout in the student's file: the coach's emoji and a one-line comment (up to 300 characters). */
export function ReactionBox({ log, memberId }: { log: WorkoutLog; memberId: string }) {
  const react = useReactToWorkout(memberId)
  const [reaction, setReaction] = useState<string | null>(log.coachReaction ?? null)
  const [comment, setComment] = useState(log.coachComment ?? '')
  const changed = reaction !== (log.coachReaction ?? null) || comment.trim() !== (log.coachComment ?? '')
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.heading}>{upper('Tepkin')}</Text>
      <View style={styles.wrap}>
        {WORKOUT_REACTIONS.map((emoji) => (
          <Pressable
            key={emoji}
            accessibilityRole="radio"
            accessibilityLabel={`Tepki ${emoji}`}
            accessibilityState={{ selected: reaction === emoji }}
            onPress={() => setReaction(reaction === emoji ? null : emoji)}
            style={[styles.emoji, reaction === emoji && styles.chipOn]}
          >
            <Text style={{ fontSize: 20 }}>{emoji}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        accessibilityLabel="Antrenman yorumu"
        value={comment}
        onChangeText={setComment}
        placeholder="Kısa bir yorum (isteğe bağlı)"
        placeholderTextColor={colors.textMuted}
        maxLength={300}
        style={styles.input}
      />
      {react.isError ? <ErrorText>{react.error.message}</ErrorText> : null}
      {changed ? (
        <Button
          label="Gönder"
          variant="secondary"
          busy={react.isPending}
          onPress={() => react.mutate({ id: log.id, reaction, comment: comment.trim() || null })}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', maxWidth: '100%' },
  chipOn: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
  chipText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  emoji: { width: 46, height: 42, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, color: colors.textPrimary, paddingHorizontal: space.md, fontSize: 17 },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  hint: { color: colors.textMuted, fontSize: 13 },
})
