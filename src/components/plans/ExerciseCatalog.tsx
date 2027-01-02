import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Chips } from '@/components/form'
import { Icon } from '@/components/icons'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import { filterCatalogue } from '@/lib/catalogue'
import { confirmAction } from '@/lib/confirm'
import { exerciseImagePath } from '@/lib/exerciseMedia'
import { sharesText } from '@/lib/muscleMap'
import { canSaveShares, SHARE_STEP, SHARE_TOTAL, shareOf, sharesTotal, sourceNote, stepShare } from '@/lib/muscleShares'
import { pickPhoto } from '@/lib/photoFile'
import {
  useCatalogue,
  useCreateExercise,
  useDeleteExercise,
  useMuscleSuggestion,
  useRemoveExerciseImage,
  useSetExerciseImage,
  useUpdateExercise,
} from '@/lib/planQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { MUSCLE_GROUPS, MUSCLES, muscleGroupLabel, type Exercise, type MuscleGroup, type MuscleShare, type UpsertExerciseInput } from '@/types/training'

/**
 * "Hareketler" (website: ExerciseCatalogPage): the catalogue every plan draws from, written once and reused across
 * students. The video, image and muscle split belong to the exercise, so every plan that uses it shows them. An exercise
 * a plan still uses cannot be deleted (the server says so).
 */
export function ExerciseCatalog() {
  const catalogue = useCatalogue()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const shown = filterCatalogue(catalogue.data ?? [], query)

  return (
    <View style={{ gap: space.md }}>
      <Body muted>Planlarda kullanacağın hareket kataloğu. Bir planda kullanılan hareket silinemez.</Body>
      <NewExercise />
      {catalogue.isLoading ? <Loading /> : null}
      {catalogue.isError ? <ErrorText>Hareketler yüklenemedi: {catalogue.error.message}</ErrorText> : null}
      {catalogue.data ? (
        <>
          <Text style={styles.heading}>{upper(`Katalog (${catalogue.data.length})`)}</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Hareket ara"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Hareket ara"
            autoCapitalize="none"
            style={styles.search}
          />
          {shown.length === 0 ? <Body muted>{query ? 'Aramaya uyan hareket yok.' : 'Katalog boş.'}</Body> : null}
          {shown.map((exercise) => (
            <ExerciseRow key={exercise.id} exercise={exercise} open={open === exercise.id} onToggle={() => setOpen(open === exercise.id ? null : exercise.id)} />
          ))}
        </>
      ) : null}
    </View>
  )
}

function NewExercise() {
  const create = useCreateExercise()
  const [name, setName] = useState('')
  const [group, setGroup] = useState<MuscleGroup>('GOGUS')
  const [videoUrl, setVideoUrl] = useState('')
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.heading}>{upper('Hareket ekle')}</Text>
      <Field label="Ad *" placeholder="Örn: Incline Dumbbell Press" maxLength={120} value={name} onChangeText={setName} />
      <Chips label="Kas grubu" options={MUSCLE_GROUPS} value={group} onChange={setGroup} bleed={space.lg + space.lg} />
      <Field label="Video bağlantısı" placeholder="https://youtu.be/…" autoCapitalize="none" keyboardType="url" value={videoUrl} onChangeText={setVideoUrl} />
      <Text style={styles.small}>Kas payları önce hareketin adından okunur; sonra listeden "Kaslar"ı düzenleyebilirsin.</Text>
      {create.isError ? <ErrorText>{create.error.message}</ErrorText> : null}
      <Button
        label="Hareketi ekle"
        disabled={name.trim() === ''}
        busy={create.isPending}
        onPress={() =>
          create.mutate(
            { name: name.trim(), muscleGroup: group, videoUrl: videoUrl.trim() || null },
            {
              onSuccess: () => {
                setName('')
                setVideoUrl('')
              },
            },
          )
        }
      />
    </Card>
  )
}

