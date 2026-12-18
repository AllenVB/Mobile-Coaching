import { Image } from 'expo-image'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { AuthedImage } from '@/components/AuthedImage'
import { HealthConsent } from '@/components/HealthConsent'
import { Chips, Stepper } from '@/components/form'
import { Body, Button, Card, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { confirmAction } from '@/lib/confirm'
import { pickPhoto, type PickedPhoto } from '@/lib/photoFile'
import { mealDays } from '@/lib/tracking'
import { useDeleteMealPhoto, useMealPhotos, useUploadMealPhoto } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { dateLabel, todayIso } from '@/lib/workout'
import { groupByDay, MEAL_PHOTO_DAYS_BACK, MEAL_PHOTO_RETENTION_DAYS, MEAL_SLOTS, slotForHour, slotLabel, type MealSlot } from '@/types/mealPhoto'

/** A photo per meal, so the coach sees what was eaten; up to 30 days back, kept for 90 days, at most 8 a day. */
export default function MealPhotosScreen() {
  const session = useMemberSession()
  if (!session) return null
  // Meal photos are health data: the explicit consent comes first, as everywhere else it is needed.
  if (!session.member.healthDataConsentAt) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Body muted>Öğün fotoğrafları sağlık verisi sayıldığı için önce açık rızan gerekiyor.</Body>
        <HealthConsent />
      </ScrollView>
    )
  }
  return <MealPhotos />
}

function MealPhotos() {
  const photos = useMealPhotos()
  const upload = useUploadMealPhoto()
  const remove = useDeleteMealPhoto()
  const today = todayIso()
  const days = mealDays(MEAL_PHOTO_DAYS_BACK, today)
  const [dayIndex, setDayIndex] = useState(0)
  const [slot, setSlot] = useState<MealSlot>(() => slotForHour(new Date().getHours()))
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<PickedPhoto | null>(null)
  const [error, setError] = useState<string | null>(null)
  const day = days[dayIndex]

  const choose = async (source: 'camera' | 'library') => {
    setError(null)
    try {
      // The website sends meal photos at 1600 px.
      const picked = await pickPhoto(source, 1600, 0.85)
      if (picked) setPhoto(picked)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Fotoğraf alınamadı.')
    }
  }

  const send = () => {
    if (!photo) return
    upload.mutate(
      { uri: photo.uri, eatenOn: day, slot, note },
      {
        onSuccess: () => {
          setPhoto(null)
          setNote('')
        },
      },
    )
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space.lg }}>
          <Stepper
            caption={upper('Gün')}
            label={dateLabel(day, today)}
            onPrevious={() => setDayIndex(dayIndex + 1)}
            onNext={() => setDayIndex(dayIndex - 1)}
            previousDisabled={dayIndex >= days.length - 1}
            nextDisabled={dayIndex === 0}
          />
          <Chips label="Öğün" options={MEAL_SLOTS} value={slot} onChange={setSlot} />
          {photo ? (
            <View style={{ gap: space.sm }}>
              <Image source={{ uri: photo.uri }} style={styles.preview} contentFit="cover" />
              <Button label="Başka fotoğraf seç" variant="ghost" onPress={() => setPhoto(null)} />
            </View>
          ) : (
            <View style={styles.pickRow}>
              <View style={styles.half}>
                <Button label="Kamera" variant="secondary" onPress={() => void choose('camera')} />
              </View>
              <View style={styles.half}>
                <Button label="Galeri" variant="secondary" onPress={() => void choose('library')} />
              </View>
            </View>
          )}
          <Field label="Not (isteğe bağlı)" placeholder="150 g tavuk, 1 kase pilav" maxLength={300} value={note} onChangeText={setNote} />
          {error ? <ErrorText>{error}</ErrorText> : null}
          {upload.isError ? <ErrorText>{upload.error.message}</ErrorText> : null}
          <Button label={upload.isPending ? 'Gönderiliyor…' : 'Gönder'} disabled={!photo} busy={upload.isPending} onPress={send} />
          <Body muted>Fotoğraflar {MEAL_PHOTO_RETENTION_DAYS} gün sonra kendiliğinden silinir.</Body>
        </Card>

        {photos.isLoading ? <Loading /> : null}
        {photos.isError ? <ErrorText>{photos.error.message}</ErrorText> : null}
        {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
        {photos.data?.length === 0 ? (
          <Empty title="Henüz öğün fotoğrafı yok">Bir sonraki öğününde fotoğrafını çek; koçun neler yediğini görsün.</Empty>
        ) : null}
        {groupByDay(photos.data ?? []).map((group) => (
          <View key={group.day} style={{ gap: space.sm }}>
            <Text style={styles.section}>{upper(dateLabel(group.day, today))}</Text>
            <View style={styles.gallery}>
              {group.photos.map((meal) => (
                <View key={meal.id} style={styles.galleryItem}>
                  <AuthedImage path={`/api/member/meal-photos/${meal.id}/content?thumb=true`} style={styles.galleryImage} />
                  <View style={styles.captionRow}>
                    <Text style={styles.caption} numberOfLines={1}>
                      {slotLabel(meal.slot)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${slotLabel(meal.slot)} fotoğrafını sil`}
                      hitSlop={8}
                      onPress={() =>
                        confirmAction(
                          'Fotoğrafı sil',
                          `${dateLabel(meal.eatenOn, today)} · ${slotLabel(meal.slot)} fotoğrafını silmek istediğine emin misin?`,
                          'Evet, sil',
                          () => remove.mutate(meal.id),
                        )
                      }
                    >
                      <Text style={styles.delete}>Sil</Text>
                    </Pressable>
                  </View>
                  {meal.note ? (
                    <Text style={styles.note} numberOfLines={2}>
                      {meal.note}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md },
  pickRow: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  galleryItem: { width: '48%', gap: 4 },
  galleryImage: { width: '100%', aspectRatio: 1, borderRadius: radius.md },
  captionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  caption: { color: colors.textPrimary, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  delete: { color: colors.error, fontSize: 12, fontWeight: '700' },
  note: { color: colors.textSecondary, fontSize: 12 },
})
