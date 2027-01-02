import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { AuthedImage } from '@/components/AuthedImage'
import { Body, Card, Empty, ErrorText, Loading } from '@/components/ui'
import { tapSuccess } from '@/lib/haptics'
import { pickPhoto, type PickedPhoto } from '@/lib/photoFile'
import { missingPoses, monthLabel, photosByMonth } from '@/lib/tracking'
import { useProgressPhotos, useUploadProgressPhoto } from '@/lib/trackingQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import { PHOTO_POSES, type PhotoPose } from '@/types/member'

import { PhotoCompare } from './PhotoCompare'

/**
 * The monthly set of five poses, saved one by one: a picked photo is shown first and goes with its own Kaydet, so a set
 * can be finished over several days. Saved photos cannot be changed or deleted (only the coach can), and a pose already
 * sent this month is not asked again. Above it, the first and the newest photo of a pose side by side.
 */
export function PhotosView() {
  const photos = useProgressPhotos()

  if (photos.isLoading) return <Loading />
  const missing = missingPoses(PHOTO_POSES, photos.data ?? [])
  const sent = PHOTO_POSES.length - missing.length

  return (
    <>
      <PhotoCompare photos={photos.data ?? []} pathOf={(id) => `/api/member/photos/${id}/content`} />
      <Card style={{ gap: space.md }}>
        <Text style={styles.heading}>{upper(`Bu ayın fotoğrafları (${sent} / ${PHOTO_POSES.length})`)}</Text>
        <Body muted>
          Ayda bir, aynı ışıkta ve mesafede. Her fotoğraf tek tek kaydedilir; hepsini aynı gün çekmen gerekmez. Kaydedilen
          fotoğraf değiştirilemez. Fotoğraflarını yalnızca sen ve koçun görebilir.
        </Body>
        {missing.length === 0 ? <Text style={styles.success}>Bu ayın 5 fotoğrafı tamam ✓ Sonraki set gelecek ay.</Text> : null}
        {/* A failed read leaves it unknown which poses are in, so nothing is offered until the list is there. */}
        {photos.data && missing.length > 0
          ? PHOTO_POSES.map(({ value, label }) => <PoseRow key={value} pose={value} label={label} done={!missing.some((pose) => pose.value === value)} />)
          : null}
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
    </>
  )
}

/** One pose: pick it, look at it, save it. */
function PoseRow({ pose, label, done }: { pose: PhotoPose; label: string; done: boolean }) {
  const upload = useUploadProgressPhoto()
  const [picked, setPicked] = useState<PickedPhoto | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = choosing || upload.isPending

  const choose = async (source: 'camera' | 'library') => {
    setError(null)
    setChoosing(true)
    try {
      // Same size and quality as the website sends (2400 px, 0.92).
      const photo = await pickPhoto(source, 2400, 0.92)
      if (photo) setPicked(photo)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Fotoğraf alınamadı.')
    } finally {
      setChoosing(false)
    }
  }

  return (
    <View style={[styles.pose, done && styles.poseDone]}>
      <View style={styles.thumbBox}>
        {picked && !done ? <Image source={{ uri: picked.uri }} style={styles.thumb} contentFit="cover" /> : <Text style={styles.thumbText}>{done ? '✓' : '—'}</Text>}
      </View>
      <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.sm }}>
        <Text style={styles.poseLabel}>{label}</Text>
        {done ? (
          <Text style={styles.doneText}>Bu ay yüklendi ✓</Text>
        ) : picked ? (
          <View style={styles.actions}>
            <SmallButton
              filled
              label={upload.isPending ? 'Yükleniyor…' : 'Kaydet'}
              disabled={busy}
              onPress={() => upload.mutate({ uri: picked.uri, takenOn: todayIso(), pose }, { onSuccess: tapSuccess })}
            />
            <SmallButton label="Başka seç" disabled={busy} onPress={() => setPicked(null)} />
          </View>
        ) : (
          <View style={styles.actions}>
            <SmallButton label="Kamera" disabled={busy} onPress={() => void choose('camera')} />
            <SmallButton label="Galeri" disabled={busy} onPress={() => void choose('library')} />
          </View>
        )}
        {error || upload.isError ? <Text accessibilityRole="alert" style={styles.errorText}>{error ?? upload.error?.message}</Text> : null}
      </View>
    </View>
  )
}

function SmallButton({ label, onPress, disabled, filled = false }: { label: string; onPress: () => void; disabled?: boolean; filled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[styles.small, filled && styles.smallFilled, disabled && { opacity: 0.5 }]}>
      <Text style={[styles.smallText, filled && { color: colors.onAction }]}>{upper(label)}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  success: { color: colors.success, fontSize: 15 },
  pose: { flexDirection: 'row', gap: space.md, alignItems: 'center', borderWidth: 1, borderColor: colors.outline, borderRadius: radius.md, padding: space.md, backgroundColor: colors.surfaceElevated },
  poseDone: { borderColor: 'rgba(19, 111, 56, 0.4)' },
  thumbBox: { width: 64, height: 80, borderRadius: radius.sm, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumb: { width: 64, height: 80 },
  thumbText: { color: colors.textMuted, fontSize: 20 },
  poseLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  doneText: { color: colors.success, fontSize: 15 },
  actions: { flexDirection: 'row', gap: space.sm },
  small: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center' },
  smallFilled: { backgroundColor: colors.action, borderColor: colors.action },
  errorText: { color: colors.error, fontSize: 15 },
  smallText: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  section: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2, marginTop: space.sm },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  galleryItem: { width: '31%', gap: 4 },
  galleryImage: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.sm },
  caption: { color: colors.textMuted, fontSize: 13 },
})