/** The fields the server replaces on every update; each editor changes one of them and sends the rest as they are. */
const inputOf = (exercise: Exercise, change: Partial<UpsertExerciseInput>): UpsertExerciseInput => ({
  name: exercise.name,
  muscleGroup: exercise.muscleGroup,
  note: exercise.note,
  videoUrl: exercise.videoUrl,
  ...change,
})

function ExerciseRow({ exercise, open, onToggle }: { exercise: Exercise; open: boolean; onToggle: () => void }) {
  const remove = useDeleteExercise()
  const effective = exercise.effectiveMuscleShares ?? exercise.muscleShares ?? []
  const note = sourceNote(exercise.muscleSource)
  const facts = [muscleGroupLabel(exercise.muscleGroup), exercise.videoUrl ? 'video var' : null, exercise.hasImage ? 'görsel var' : null].filter(Boolean).join(' · ')

  return (
    <Card style={{ gap: space.sm }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.rowHead}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
          <Text style={styles.name}>{exercise.name}</Text>
          <Text style={styles.small}>{facts}</Text>
          <Text style={styles.small}>
            Kaslar{note ? ` (${note})` : ''}: {sharesText(effective) || 'yok'}
          </Text>
        </View>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={colors.textMuted} />
      </Pressable>
      {open ? (
        <View style={{ gap: space.md }}>
          <VideoEditor exercise={exercise} />
          <ImageEditor exercise={exercise} />
          <MuscleEditor exercise={exercise} />
          {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
          <Button
            label="Hareketi sil"
            variant="dangerOutline"
            busy={remove.isPending}
            onPress={() => confirmAction('Hareket silinsin mi?', `"${exercise.name}" katalogdan silinecek.`, 'Evet, sil', () => remove.mutate(exercise.id))}
          />
        </View>
      ) : null}
    </Card>
  )
}

function VideoEditor({ exercise }: { exercise: Exercise }) {
  const update = useUpdateExercise()
  const [value, setValue] = useState(exercise.videoUrl ?? '')
  const changed = value.trim() !== (exercise.videoUrl ?? '')
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{upper('Video')}</Text>
      <Field label="YouTube bağlantısı" placeholder="https://youtu.be/…" autoCapitalize="none" keyboardType="url" value={value} onChangeText={setValue} />
      <Text style={styles.small}>youtube.com ve youtu.be bağlantıları kabul edilir; başlangıç zamanı (?t=90) korunur. Boş bırakıp kaydedersen video kaldırılır.</Text>
      {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
      {changed ? (
        <Button
          label="Videoyu kaydet"
          variant="secondary"
          busy={update.isPending}
          onPress={() => update.mutate({ exerciseId: exercise.id, input: inputOf(exercise, { videoUrl: value.trim() || null }) })}
        />
      ) : null}
    </View>
  )
}

function ImageEditor({ exercise }: { exercise: Exercise }) {
  const setImage = useSetExerciseImage()
  const removeImage = useRemoveExerciseImage()
  const [pickError, setPickError] = useState<string | null>(null)

  const pick = async (source: 'camera' | 'library') => {
    setPickError(null)
    try {
      const photo = await pickPhoto(source, 1600)
      if (photo) setImage.mutate({ exerciseId: exercise.id, uri: photo.uri })
    } catch (error) {
      setPickError(error instanceof Error ? error.message : 'Görsel seçilemedi.')
    }
  }
  const error = pickError ?? (setImage.isError ? setImage.error.message : null) ?? (removeImage.isError ? removeImage.error.message : null)

  return (
    <View style={styles.block}>
      <Text style={styles.label}>{upper('Görsel')}</Text>
      {exercise.hasImage ? (
        <AuthedImage path={exerciseImagePath(exercise, 'admin')} style={styles.image} contentFit="contain" />
      ) : (
        <Text style={styles.small}>Bu hareketin görseli yok. Öğrenci hareketin başında görür.</Text>
      )}
      <View style={styles.actions}>
        <View style={styles.half}>
          <Button label="Kamera" variant="secondary" busy={setImage.isPending} onPress={() => void pick('camera')} />
        </View>
        <View style={styles.half}>
          <Button label="Galeri" variant="secondary" busy={setImage.isPending} onPress={() => void pick('library')} />
        </View>
      </View>
      {exercise.hasImage ? (
        <Button
          label="Görseli kaldır"
          variant="ghost"
          busy={removeImage.isPending}
          onPress={() => confirmAction('Görsel kaldırılsın mı?', 'Bu hareketi kullanan bütün planlardan kalkar.', 'Kaldır', () => removeImage.mutate(exercise.id))}
        />
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  )
}

/**
 * How the exercise's work splits between muscles, in percent, for the muscle map: the muscle with the largest share
 * counts a full set, the others in proportion. Until the coach sets it, the server reads it from the name (or group).
 */
function MuscleEditor({ exercise }: { exercise: Exercise }) {
  const update = useUpdateExercise()
  const suggestion = useMuscleSuggestion()
  const named = exercise.muscleShares ?? []
  const effective = exercise.effectiveMuscleShares ?? named
  const [draft, setDraft] = useState<MuscleShare[]>(effective)
  const total = sharesTotal(draft)
  const save = (muscleShares: MuscleShare[]) => update.mutate({ exerciseId: exercise.id, input: inputOf(exercise, { muscleShares }) })

  return (
    <View style={styles.block}>
      <Text style={styles.label}>{upper('Kas payları')}</Text>
      <Text style={styles.small}>
        Her kasın hareketteki payı, toplam %{SHARE_TOTAL}. En yüksek paylı kas setin tamamını, diğerleri payı oranında sayar (göğüs %60, triceps %20 → triceps üçte bir set).
      </Text>
      <View style={styles.grid}>
        {MUSCLES.map(({ value, label }) => {
          const share = shareOf(draft, value)
          return (
            <View key={value} style={[styles.share, share > 0 && styles.shareOn]}>
              <Text style={[styles.shareName, share > 0 && { color: colors.textPrimary }]} numberOfLines={1}>
                {label}
              </Text>
              <Step label={`${label} payını azalt`} sign="−" disabled={share === 0} onPress={() => setDraft(stepShare(draft, value, -SHARE_STEP))} />
              <Text style={styles.shareValue}>%{share}</Text>
              <Step label={`${label} payını artır`} sign="+" disabled={share >= SHARE_TOTAL} onPress={() => setDraft(stepShare(draft, value, SHARE_STEP))} />
            </View>
          )
        })}
      </View>
      <Text style={[styles.small, { fontWeight: '700', color: total === SHARE_TOTAL ? colors.success : colors.error }]}>
        Toplam %{total}
        {total === SHARE_TOTAL ? '' : ` · %${SHARE_TOTAL} olmalı`}
      </Text>
      {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
      {suggestion.isError ? <ErrorText>{suggestion.error.message}</ErrorText> : null}
      <Button label="Payları kaydet" disabled={!canSaveShares(draft) || draft.length === 0} busy={update.isPending} onPress={() => save(draft)} />
      <View style={styles.actions}>
        <Button
          label="Ada göre öner"
          variant="ghost"
          busy={suggestion.isPending}
          onPress={() => suggestion.mutate({ name: exercise.name, muscleGroup: exercise.muscleGroup }, { onSuccess: (result) => setDraft(result.muscleShares) })}
        />
        {named.length > 0 ? <Button label="Ada göre bırak" variant="ghost" busy={update.isPending} onPress={() => save([])} /> : null}
      </View>
    </View>
  )
}

function Step({ label, sign, disabled, onPress }: { label: string; sign: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6} style={[styles.step, disabled && { opacity: 0.3 }]}>
      <Text style={styles.stepText}>{sign}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  name: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  search: {
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: space.md,
    minHeight: 46,
    fontSize: 17,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  block: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md },
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  grid: { gap: space.xs },
  share: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderColor: colors.outline, backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
  },
  shareOn: { borderColor: colors.primary },
  shareName: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  shareValue: { width: 42, textAlign: 'center', color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  step: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
})
