import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText, Loading } from '@/components/ui'
import { useBookSlot, useCancelBooking, useCoachAppointments, useMyAppointments } from '@/lib/appointmentQueries'
import { byDay, callsOn, canCancel, dayLabel, isOver, isWebLink, sendingOn, timeLabel, upcomingBooking, type MyBooking } from '@/lib/appointments'
import { useScheduledMessages } from '@/lib/commsQueries'
import { confirmAction } from '@/lib/confirm'
import { shareBookingToCalendar } from '@/lib/shareCalendar'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/**
 * "Randevu" in the student's Mesajlar (website: MemberAppointmentsPanel): their upcoming call with the coach (and where
 * they meet, once the coach adds it), or the times the coach opened, taken with a tap. One upcoming booking at a time.
 */
export function MemberAppointments() {
  const appointments = useMyAppointments()
  const book = useBookSlot()
  const cancel = useCancelBooking()
  // Read once: "is it still ahead?" does not need to change while the screen is open.
  const [now] = useState(() => Date.now())

  if (appointments.isLoading) return <Loading />
  if (appointments.isError) return <ErrorText>Yüklenemedi: {appointments.error.message}</ErrorText>
  if (!appointments.data) return null

  const upcoming = upcomingBooking(appointments.data.mine, now)
  const mutationError = book.error?.message ?? cancel.error?.message
  const groups = byDay(appointments.data.open)

  return (
    <View style={{ gap: space.lg }}>
      {upcoming ? (
        <Card style={styles.booked}>
          <Text style={styles.eyebrow}>{upper('Randevun')}</Text>
          <Text style={styles.when}>
            {dayLabel(upcoming.startsAt)} · {timeLabel(upcoming.startsAt)}
          </Text>
          <Text style={styles.muted}>{upcoming.durationMinutes} dakika</Text>
          <MeetingPlace booking={upcoming} />
          <AddToCalendarButton booking={upcoming} />
          {canCancel(upcoming, now) ? (
            <Pressable
              accessibilityRole="button"
              disabled={cancel.isPending}
              onPress={() => confirmAction('Randevu iptal edilsin mi?', 'Saat başkalarına açılır.', 'İptal et', () => cancel.mutate(upcoming.id))}
              style={styles.cancel}
            >
              <Text style={styles.cancelText}>{upper('Randevuyu iptal et')}</Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      {mutationError ? <ErrorText>{mutationError}</ErrorText> : null}

      {!upcoming ? (
        <Card style={{ gap: space.md }}>
          <Text style={styles.heading}>{upper('Koçunla görüşme')}</Text>
          {groups.length === 0 ? (
            <Body muted>Şu an boş saat yok. Koçun yeni saat açınca burada görünür; acelen varsa Mesaj bölümünden yaz.</Body>
          ) : (
            <>
              <Body muted>Sana uyan saate dokun; koçun görüşme bağlantısını ekleyince bildirim gelir.</Body>
              {groups.map((group) => (
                <View key={group.day} style={{ gap: space.sm }}>
                  <Text style={styles.day}>{group.day}</Text>
                  <View style={styles.times}>
                    {group.slots.map((slot) => (
                      <Pressable
                        key={slot.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${group.day} ${timeLabel(slot.startsAt)} randevusunu al`}
                        disabled={book.isPending}
                        onPress={() => book.mutate(slot.id)}
                        style={({ pressed }) => [styles.time, pressed && { borderColor: colors.primary, backgroundColor: colors.primarySoft }, book.isPending && { opacity: 0.5 }]}
                      >
                        <Text style={styles.timeText}>{timeLabel(slot.startsAt)}</Text>
                        <Text style={styles.timeMinutes}>{slot.durationMinutes} dk</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </>
          )}
        </Card>
      ) : null}
    </View>
  )
}

/** "Görüşmeye katıl" for a web address, the coach's words for anything else, or that the link is still to come. */
export function MeetingPlace({ booking }: { booking: MyBooking }) {
  if (isWebLink(booking.meetingLink)) {
    const link = booking.meetingLink.trim()
    return <Button label="Görüşmeye katıl" onPress={() => void Linking.openURL(link)} />
  }
  if (booking.meetingLink) return <Body>{booking.meetingLink}</Body>
  return <Body muted>Koçun görüşme bağlantısını ekleyince sana bildirim gelecek.</Body>
}

/** The booking as a calendar file in the share sheet (website: AddToCalendarButton). */
export function AddToCalendarButton({ booking }: { booking: MyBooking }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const add = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await shareBookingToCalendar(booking)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <View style={{ gap: space.xs }}>
      <Button label="Takvime ekle" variant="secondary" busy={busy} onPress={() => void add()} />
      {failed ? <ErrorText>Takvim dosyası oluşturulamadı.</ErrorText> : null}
    </View>
  )
}

/**
 * "Bugün" on the coach's Panel (website: TodayAgendaCard): the day's calls (time, student, whether the place to meet is
 * set) and the scheduled messages still going out today. Only on a day that has any.
 */
export function TodayAgendaCard() {
  const slots = useCoachAppointments()
  const scheduled = useScheduledMessages()
  const [today] = useState(() => new Date())
  const calls = callsOn(slots.data ?? [], today)
  const messages = sendingOn(scheduled.data ?? [], today)
  if (calls.length === 0 && messages.length === 0) return null
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.agendaTop}>
        <Text style={styles.agendaTitle}>{upper('Bugün')}</Text>
        <Pressable accessibilityRole="link" onPress={() => router.push('/randevular')} hitSlop={8}>
          <Text style={styles.agendaLink}>Randevular →</Text>
        </Pressable>
      </View>
      {calls.map((slot) => (
        <View key={slot.id} style={[styles.call, isOver(slot, today.getTime()) && { opacity: 0.6 }]}>
          <Pressable accessibilityRole="link" onPress={() => router.push(`/ogrenci/${slot.memberId}`)} style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
            <Text style={styles.callText} numberOfLines={1}>
              <Text style={{ fontWeight: '800' }}>{timeLabel(slot.startsAt)}</Text>
              <Text style={styles.muted}> · {slot.durationMinutes} dk · </Text>
              {slot.memberName}
            </Text>
          </Pressable>
          {isWebLink(slot.meetingLink) ? (
            <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(slot.meetingLink!.trim())} hitSlop={8}>
              <Text style={styles.agendaLink}>Katıl</Text>
            </Pressable>
          ) : slot.meetingLink ? (
            <Text style={styles.muted} numberOfLines={1}>
              {slot.meetingLink}
            </Text>
          ) : (
            <Pressable accessibilityRole="link" onPress={() => router.push('/randevular')} hitSlop={8}>
              <Text style={styles.addLink}>Bağlantı ekle</Text>
            </Pressable>
          )}
        </View>
      ))}
      {messages.length > 0 ? (
        <Text style={styles.muted}>
          Bugün {messages.length} zamanlanmış mesaj gidecek ·{' '}
          {messages
            .slice(0, 3)
            .map((message) => `${timeLabel(message.sendAt)} ${message.memberName}`)
            .join(', ')}
          {messages.length > 3 ? '…' : ''}
        </Text>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  booked: { gap: space.sm, borderColor: 'rgba(255, 107, 44, 0.4)', backgroundColor: 'rgba(255, 107, 44, 0.05)' },
  eyebrow: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  when: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  muted: { color: colors.textMuted, fontSize: 15 },
  heading: { color: colors.textMuted, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  day: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  time: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outline, backgroundColor: colors.surfaceElevated,
  },
  timeText: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  timeMinutes: { color: colors.textMuted, fontSize: 13 },
  cancel: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  agendaTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  agendaTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  agendaLink: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  addLink: { color: colors.warning, fontSize: 15, fontWeight: '700' },
  call: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 44 },
  callText: { color: colors.textPrimary, fontSize: 15 },
  cancelText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
})
