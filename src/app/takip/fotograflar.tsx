import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Body, Button, Card, Empty, ErrorText, Loading } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { pickPhoto, type PickedPhoto } from '@/lib/photoFile'
import { missingPoses, monthLabel, photosByMonth } from '@/lib/tracking'
import { useProgressPhotos, useUploadProgressPhoto } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import { PHOTO_POSES, type PhotoPose } from '@/types/member'

/**
 * The monthly set of five poses, as on the website: the member picks all five, presses Kaydet and confirms once. Saved
 * photos cannot be changed or deleted (only the coach can), and a pose already sent this month is not asked again.
 */
export default function ProgressPhotos() {
  const photos = useProgressPhotos()
  const upload = useUploadProgressPhoto()
  const [picked, setPicked] = useState<Partial<Record<PhotoPose, PickedPhoto>>>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busyPose, setBusyPose] = useState<PhotoPose | null>(null)

  if (photos.isLoading) return <Loading />
  const missing = missingPoses(PHOTO_POSES, photos.data ?? [])
  const complete = missing.length > 0 && missing.every(({ value }) => picked[value])

  const choose = async (pose: PhotoPose, source: 'camera' | 'library') => {
    setError(null)
    setBusyPose(pose)
    try {
      // Same size and quality as the website sends (2400 px, 0.92).
      const photo = await pickPhoto(source, 2400, 0.92)
      if (photo) setPicked((old) => ({ ...old, [pose]: photo }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Fotoğraf alınamadı.')
    } finally {
      setBusyPose(null)
    }
  }

  const save = async () => {
    setError(null)
    const takenOn = todayIso()
    const stored: PhotoPose[] = []
    try {
      for (const { value } of missing) {
        await upload.mutateAsync({ uri: picked[value]!.uri, takenOn, pose: value })
        stored.push(value)
      }
      setPicked({})
      setSaved(true)
    } catch (cause) {
      // Whatever went through is kept on the server; drop it here so a retry sends only the rest.
      setPicked((old) => {
        const next = { ...old }
        stored.forEach((pose) => delete next[pose])
        return next
      })
      setError(cause instanceof Error ? cause.message : 'Fotoğraflar yüklenemedi.')
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={{ gap: space.md }}>
        <Text style={styles.heading}>{upper('Aylık fotoğraflar')}</Text>
        <Body muted>
          Her ay 5 fotoğraf istiyoruz: aynı ışıkta ve mesafede, aynı sırayla. Beşini de seç, sonra Kaydet'e bas; kaydedilen
          fotoğraflar değiştirilemez ve silinemez. Fotoğraflarını yalnızca sen ve koçun görebilir.
        </Body>
        {missing.length === 0 ? (
          <Text style={styles.success}>Bu ayın 5 fotoğrafı yüklendi ✓ Sonraki set gelecek ay yüklenebilir.</Text>
        ) : (
          <>
            {PHOTO_POSES.map(({ value, label }) => {
              const done = !missing.some((pose) => pose.value === value)
              const photo = picked[value]
              return (
                <View key={value} style={[styles.pose, done && styles.poseDone]}>
                  <View style={styles.thumbBox}>
                    {photo ? <PreviewImage uri={photo.uri} /> : <Text style={styles.thumbText}>{done ? '✓' : '—'}</Text>}
                  </View>
                  <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.sm }}>
                    <Text style={styles.poseLabel}>{label}</Text>
                    {done ? (
                      <Text style={styles.doneText}>Bu ay yüklendi ✓</Text>
                    ) : (
                      <View style={styles.actions}>
                        <SmallButton label="Kamera" disabled={busyPose !== null || upload.isPending} onPress={() => void choose(value, 'camera')} />
                        <SmallButton label="Galeri" disabled={busyPose !== null || upload.isPending} onPress={() => void choose(value, 'library')} />
                      </View>
                    )}
                  </View>
                </View>
              )
            })}
            <Text style={styles.muted}>
              {PHOTO_POSES.length - missing.length + missing.filter(({ value }) => picked[value]).length} / {PHOTO_POSES.length} fotoğraf seçildi
            </Text>
            {error ? <ErrorText>{error}</ErrorText> : null}
            {saved ? <Text style={styles.success}>Fotoğrafların kaydedildi.</Text> : null}
            <Button
              label="Kaydet"
              disabled={!complete}
              busy={upload.isPending}
              onPress={() =>
                confirmAction(
                  'Fotoğraflar kaydedilsin mi?',
                  'Fotoğraflar ayda 1 kez yüklenebilir. Kaydettiğin fotoğraflar daha sonra değiştirilemez ve silinemez. Onaylıyor musun?',
                  'Evet, kaydet',
                  () => void save(),
                )
              }
            />
          </>
        )}
      </Card>

      <Text style={styles.section}>{upper('Geçmiş aylar')}</Text>
      {photos.isError ? <ErrorText>{photos.error.message}</ErrorText> : null}
      {photos.data?.length === 0 ? <Empty title="Henüz fotoğraf yok" /> : null}
      {photosByMonth(photos.data ?? []).map((group) => (
        <Card key={group.month} style={{ gap: space.md }}>
          <Text style={styles.poseLabel}>{monthLabel(group.month)}</Text>
          <View style={styles.gallery}>
            {group.photos.map((photo) => (
              <View key={photo.id} style={styles.galleryItem}>
                <AuthedImage path={`/api/member/photos/${photo.id}/content`} style={styles.galleryImage} />
                <Text style={styles.caption} numberOfLines={1}>
                  {PHOTO_POSES.find((pose) => pose.value === photo.pose)?.label ?? photo.pose}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ))}
    </ScrollView>
  )
}

/** The picked photo, still on the phone; no token needed. */
function PreviewImage({ uri }: { uri: string }) {
  return <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
}

function SmallButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[styles.small, disabled && { opacity: 0.5 }]}>
      <Text style={styles.smallText}>{upper(label)}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  success: { color: colors.success, fontSize: 14 },
  pose: { flexDirection: 'row', gap: space.md, alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md, backgroundColor: colors.surfaceElevated },
  poseDone: { borderColor: 'rgba(61, 220, 132, 0.4)' },
  thumbBox: { width: 64, height: 80, borderRadius: radius.sm, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumb: { width: 64, height: 80 },
  thumbText: { color: colors.textMuted, fontSize: 18 },
  poseLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  doneText: { color: colors.success, fontSize: 13 },
  actions: { flexDirection: 'row', gap: space.sm },
  small: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center' },
  smallText: { color: colors.textPrimary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  muted: { color: colors.textMuted, fontSize: 13 },
  section: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.5, marginTop: space.sm },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  galleryItem: { width: '31%', gap: 4 },
  galleryImage: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.sm },
  caption: { color: colors.textMuted, fontSize: 11 },
})
