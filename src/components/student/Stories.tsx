import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Muted, Section } from '@/components/student/parts'
import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import {
  useAddStoryPhoto,
  useCoachStories,
  useCreateStory,
  useDeleteStory,
  useRemoveStoryPhoto,
  useStoryAction,
  useStudentPhotos,
  useUpdateStory,
  useUploadStoryPhoto,
} from '@/lib/coachQueries'
import { confirmAction } from '@/lib/confirm'
import { pickPhoto } from '@/lib/photoFile'
import { longDate } from '@/lib/profileForm'
import { MAX_STORY_PHOTOS, shortName, togglePick } from '@/lib/studentAdmin'
import { colors, radius, space } from '@/lib/theme'
import { monthLabel, photosByMonth } from '@/lib/tracking'
import { todayIso } from '@/lib/workout'
import { PHOTO_POSES, type Member, type ProgressPhoto } from '@/types/member'
import { STORY_STATUS, type Story } from '@/types/story'

const TONE = { success: colors.success, warning: colors.warning, error: colors.error, muted: colors.textMuted }
const poseName = (pose: ProgressPhoto['pose']) => PHOTO_POSES.find((item) => item.value === pose)?.label ?? pose
/** Oldest month first: a story reads as a progression. */
const monthsOldestFirst = (photos: readonly ProgressPhoto[]) => photosByMonth(photos).reverse()

/**
 * "Değişimler": the student's success stories, with their real photos (website: MemberChangesTab). The order is fixed:
 * write it, send it to the student, and only after the student agreed to exactly that content can it be published.
 * Changing the words or photos afterwards sends it back to a draft.
 */
export function StudentStories({ member }: { member: Member }) {
  const stories = useCoachStories()
  const mine = (stories.data ?? []).filter((story) => story.memberId === member.id)
  return (
    <>
      <Muted>Öğrencinin gerçek fotoğraf ve hikâyesi; yalnızca öğrencinin açık onayıyla yayınlanır. Onayı öğrenci kendi hesabından verir ve istediği an geri çekebilir.</Muted>
      <NewStoryForm member={member} />
      {stories.isLoading ? <Loading /> : null}
      {stories.isError ? <ErrorText>{stories.error.message}</ErrorText> : null}
      {stories.isSuccess && mine.length === 0 ? <Muted>Bu öğrenci için henüz hikâye yok.</Muted> : null}
      {mine.map((story) => (
        <StoryCard key={story.id} story={story} />
      ))}
    </>
  )
}

function NewStoryForm({ member }: { member: Member }) {
  const create = useCreateStory()
  const [title, setTitle] = useState('')
  const [quote, setQuote] = useState('')
  const [body, setBody] = useState('')
  const [displayName, setDisplayName] = useState(() => shortName(member.fullName))
  const [picked, setPicked] = useState<Record<string, string>>({})
  const ready = title.trim() !== '' && body.trim() !== '' && displayName.trim() !== '' && Object.keys(picked).length > 0

  return (
    <Section title="Yeni hikâye">
      <PhotoPicker memberId={member.id} picked={picked} onChange={setPicked} />
      <Field label="Başlık *" placeholder="Örn: 16 haftada -12 kg" maxLength={160} value={title} onChangeText={setTitle} />
      <Field label="Sitede görünecek ad *" maxLength={80} value={displayName} onChangeText={setDisplayName} />
      <Muted>Tam ad yerine kısaltma önerilir; öğrenci onay ekranında görür.</Muted>
      <Field label="Öğrencinin kendi cümlesi" maxLength={400} value={quote} onChangeText={setQuote} />
      <Field
        label="Hikâye *"
        multiline
        maxLength={5000}
        value={body}
        onChangeText={setBody}
        style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: space.md }}
      />
      <Muted>Yalnızca gerçek ve öğrencinin onaylayacağı bilgileri yaz.</Muted>
      {create.isError ? <ErrorText>{create.error.message}</ErrorText> : null}
      <Button
        label="Taslak oluştur"
        disabled={!ready}
        busy={create.isPending}
        onPress={() =>
          create.mutate(
            {
              memberId: member.id,
              title: title.trim(),
              quote: quote.trim() || null,
              body: body.trim(),
              displayName: displayName.trim(),
              photos: Object.entries(picked).map(([progressPhotoId, caption]) => ({ progressPhotoId, caption: caption.trim() || 'Fotoğraf' })),
            },
            {
              onSuccess: () => {
                setTitle('')
                setQuote('')
                setBody('')
                setPicked({})
              },
            },
          )
        }
      />
    </Section>
  )
}

