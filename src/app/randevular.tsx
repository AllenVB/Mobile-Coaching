import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { DayChips } from '@/components/comms'
import { Chips } from '@/components/form'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { useCoachAppointments, useOpenSlots, useRemoveSlot, useSetMeetingLink } from '@/lib/appointmentQueries'
import { DURATIONS, byDay, futureTimes, isWebLink, slotTimes, timeLabel, type CoachSlot } from '@/lib/appointments'
import { confirmAction } from '@/lib/confirm'
import { localDay } from '@/lib/schedule'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/**
 * "Randevular" (website: AdminAppointmentsPage): the coach opens times (a day, a window and how long each call is),
 * students take them from Mesajlar → Randevu, and the coach writes where they meet. The student is told when the place
 * is set or the coach removes a taken time; a booking with no place yet also shows in Dikkat.
 */
export default function Appointments() {
  const slots = useCoachAppointments()
  const groups = byDay(slots.data ?? [])
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={slots.isRefetching} onRefresh={() => void slots.refetch()} />}
      >
        <Body muted>Görüşme saatlerini aç; öğrenciler Mesajlar → Randevu'dan seçer. Alınan saate görüşme bağlantısını ekle.</Body>
        <OpenSlotsForm />
        <Text style={styles.section}>{upper('Yaklaşan')}</Text>
        {slots.isLoading ? <Loading /> : null}
        {slots.isError ? <ErrorText>Yüklenemedi: {slots.error.message}</ErrorText> : null}
        {slots.data && slots.data.length === 0 ? <Empty title="Açık saat yok">Yukarıdan bir gün ve saat aralığı seçip aç.</Empty> : null}
        {groups.map((group) => (
          <View key={group.day} style={{ gap: space.sm }}>
            <Text style={styles.day}>{upper(group.day)}</Text>
            {group.slots.map((slot) => (
              <SlotRow key={slot.id} slot={slot} />
            ))}
          </View>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function OpenSlotsForm() {
  const open = useOpenSlots()
  const [day, setDay] = useState(() => localDay(new Date(), 1))
  const [from, setFrom] = useState('10:00')
  const [to, setTo] = useState('12:00')
  const [duration, setDuration] = useState<string>('30')
  // Read once: times already past when the screen opened are left out, since the server refuses them.
  const [now] = useState(() => Date.now())
  const times = futureTimes(slotTimes(day, from, to, Number(duration)), now)

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.heading}>{upper('Saat aç')}</Text>
      <DayChips day={day} onDay={setDay} />
      <View style={styles.row}>
        <View style={styles.cell}>
          <Field label="Başlangıç" value={from} onChangeText={setFrom} placeholder="10:00" keyboardType="numbers-and-punctuation" maxLength={5} />
        </View>
        <View style={styles.cell}>
          <Field label="Bitiş" value={to} onChangeText={setTo} placeholder="12:00" keyboardType="numbers-and-punctuation" maxLength={5} />
        </View>
      </View>
      <Chips label="Görüşme süresi" options={DURATIONS.map((minutes) => ({ value: String(minutes), label: `${minutes} dk` }))} value={duration} onChange={setDuration} />
      <Text style={styles.muted}>
        {times.length === 0 ? 'Bu aralığa hiç görüşme sığmıyor.' : `${times.length} saat açılacak: ${times.map(timeLabel).join(', ')}`}
      </Text>
      <Button
        label={open.isPending ? 'Açılıyor…' : 'Saatleri aç'}
        busy={open.isPending}
        disabled={times.length === 0}
        onPress={() => open.mutate({ startsAt: times, durationMinutes: Number(duration) })}
      />
      {open.isSuccess ? (
        <Text accessibilityRole="alert" style={styles.success}>
          {open.data.length === 0 ? 'Bu saatler zaten açıktı.' : `${open.data.length} saat açıldı.`}
        </Text>
      ) : null}
      {open.isError ? <ErrorText>{open.error.message}</ErrorText> : null}
    </Card>
  )
}

function SlotRow({ slot }: { slot: CoachSlot }) {
  const setLink = useSetMeetingLink()
  const remove = useRemoveSlot()
  const [link, setLinkValue] = useState(slot.meetingLink ?? '')
  const [now] = useState(() => Date.now())
  const past = new Date(slot.startsAt).getTime() < now
  const booked = Boolean(slot.memberId)

  const ask = () =>
    confirmAction(
      booked ? 'Alınmış saat silinsin mi?' : 'Boş saat silinsin mi?',
      booked ? `${slot.memberName} bu saati aldı. Silersen ona iptal bildirimi gider.` : 'Bu saat öğrencilere artık görünmez.',
      'Sil',
      () => remove.mutate(slot.id),
    )

  return (
    <Card style={[{ gap: space.sm }, booked && styles.booked, past && { opacity: 0.6 }]}>
      <View style={styles.slotTop}>
        <Text style={styles.slotText}>
          <Text style={styles.slotTime}>{timeLabel(slot.startsAt)}</Text>
          <Text style={styles.muted}> · {slot.durationMinutes} dk · </Text>
        </Text>
        {booked ? (
          <Pressable accessibilityRole="link" onPress={() => router.push(`/ogrenci/${slot.memberId}`)} style={styles.nameBox}>
            <Text style={styles.name} numberOfLines={1}>
              {slot.memberName}
            </Text>
          </Pressable>
        ) : (
          <Text style={[styles.muted, styles.nameBox]}>Boş</Text>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={`${timeLabel(slot.startsAt)} saatini sil`} disabled={remove.isPending} onPress={ask} style={styles.delete}>
          <Text style={styles.deleteText}>Sil</Text>
        </Pressable>
      </View>
      {booked ? (
        <View style={{ gap: space.sm }}>
          <TextInput
            accessibilityLabel={`${timeLabel(slot.startsAt)} görüşme bağlantısı`}
            value={link}
            onChangeText={setLinkValue}
            maxLength={300}
            autoCapitalize="none"
            placeholder="https://meet.google.com/… ya da WhatsApp'tan arayacağım"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <Button
            label={setLink.isPending ? 'Kaydediliyor…' : slot.meetingLink ? 'Güncelle' : 'Kaydet ve bildir'}
            variant="secondary"
            busy={setLink.isPending}
            disabled={link.trim() === (slot.meetingLink ?? '')}
            onPress={() => setLink.mutate({ id: slot.id, meetingLink: link })}
          />
          {!slot.meetingLink ? <Text style={styles.warning}>Bağlantı eklenmedi; öğrenci bekliyor.</Text> : null}
          {isWebLink(slot.meetingLink) ? (
            <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(slot.meetingLink!.trim())}>
              <Text style={styles.link} numberOfLines={1}>
                {slot.meetingLink}
              </Text>
            </Pressable>
          ) : null}
          {setLink.isError ? <ErrorText>{setLink.error.message}</ErrorText> : null}
        </View>
      ) : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  section: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2, marginTop: space.sm },
  day: { color: colors.textMuted, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  row: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  muted: { color: colors.textMuted, fontSize: 15 },
  success: { color: colors.success, fontSize: 15, fontWeight: '600' },
  warning: { color: colors.warning, fontSize: 15, fontWeight: '600' },
  booked: { borderColor: 'rgba(255, 107, 44, 0.4)', backgroundColor: 'rgba(255, 107, 44, 0.05)' },
  slotTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  slotText: { flexShrink: 0 },
  slotTime: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  nameBox: { flex: 1, flexBasis: 0, minWidth: 0 },
  name: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  delete: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center' },
  deleteText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  input: { minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, color: colors.textPrimary, paddingHorizontal: space.md, fontSize: 15 },
  link: { color: colors.primary, fontSize: 15 },
})
