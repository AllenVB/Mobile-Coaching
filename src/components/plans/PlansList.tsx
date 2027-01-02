import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Chips } from '@/components/form'
import { Body, Button, Card, ErrorText, Field, Loading, Pill } from '@/components/ui'
import { confirmAction, inform } from '@/lib/confirm'
import { PLAN_KIND_LABELS, useActivatePlan, useAssignTemplate, useCreatePlan, useDeletePlan, usePlans, type PlanKind } from '@/lib/planQueries'
import { useStudents } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { CardioPlan } from '@/types/cardio'
import type { NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

type AnyPlan = TrainingPlan | NutritionPlan | CardioPlan

function summaryOf(kind: PlanKind, plan: AnyPlan): string {
  if (kind === 'antrenman') {
    const training = plan as TrainingPlan
    return `${training.days.length} gün · ${training.days.reduce((total, day) => total + day.exercises.length, 0)} hareket`
  }
  if (kind === 'beslenme') {
    const nutrition = plan as NutritionPlan
    return [`${nutrition.meals.length} öğün`, nutrition.targetCalories ? `${nutrition.targetCalories} kcal` : null].filter(Boolean).join(' · ')
  }
  return `${(plan as CardioPlan).sessions.length} seans`
}

/**
 * One kind of plan for a student (with "Aktif" and the switch to make another one active), or the coach's templates of
 * that kind (with "Öğrencilere ver"). New plans start blank or, for a student, from a template.
 */
export function PlansList({ kind, memberId }: { kind: PlanKind; memberId?: string }) {
  const plans = usePlans<AnyPlan>(kind, memberId)
  const templates = usePlans<AnyPlan>(kind)
  const create = useCreatePlan(kind, memberId)
  const activate = useActivatePlan(kind, memberId)
  const remove = useDeletePlan(kind, memberId)
  const [name, setName] = useState('')
  const [assigning, setAssigning] = useState<string | null>(null)

  const open = (planId: string) => router.push({ pathname: '/plan/[kind]/[planId]', params: memberId ? { kind, planId, uye: memberId } : { kind, planId } })
  const list = [...(plans.data ?? [])].sort((a, b) => Number(b.active) - Number(a.active) || b.updatedAt.localeCompare(a.updatedAt))

  return (
    <View style={{ gap: space.md }}>
      {plans.isLoading ? <Loading /> : null}
      {plans.isError ? <ErrorText>{plans.error.message}</ErrorText> : null}
      {list.length === 0 && !plans.isLoading ? <Body muted>{memberId ? `Henüz ${PLAN_KIND_LABELS[kind].toLocaleLowerCase('tr-TR')} planı yok.` : 'Henüz şablon yok.'}</Body> : null}
      {list.map((plan) => (
        <Card key={plan.id} style={{ gap: space.sm }}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{plan.name}</Text>
            {memberId && plan.active ? <Pill label="Aktif" tone="success" /> : null}
          </View>
          <Text style={styles.muted}>{summaryOf(kind, plan)}</Text>
          <View style={styles.actions}>
            <Small label="Düzenle" onPress={() => open(plan.id)} />
            {memberId && !plan.active ? <Small label="Aktif yap" onPress={() => activate.mutate(plan.id)} /> : null}
            {memberId && plan.active ? <Small label="Öğrenciye bildir" onPress={() => router.push({ pathname: '/plan/bildir', params: { planId: plan.id, uye: memberId } })} /> : null}
            <Small
              label="Geçmiş"
              onPress={() => router.push({ pathname: '/plan/gecmis', params: memberId ? { planId: plan.id, kind, uye: memberId } : { planId: plan.id, kind } })}
            />
            {!memberId ? <Small label="Öğrencilere ver" onPress={() => setAssigning(assigning === plan.id ? null : plan.id)} /> : null}
            <Small
              label="Sil"
              danger
              onPress={() => confirmAction('Plan silinsin mi?', `"${plan.name}" silinecek; bu geri alınamaz.`, 'Evet, sil', () => remove.mutate(plan.id))}
            />
          </View>
          {assigning === plan.id ? <AssignToStudents kind={kind} planId={plan.id} onDone={() => setAssigning(null)} /> : null}
        </Card>
      ))}
      {activate.isError ? <ErrorText>{activate.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}

      <Card style={{ gap: space.sm }}>
        <Text style={styles.heading}>{upper(memberId ? `Yeni ${PLAN_KIND_LABELS[kind]} planı` : `Yeni ${PLAN_KIND_LABELS[kind]} şablonu`)}</Text>
        <Field label="Ad" placeholder={kind === 'antrenman' ? 'örn. Hipertrofi 4 gün' : kind === 'beslenme' ? 'örn. Kesim 2200' : 'örn. Haftalık kardiyo'} value={name} onChangeText={setName} maxLength={120} />
        {create.isError ? <ErrorText>{create.error.message}</ErrorText> : null}
        <Button
          label="Boş başla"
          variant="secondary"
          busy={create.isPending}
          disabled={!name.trim()}
          onPress={() => create.mutate({ name: name.trim() }, { onSuccess: () => setName('') })}
        />
        {memberId && (templates.data ?? []).length > 0 ? (
          <View style={{ gap: space.sm }}>
            <Text style={styles.muted}>ya da bir şablondan kopyala (ad boşsa şablonun adı kullanılır):</Text>
            <View style={styles.actions}>
              {(templates.data ?? []).map((template) => (
                <Small
                  key={template.id}
                  label={template.name}
                  onPress={() => create.mutate({ name: name.trim() || template.name, templateId: template.id }, { onSuccess: () => setName('') })}
                />
              ))}
            </View>
          </View>
        ) : null}
      </Card>
    </View>
  )
}

function AssignToStudents({ kind, planId, onDone }: { kind: PlanKind; planId: string; onDone: () => void }) {
  const students = useStudents()
  const assign = useAssignTemplate(kind)
  const [picked, setPicked] = useState<string[]>([])
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((entry) => entry !== id) : [...picked, id])
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.muted}>Her öğrenciye ayrı bir kopya gider; kendi planlarında düzenleyebilirsin.</Text>
      <View style={styles.actions}>
        {(students.data ?? []).map((member) => (
          <Pressable
            key={member.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: picked.includes(member.id) }}
            onPress={() => toggle(member.id)}
            style={[styles.small, picked.includes(member.id) && styles.picked]}
          >
            <Text style={[styles.smallText, picked.includes(member.id) && { color: colors.canvas }]}>{member.fullName}</Text>
          </Pressable>
        ))}
      </View>
      {assign.isError ? <ErrorText>{assign.error.message}</ErrorText> : null}
      <Button
        label={`${picked.length} öğrenciye ver`}
        disabled={picked.length === 0}
        busy={assign.isPending}
        onPress={() =>
          assign.mutate(
            { planId, memberIds: picked },
            {
              onSuccess: (result) => {
                inform('Verildi', `${result?.assigned ?? picked.length} öğrenciye kopyalandı. Aktif yapmak için öğrencinin Planlar sekmesine bak.`)
                onDone()
              },
            },
          )
        }
      />
    </View>
  )
}

function Small({ label, onPress, danger = false }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.small, danger && { borderColor: 'rgba(180, 35, 24, 0.5)' }]}>
      <Text style={[styles.smallText, danger && { color: colors.error }]}>{label}</Text>
    </Pressable>
  )
}

/** The three kinds side by side, for screens that show all of them. */
export function PlanKindPicker({ value, onChange }: { value: PlanKind; onChange: (kind: PlanKind) => void }) {
  return (
    <Chips
      label="Plan türü"
      options={(Object.keys(PLAN_KIND_LABELS) as PlanKind[]).map((kind) => ({ value: kind, label: PLAN_KIND_LABELS[kind] }))}
      value={value}
      onChange={onChange}
    />
  )
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { color: colors.textPrimary, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  muted: { color: colors.textSecondary, fontSize: 15 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  small: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', maxWidth: '100%' },
  smallText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  picked: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
})
