import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon, type IconName } from '@/components/icons'
import { Text } from '@/components/Text'
import { DayTimePicker, TemplatePicker } from '@/components/comms'
import { Button, ErrorText } from '@/components/ui'
import { useCancelScheduled, useScheduleMessage, useScheduledMessages } from '@/lib/commsQueries'
import { localDay, sendAtFrom, sendAtLabel } from '@/lib/schedule'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/**
 * Above the coach's writing bar: messages already scheduled for this student (with cancel), and two drawers — saved
 * replies that fill the box, and "Zamanla" to send what is in the box at a chosen day and time.
 */
export function ThreadTools({ memberId, draft, setDraft }: { memberId: string; draft: string; setDraft: (text: string) => void }) {
  const scheduled = useScheduledMessages(memberId)
  const schedule = useScheduleMessage()
  const cancel = useCancelScheduled()
  const [open, setOpen] = useState<'templates' | 'schedule' | null>(null)
  const [day, setDay] = useState(() => localDay(new Date(), 1))
  const [time, setTime] = useState('09:00')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    if (!draft.trim()) {
      setError('Önce kutuya mesajı yaz.')
      return
    }
    const when = sendAtFrom(day, time)
    if ('error' in when) {
      setError(when.error)
      return
    }
    setError(null)
    schedule.mutate(
      { memberIds: [memberId], body: draft.trim(), sendAt: when.iso },
      {
        onSuccess: () => {
          setDraft('')
          setOpen(null)
        },
      },
    )
  }

  return (
    <View style={styles.box}>
      {(scheduled.data ?? []).map((message) => (
        <View key={message.id} style={styles.pending}>
          <Icon name="clock" size={16} color={colors.primary} />
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
            <Text style={styles.when}>{sendAtLabel(message.sendAt)}</Text>
            <Text style={styles.body} numberOfLines={2}>
              {message.body}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${sendAtLabel(message.sendAt)} mesajını iptal et`} hitSlop={8} onPress={() => cancel.mutate(message.id)}>
            <Text style={styles.cancel}>İptal</Text>
          </Pressable>
        </View>
      ))}
      <View style={styles.tabs}>
        <Tab label="Hazır cevap" icon="copy" active={open === 'templates'} onPress={() => setOpen(open === 'templates' ? null : 'templates')} />
        <Tab label="Zamanla" icon="alarm" active={open === 'schedule'} onPress={() => setOpen(open === 'schedule' ? null : 'schedule')} />
      </View>
      {open === 'templates' ? (
        <TemplatePicker
          onPick={(body) => {
            setDraft(draft.trim() ? `${draft.trim()}\n${body}` : body)
            setOpen(null)
          }}
        />
      ) : null}
      {open === 'schedule' ? (
        <View style={{ gap: space.sm }}>
          <Text style={styles.hint}>Kutudaki mesaj seçtiğin gün ve saatte gönderilir.</Text>
          <DayTimePicker day={day} time={time} onDay={setDay} onTime={setTime} />
          {error ? <ErrorText>{error}</ErrorText> : null}
          {schedule.isError ? <ErrorText>{schedule.error.message}</ErrorText> : null}
          <Button label="Zamanla" variant="secondary" busy={schedule.isPending} onPress={submit} />
        </View>
      ) : null}
      {cancel.isError ? <ErrorText>{cancel.error.message}</ErrorText> : null}
    </View>
  )
}

function Tab({ label, icon, active, onPress }: { label: string; icon: IconName; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: active }} onPress={onPress} style={[styles.tab, active && styles.tabOn]}>
      <Icon name={icon} size={15} color={active ? colors.canvas : colors.textSecondary} />
      <Text style={[styles.tabText, active && { color: colors.canvas }]}>{upper(label)}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  box: { gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  pending: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  when: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  body: { color: colors.textSecondary, fontSize: 15 },
  cancel: { color: colors.error, fontSize: 15, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: space.sm },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 32 },
  tabOn: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
  tabText: { color: colors.textSecondary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  hint: { color: colors.textMuted, fontSize: 13 },
})
