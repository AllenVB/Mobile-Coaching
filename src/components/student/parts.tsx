import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { Body, Button, Card, ErrorText, Field } from '@/components/ui'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { kgText } from '@/lib/workout'
import type { WorkoutLog } from '@/types/training'

/** Shared pieces of the student's file. */

export function Heading({ children }: { children: string }) {
  return <Text style={styles.heading}>{upper(children)}</Text>
}

export function Muted({ children }: { children: React.ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>
}

/** "2 hareket · 9 set · 4.250 kg toplam" */
export function workoutSummary(log: WorkoutLog): string {
  const exercises = new Set(log.sets.map((set) => set.planExerciseId)).size
  const volume = log.sets.reduce((total, set) => total + (set.weightKg ?? 0) * set.reps, 0)
  return `${exercises} hareket · ${log.sets.length} set${volume > 0 ? ` · ${kgText(Math.round(volume))} kg toplam` : ''}`
}

/** The coach's answer: shown when given, otherwise a box to write it (the member is notified). */
export function ReplyBox({ reply, onSend, busy, error }: { reply: string | null; onSend: (text: string, done: () => void) => void; busy: boolean; error: string | null }) {
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(false)
  if (reply && !editing) {
    return (
      <View style={styles.reply}>
        <Text style={styles.replyLabel}>{upper('Yanıtın')}</Text>
        <Body>{reply}</Body>
        <Button
          label="Değiştir"
          variant="ghost"
          onPress={() => {
            setText(reply)
            setEditing(true)
          }}
        />
      </View>
    )
  }
  return (
    <View style={{ gap: space.sm }}>
      <Field label="Yanıtın" multiline maxLength={3000} value={text} onChangeText={setText} style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: space.md }} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button
        label="Yanıtla"
        busy={busy}
        disabled={!text.trim()}
        onPress={() =>
          onSend(text.trim(), () => {
            setText('')
            setEditing(false)
          })
        }
      />
    </View>
  )
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card style={{ gap: space.md }}>
      <Heading>{title}</Heading>
      {children}
    </Card>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  reply: { borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.3)', backgroundColor: 'rgba(255, 107, 44, 0.06)', borderRadius: radius.md, padding: space.md, gap: space.xs },
  replyLabel: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
})
