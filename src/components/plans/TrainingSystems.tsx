import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { useDeleteTrainingSystem, useSaveTrainingSystem, useTrainingSystems } from '@/lib/planQueries'
import { systemInput } from '@/lib/trainingSystemDraft'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { MAX_SYSTEM_STEPS, type TrainingSystem } from '@/types/trainingSystem'

/**
 * "Sistemler" (website: TrainingSystemsPage): the library of training systems. Each has a principle and its steps; when
 * writing a plan exercise the coach picks one, and the student sees how to do the exercise beneath it.
 */
export function TrainingSystems() {
  const systems = useTrainingSystems()
  const remove = useDeleteTrainingSystem()
  const [editing, setEditing] = useState<TrainingSystem | 'new' | null>(null)
  return (
    <View style={{ gap: space.md }}>
      <Body muted>Hareketi plana yazarken bir sistem seç; öğrenci hareketin altında nasıl yapılacağını adım adım görür.</Body>
      {editing ? null : <Button label="Yeni sistem" onPress={() => setEditing('new')} />}
      {editing ? <SystemForm key={editing === 'new' ? 'new' : editing.id} system={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /> : null}
      {systems.isLoading ? <Loading /> : null}
      {systems.isError ? <ErrorText>{systems.error.message}</ErrorText> : null}
      {(systems.data ?? []).map((system) => (
        <Card key={system.id} style={{ gap: space.sm }}>
          <View style={styles.row}>
            <Text style={styles.name}>{system.name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${system.name} sistemini düzenle`} hitSlop={8} onPress={() => setEditing(system)}>
              <Text style={styles.edit}>{upper('Düzenle')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${system.name} sistemini sil`}
              hitSlop={8}
              onPress={() =>
                confirmAction('Sistem silinsin mi?', `"${system.name}" silinir; kullanan hareketlerde sistem boş kalır, hareketler silinmez.`, 'Evet, sil', () => remove.mutate(system.id))
              }
            >
              <Icon name="trash" size={18} color={colors.error} />
            </Pressable>
          </View>
          <Text style={styles.principle}>{system.principle}</Text>
          {system.steps.map((step, index) => (
            <Text key={index} style={styles.step}>
              {index + 1}. {step}
            </Text>
          ))}
        </Card>
      ))}
      {systems.data?.length === 0 ? <Body muted>Henüz sistem yok. "Yeni sistem" ile ekle.</Body> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
    </View>
  )
}

function SystemForm({ system, onDone }: { system: TrainingSystem | null; onDone: () => void }) {
  const save = useSaveTrainingSystem()
  const [name, setName] = useState(system?.name ?? '')
  const [principle, setPrinciple] = useState(system?.principle ?? '')
  const [steps, setSteps] = useState<string[]>(system?.steps.length ? system.steps : [''])
  const [error, setError] = useState<string | null>(null)
  const submit = () => {
    const result = systemInput({ name, principle, steps })
    if ('error' in result) return setError(result.error)
    setError(null)
    save.mutate({ id: system?.id, input: result.input }, { onSuccess: onDone, onError: (failure) => setError(failure.message) })
  }
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.heading}>{upper(system ? 'Sistemi düzenle' : 'Yeni sistem')}</Text>
      <Field label="Ad *" placeholder="Örn: 6'lı Set (Giant)" maxLength={80} value={name} onChangeText={setName} />
      <Field label="İlke *" placeholder="Sistem ne işe yarar, nasıl çalışır?" multiline maxLength={1000} value={principle} onChangeText={setPrinciple} style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: space.md }} />
      <Text style={styles.heading}>{upper('Adımlar *')}</Text>
      {steps.map((step, index) => (
        <View key={index} style={styles.row}>
          <Text style={styles.number}>{index + 1}</Text>
          <TextInput
            accessibilityLabel={`${index + 1}. adım`}
            value={step}
            maxLength={200}
            placeholder="Örn: Negatif: 6 tekrar, yavaş indir"
            placeholderTextColor={colors.textMuted}
            onChangeText={(value) => setSteps((current) => current.map((entry, at) => (at === index ? value : entry)))}
            style={styles.input}
          />
          <Pressable accessibilityRole="button" accessibilityLabel={`${index + 1}. adımı sil`} hitSlop={8} onPress={() => setSteps((current) => (current.length > 1 ? current.filter((_entry, at) => at !== index) : ['']))}>
            <Icon name="trash" size={18} color={colors.error} />
          </Pressable>
        </View>
      ))}
      {steps.length < MAX_SYSTEM_STEPS ? <Button label="Adım ekle" variant="ghost" onPress={() => setSteps((current) => [...current, ''])} /> : <Text style={styles.principle}>En fazla {MAX_SYSTEM_STEPS} adım</Text>}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Kaydet" busy={save.isPending} onPress={submit} />
      <Button label="Vazgeç" variant="ghost" onPress={onDone} />
    </Card>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  name: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  edit: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  principle: { color: colors.textSecondary, fontSize: 15, lineHeight: 19 },
  step: { color: colors.textPrimary, fontSize: 15, lineHeight: 19 },
  number: { width: 20, textAlign: 'center', color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  input: { flex: 1, flexBasis: 0, minWidth: 0, borderWidth: 1, borderColor: colors.outline, borderRadius: radius.md, backgroundColor: colors.surfaceElevated, color: colors.textPrimary, paddingHorizontal: space.md, paddingVertical: space.sm, fontSize: 15 },
})