/** The student's own progress photos; each one picked is copied (and cleaned) into the story. */
function PhotoPicker({ memberId, picked, onChange }: { memberId: string; picked: Record<string, string>; onChange: (next: Record<string, string>) => void }) {
  const photos = useStudentPhotos(memberId)
  if (photos.isLoading) return <Loading />
  if ((photos.data ?? []).length === 0) return <Muted>Bu öğrencinin yüklenmiş fotoğrafı yok; hikâye için en az bir fotoğraf gerekir.</Muted>
  return (
    <View style={{ gap: space.sm }}>
      <Muted>
        Hikâyeye eklenecek fotoğraflar (en çok {MAX_STORY_PHOTOS}); seçilenler temizlenmiş kopya olarak alınır. Seçili: {Object.keys(picked).length}
      </Muted>
      {monthsOldestFirst(photos.data ?? []).map((group) => (
        <View key={group.month} style={{ gap: space.sm }}>
          <Text style={styles.month}>{monthLabel(group.month)}</Text>
          <View style={styles.gallery}>
            {group.photos.map((photo) => {
              const on = photo.id in picked
              return (
                <View key={photo.id} style={styles.galleryItem}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${monthLabel(group.month)} ${poseName(photo.pose)}`}
                    onPress={() => onChange(togglePick(picked, photo.id, monthLabel(group.month)))}
                    style={[styles.pick, on && styles.pickOn]}
                  >
                    <AuthedImage path={`/api/admin/photos/${photo.id}/content`} style={styles.image} />
                  </Pressable>
                  <Text style={styles.caption} numberOfLines={1}>
                    {poseName(photo.pose)}
                  </Text>
                  {on ? (
                    <Field
                      label="Etiket"
                      maxLength={60}
                      value={picked[photo.id]}
                      onChangeText={(caption) => onChange({ ...picked, [photo.id]: caption })}
                    />
                  ) : null}
                </View>
              )
            })}
          </View>
        </View>
      ))}
    </View>
  )
}

function StoryCard({ story }: { story: Story }) {
  const action = useStoryAction()
  const update = useUpdateStory()
  const remove = useDeleteStory()
  const removePhoto = useRemoveStoryPhoto()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ title: story.title, quote: story.quote ?? '', body: story.body, displayName: story.displayName })
  const status = STORY_STATUS[story.status]
  const locked = story.status === 'DECLINED' || story.status === 'REVOKED'

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.top}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
          <Text style={styles.title}>{story.title}</Text>
          <Text style={styles.small}>
            {story.displayName} olarak görünür · {longDate(story.updatedAt)}
          </Text>
        </View>
        <Text style={[styles.status, { color: TONE[status.tone], borderColor: TONE[status.tone] }]}>{status.label}</Text>
      </View>

      <View style={styles.gallery}>
        {story.photos.map((photo) => (
          <View key={photo.id} style={styles.galleryItem}>
            <AuthedImage path={`/api/admin/success-story-photos/${photo.id}/content`} style={styles.image} />
            <Text style={styles.caption} numberOfLines={1}>
              {photo.caption}
            </Text>
            {!locked ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${photo.caption} fotoğrafını çıkar`}
                onPress={() => confirmAction('Fotoğraf çıkarılsın mı?', 'Hikâyedeki kopya silinir; öğrencinin kendi fotoğrafına dokunulmaz.', 'Çıkar', () => removePhoto.mutate(photo.id))}
              >
                <Text style={styles.link}>Çıkar</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>
      {removePhoto.isError ? <ErrorText>{removePhoto.error.message}</ErrorText> : null}
      {!locked ? <PhotoAdder story={story} /> : null}

      {editing ? (
        <View style={{ gap: space.sm }}>
          <Field label="Başlık" maxLength={160} value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} />
          <Field label="Görünen ad" maxLength={80} value={draft.displayName} onChangeText={(displayName) => setDraft({ ...draft, displayName })} />
          <Field label="Öğrencinin cümlesi" maxLength={400} value={draft.quote} onChangeText={(quote) => setDraft({ ...draft, quote })} />
          <Field
            label="Hikâye"
            multiline
            maxLength={5000}
            value={draft.body}
            onChangeText={(body) => setDraft({ ...draft, body })}
            style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: space.md }}
          />
          {story.status !== 'DRAFT' ? (
            <Text style={[styles.small, { color: colors.warning }]}>Kaydedersen öğrencinin onayı geçersiz olur ve hikâye taslağa döner; yeniden onaya göndermen gerekir.</Text>
          ) : null}
          {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
          <Button
            label="Kaydet"
            busy={update.isPending}
            disabled={!draft.title.trim() || !draft.body.trim() || !draft.displayName.trim()}
            onPress={() =>
              update.mutate(
                { id: story.id, body: { title: draft.title.trim(), quote: draft.quote.trim() || null, body: draft.body.trim(), displayName: draft.displayName.trim() } },
                { onSuccess: () => setEditing(false) },
              )
            }
          />
          <Button label="Vazgeç" variant="ghost" onPress={() => setEditing(false)} />
        </View>
      ) : (
        <>
          {story.quote ? <Text style={[styles.body, { fontStyle: 'italic', color: colors.textPrimary }]}>“{story.quote}”</Text> : null}
          <Body muted>{story.body}</Body>
        </>
      )}

      {story.consentAt ? <Text style={[styles.small, { color: colors.success }]}>Öğrenci {longDate(story.consentAt)} tarihinde onayladı.</Text> : null}
      {story.status === 'DRAFT' ? (
        <Button label="Öğrenciye onaya gönder" busy={action.isPending} onPress={() => action.mutate({ id: story.id, action: 'send-for-consent' })} />
      ) : null}
      {story.status === 'CONSENTED' ? <Button label="Yayınla" busy={action.isPending} onPress={() => action.mutate({ id: story.id, action: 'publish' })} /> : null}
      {story.status === 'PUBLISHED' ? (
        <Button label="Yayından kaldır" variant="secondary" busy={action.isPending} onPress={() => action.mutate({ id: story.id, action: 'unpublish' })} />
      ) : null}
      {action.isError ? <ErrorText>{action.error.message}</ErrorText> : null}
      <View style={styles.actions}>
        {!locked && !editing ? <Button label="Düzenle" variant="ghost" onPress={() => setEditing(true)} /> : null}
        <Button
          label="Sil"
          variant="ghost"
          busy={remove.isPending}
          onPress={() => confirmAction('Hikâye silinsin mi?', 'Hikâye ve fotoğraf kopyaları kalıcı olarak silinir. Öğrencinin kendi fotoğraflarına dokunulmaz.', 'Sil', () => remove.mutate(story.id))}
        />
      </View>
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
    </Card>
  )
}

/** Adds photos to a story: from the coach's phone, or from the student's own progress photos. */
function PhotoAdder({ story }: { story: Story }) {
  const upload = useUploadStoryPhoto()
  const add = useAddStoryPhoto()
  const photos = useStudentPhotos(story.memberId)
  const [open, setOpen] = useState(false)
  const [caption, setCaption] = useState('')
  const [pickError, setPickError] = useState<string | null>(null)
  if (story.photos.length >= MAX_STORY_PHOTOS) return <Muted>Bir hikâyede en çok {MAX_STORY_PHOTOS} fotoğraf olur.</Muted>
  if (!open) return <Button label="Fotoğraf ekle" variant="secondary" onPress={() => setOpen(true)} />

  const fromPhone = async (source: 'camera' | 'library') => {
    setPickError(null)
    try {
      const photo = await pickPhoto(source, 1600)
      if (!photo) return
      const today = todayIso()
      upload.mutate({ id: story.id, uri: photo.uri, takenOn: today, caption: caption.trim() || monthLabel(today.slice(0, 7)) }, { onSuccess: () => setCaption('') })
    } catch (error) {
      setPickError(error instanceof Error ? error.message : 'Fotoğraf seçilemedi.')
    }
  }

  return (
    <View style={styles.adder}>
      <Text style={styles.title}>Telefonumdan</Text>
      <Field label="Etiket (örn. 1. ay)" maxLength={60} value={caption} onChangeText={setCaption} />
      <View style={styles.actions}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
          <Button label="Kamera" variant="secondary" busy={upload.isPending} onPress={() => void fromPhone('camera')} />
        </View>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
          <Button label="Galeri" variant="secondary" busy={upload.isPending} onPress={() => void fromPhone('library')} />
        </View>
      </View>
      {pickError ? <ErrorText>{pickError}</ErrorText> : null}
      {upload.isError ? <ErrorText>{upload.error.message}</ErrorText> : null}
      <Text style={styles.title}>Öğrencinin fotoğraflarından</Text>
      {(photos.data ?? []).length === 0 ? <Muted>Bu öğrencinin yüklenmiş fotoğrafı yok.</Muted> : null}
      {monthsOldestFirst(photos.data ?? []).map((group) => (
        <View key={group.month} style={{ gap: space.xs }}>
          <Text style={styles.month}>{monthLabel(group.month)}</Text>
          <View style={styles.gallery}>
            {group.photos.map((photo) => (
              <Pressable
                key={photo.id}
                accessibilityRole="button"
                accessibilityLabel={`${monthLabel(group.month)} ${poseName(photo.pose)} fotoğrafını ekle`}
                disabled={add.isPending}
                onPress={() => add.mutate({ id: story.id, progressPhotoId: photo.id, caption: monthLabel(group.month) })}
                style={styles.thumb}
              >
                <AuthedImage path={`/api/admin/photos/${photo.id}/content`} style={styles.image} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {add.isError ? <ErrorText>{add.error.message}</ErrorText> : null}
      <Button label="Kapat" variant="ghost" onPress={() => setOpen(false)} />
    </View>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  body: { fontSize: 15, lineHeight: 20 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  month: { color: colors.textSecondary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  status: { fontSize: 13, fontWeight: '800', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 3, maxWidth: 130, textAlign: 'center' },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  galleryItem: { width: '31%', gap: 4 },
  thumb: { width: '22%' },
  image: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.sm },
  pick: { borderWidth: 2, borderColor: 'transparent', borderRadius: radius.sm + 2, overflow: 'hidden' },
  pickOn: { borderColor: colors.primary },
  caption: { color: colors.textMuted, fontSize: 13 },
  link: { color: colors.textMuted, fontSize: 13, textDecorationLine: 'underline' },
  adder: { gap: space.sm, borderWidth: 1, borderColor: colors.outline, borderRadius: radius.md, padding: space.md, backgroundColor: colors.surfaceElevated },
  actions: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
})
