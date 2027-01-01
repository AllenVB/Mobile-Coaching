import { Stack, router, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { AuthedImage } from '@/components/AuthedImage'
import { Icon } from '@/components/icons'
import { ReactionBox } from '@/components/comms'
import { Chips } from '@/components/form'
import { ProgressReportButton } from '@/components/ProgressReportButton'
import { PlanKindPicker, PlansList } from '@/components/plans/PlansList'
import { WeightTracker } from '@/components/student/WeightTracker'
import { MuscleInsights } from '@/components/muscle/MuscleInsights'
import { DeleteStudentCard, MembershipsCard, PendingVerificationCard, QuestionnaireCard, SetPasswordCard } from '@/components/student/account'
import { StudentAnalysis } from '@/components/student/Analysis'
import { StudentData } from '@/components/student/MemberData'
import { StudentEating } from '@/components/student/Eating'
import { StudentStories } from '@/components/student/Stories'
import { Heading, Muted, ReplyBox, Section } from '@/components/student/parts'
import { Body, Button, Card, Empty, ErrorText, Field, Loading, Pill, Row, Segmented } from '@/components/ui'
import { groupOf, studentSectionOf, TRACKING_GROUPS, type StudentSection, type TrackingPart } from '@/lib/attentionLinks'
import {
  useAddNote,
  useDeleteNote,
  useReply,
  useStudent,
  useStudentCardioPlans,
  useStudentCheckIns,
  useStudentFormChecks,
  useStudentMeasurements,
  useStudentMonthly,
  useStudentNotes,
  useStudentNutritionPlans,
  useStudentPhotos,
  useStudentTrainingPlans,
  useStudentWorkouts,
  useUpdateStudent,
} from '@/lib/coachQueries'
import { checkDays } from '@/lib/checks'
import { confirmAction } from '@/lib/confirm'
import { DISPLAY } from '@/lib/fonts'
import { nextLoads } from '@/lib/loadSuggestion'
import { CheckInAverages } from '@/components/tracking/Averages'
import { PhotoCompare } from '@/components/tracking/PhotoCompare'
import { TrendChart } from '@/components/tracking/TrendChart'
import { ownPlanSummary, prescriptionText } from '@/lib/ownPlan'
import { useStudentOwnPlans } from '@/lib/ownPlanQueries'
import type { PlanKind } from '@/lib/planQueries'
import { bodyOf, longDate } from '@/lib/profileForm'
import { isMailDelivery } from '@/lib/studentAdmin'
import { decimalText, formatWeek, monthLabel, photosByMonth, weekEnd } from '@/lib/tracking'
import { colors, radius, space } from '@/lib/theme'
import { bodySeries } from '@/lib/trend'
import { weekChanges } from '@/lib/weekChanges'
import { dateLabel, kgText, shortDate, todayIso, workoutSummary } from '@/lib/workout'
import { CHECK_IN_SCALES } from '@/types/checkIn'
import { formatMemberNumber, genderLabel, GENDERS, PHOTO_POSES, type MailDelivery, type Member, type MemberGender } from '@/types/member'
import { FIGURES, formatDay } from '@/types/monthlyRecord'
import type { WorkoutLog } from '@/types/training'

const SECTIONS: { value: StudentSection; label: string }[] = [
  { value: 'ozet', label: 'Özet' },
  { value: 'planlar', label: 'Planlar' },
  { value: 'takip', label: 'Takip' },
  { value: 'bilgiler', label: 'Bilgiler' },
]

/**
 * One student's file for the coach, in four sections: Özet (first what changed in the last week), Planlar, Takip
 * under five headings
 * (workouts, the muscle map, the food log, weekly check-ins with the coach's answer, measurements, every figure with its
 * chart, photos, form videos, the analysis and success stories) and Bilgiler (details, the account: code, password,
 * questionnaire, memberships, deletion; and the coach's notes). The Planlar section creates, edits and activates the
 * student's training, nutrition and cardio plans. `?davet=` carries how the invitation mail went for a student just
 * created.
 */
export default function StudentFile() {
  const { memberId, sekme, davet } = useLocalSearchParams<{ memberId: string; sekme?: string; davet?: string }>()
  const [initial] = useState(() => studentSectionOf(sekme))
  const [section, setSection] = useState<StudentSection>(initial.section)
  const [part, setPart] = useState<TrackingPart>(initial.part)
  const student = useStudent(memberId)
  const [turning, setTurning] = useState(false)
  const group = groupOf(part)
  const openPart = (next: TrackingPart) => {
    setPart(next)
    setSection('takip')
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: student.data?.fullName ?? 'Öğrenci' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={!turning}>
        {student.isLoading ? <Loading /> : null}
        {student.isError ? <ErrorText>{student.error.message}</ErrorText> : null}
        {student.data ? (
          <>
            <View style={styles.header}>
              <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
                <Text style={styles.name}>{student.data.fullName}</Text>
                <Muted>
                  {formatMemberNumber(student.data.memberNumber)} · {student.data.email}
                </Muted>
              </View>
              <Button label="Mesaj" variant="secondary" onPress={() => router.push({ pathname: '/sohbet/[memberId]', params: { memberId, ad: student.data!.fullName } })} />
            </View>
            {student.data.deletionRequestedAt ? (
              <ErrorText>{longDate(student.data.deletionRequestedAt)} tarihinde hesabının silinmesini istedi. Silmek için Bilgiler → Üyeliği sil.</ErrorText>
            ) : null}
            <Segmented options={SECTIONS} value={section} onChange={setSection} />
            {section === 'ozet' ? <Overview member={student.data} onOpen={openPart} /> : null}
            {section === 'planlar' ? <StudentPlans memberId={memberId} /> : null}
            {section === 'takip' ? (
              <>
                <Chips label="Takip" options={TRACKING_GROUPS} value={group.value} onChange={(value) => setPart(TRACKING_GROUPS.find((entry) => entry.value === value)!.parts[0].value)} />
                {group.parts.length > 1 ? <Segmented options={group.parts} value={part} onChange={setPart} /> : null}
                {part === 'antrenman' ? <Workouts memberId={memberId} /> : null}
                {part === 'kas' ? <MuscleInsights memberId={memberId} onTurning={setTurning} /> : null}
                {part === 'beslenme' ? <StudentEating memberId={memberId} /> : null}
                {part === 'haftalik' ? <CheckIns memberId={memberId} /> : null}
                {part === 'olcum' ? <Measurements memberId={memberId} /> : null}
                {part === 'veriler' ? <StudentData member={student.data} /> : null}
                {part === 'foto' ? <Photos memberId={memberId} /> : null}
                {part === 'form' ? <FormChecks memberId={memberId} /> : null}
                {part === 'analiz' ? <StudentAnalysis memberId={memberId} /> : null}
                {part === 'degisim' ? <StudentStories member={student.data} /> : null}
              </>
            ) : null}
            {section === 'bilgiler' ? <Details member={student.data} invite={isMailDelivery(davet) ? davet : null} /> : null}
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Overview({ member, onOpen }: { member: Member; onOpen: (part: TrackingPart) => void }) {
  const training = useStudentTrainingPlans(member.id)
  const nutrition = useStudentNutritionPlans(member.id)
  const cardio = useStudentCardioPlans(member.id)
  const workouts = useStudentWorkouts(member.id)
  const checkIns = useStudentCheckIns(member.id)
  const measurements = useStudentMeasurements(member.id)
  const monthly = useStudentMonthly(member.id)
  const photos = useStudentPhotos(member.id)
  const formChecks = useStudentFormChecks(member.id)
  const today = todayIso()
  const sources = [workouts, checkIns, measurements, monthly, photos, formChecks]
  const changes = weekChanges(
    {
      workouts: workouts.data ?? [],
      checkIns: checkIns.data ?? [],
      measurements: measurements.data ?? [],
      records: monthly.data ?? [],
      photos: photos.data ?? [],
      formChecks: formChecks.data ?? [],
    },
    today,
  )
  const failed = sources.find((source) => source.isError)
  const active = [
    ...(training.data ?? []).filter((plan) => plan.active).map((plan) => ({ kind: 'Antrenman', name: plan.name, detail: `${plan.days.length} gün` })),
    ...(nutrition.data ?? []).filter((plan) => plan.active).map((plan) => ({ kind: 'Beslenme', name: plan.name, detail: plan.targetCalories ? `${plan.targetCalories} kcal` : '' })),
    ...(cardio.data ?? []).filter((plan) => plan.active).map((plan) => ({ kind: 'Kardiyo', name: plan.name, detail: `${plan.sessions.length} seans` })),
  ]
  const lastWorkout = [...(workouts.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn))[0]
  const lastCheckIn = [...(checkIns.data ?? [])].sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0]
  const lastCheck = checkDays(measurements.data ?? [], monthly.data ?? [])[0]
  const lastWeight = bodySeries(measurements.data ?? [], monthly.data ?? []).find((series) => series.key === 'weightKg')?.points.at(-1)?.value

  return (
    <>
      <Section title="Son 1 haftada ne değişti">
        {sources.some((source) => source.isLoading) ? (
          <Loading />
        ) : (
          <>
            {failed ? <ErrorText>{failed.error!.message}</ErrorText> : null}
            {changes.length === 0 && !failed ? <Muted>Son 1 haftada yeni bir kayıt yok.</Muted> : null}
            {changes.map((change) => (
              <Pressable key={change.label} accessibilityRole="link" accessibilityLabel={`${change.label}: ${change.value}`} onPress={() => onOpen(change.part)} style={styles.change}>
                <Text style={styles.changeLabel}>{change.label}</Text>
                <Text style={[styles.changeValue, change.waiting && { color: colors.primary }]}>{change.value}</Text>
                <Icon name="chevronRight" size={16} color={colors.textMuted} />
              </Pressable>
            ))}
          </>
        )}
      </Section>
      <Section title="Aktif planlar">
        {training.isLoading || nutrition.isLoading || cardio.isLoading ? <Loading /> : null}
        {active.length === 0 && !training.isLoading ? <Muted>Aktif plan yok. Planlar sekmesinden hazırlayabilirsin.</Muted> : null}
        {active.map((plan) => (
          <Row key={`${plan.kind}-${plan.name}`} label={plan.kind} value={[plan.name, plan.detail].filter(Boolean).join(' · ')} />
        ))}
      </Section>
      <Section title="Son durum">
        <Row label="Son antrenman" value={lastWorkout ? `${dateLabel(lastWorkout.performedOn, today)} · ${lastWorkout.dayName}` : '—'} />
        <Row label="Son haftalık takip" value={lastCheckIn ? formatWeek({ start: lastCheckIn.weekStart, end: weekEnd(lastCheckIn.weekStart) }) : '—'} />
        <Row label="Son ölçüm" value={lastCheck ? `${shortDate(lastCheck)}${lastWeight === undefined ? '' : ` · ${decimalText(lastWeight)} kg`}` : '—'} />
        <Row label="Sağlık verisi rızası" value={member.healthDataConsentAt ? longDate(member.healthDataConsentAt) : 'Verilmedi'} />
      </Section>
      <Section title="Gelişim">
        <Button label="1RM grafikleri" onPress={() => router.push({ pathname: '/guc/[memberId]', params: { memberId: member.id } })} />
        <ProgressReportButton memberName={member.fullName} memberId={member.id} />
      </Section>
    </>
  )
}

function StudentPlans({ memberId }: { memberId: string }) {
  const [kind, setKind] = useState<PlanKind>('antrenman')
  return (
    <>
      <PlanKindPicker value={kind} onChange={setKind} />
      <PlansList key={kind} kind={kind} memberId={memberId} />
      {kind === 'antrenman' ? <StudentOwnPlans memberId={memberId} /> : null}
    </>
  )
}

/** The programmes the student wrote themself: read only for the coach, so the coach knows what else they train. */
function StudentOwnPlans({ memberId }: { memberId: string }) {
  const plans = useStudentOwnPlans(memberId)
  if (plans.isLoading) return <Loading />
  if (plans.isError) return <ErrorText>{plans.error.message}</ErrorText>
  if (!plans.data || plans.data.length === 0) return null
  return (
    <Section title="Öğrencinin kendi programları">
      <Muted>Öğrenci bunları kendisi yazdı; sen görürsün, değiştiremezsin. Kayıtları Takip → Antrenman'da.</Muted>
      {plans.data.map((plan) => (
        <Card key={plan.id} style={{ gap: space.sm }}>
          <Text style={styles.title}>{plan.name}</Text>
          <Muted>{ownPlanSummary(plan)}</Muted>
          {[...plan.days]
            .sort((a, b) => a.dayOrder - b.dayOrder)
            .map((day) => (
              <View key={day.id} style={{ gap: 2 }}>
                <Text style={styles.date}>{day.name}</Text>
                {day.exercises.length === 0 ? <Muted>Hareket yok</Muted> : null}
                {[...day.exercises]
                  .sort((a, b) => a.displayOrder - b.displayOrder)
                  .map((exercise) => (
                    <Muted key={exercise.id}>
                      {exercise.exercise.name} · {prescriptionText(exercise)}
                    </Muted>
                  ))}
              </View>
            ))}
        </Card>
      ))}
    </Section>
  )
}

function Workouts({ memberId }: { memberId: string }) {
  const workouts = useStudentWorkouts(memberId)
  const today = todayIso()
  if (workouts.isLoading) return <Loading />
  if (workouts.isError) return <ErrorText>{workouts.error.message}</ErrorText>
  const list = [...(workouts.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn))
  return (
    <>
      {/* Also without a log left: the workouts of a deleted programme are gone, their progress is not. */}
      <WeightTracker memberId={memberId} today={today} />
      {list.length === 0 ? <Empty title="Henüz antrenman kaydı yok" /> : null}
      <NextLoads memberId={memberId} logs={list} today={today} />
      {list.map((log) => (
        <Card key={log.id} style={{ gap: space.xs }}>
          <Text style={styles.date}>{dateLabel(log.performedOn, today)}</Text>
          <Text style={styles.title}>{log.dayName}</Text>
          <Muted>{workoutSummary(log)}</Muted>
          {log.note ? <Muted>“{log.note}”</Muted> : null}
          <ReactionBox log={log} memberId={memberId} />
        </Card>
      ))}
    </>
  )
}

/** What each exercise of the active plan should be lifted at next, from the student's logs (the app's own rule). */
function NextLoads({ memberId, logs, today }: { memberId: string; logs: WorkoutLog[]; today: string }) {
  const plans = useStudentTrainingPlans(memberId)
  const [all, setAll] = useState(false)
  const active = plans.data?.find((plan) => plan.active)
  if (!active) return null
  const loads = nextLoads(active.days, logs, today)
  if (loads.length === 0) return null
  const increases = loads.filter((load) => load.suggestion.kind === 'INCREASE').length
  const shown = all ? loads : loads.slice(0, 5)
  return (
    <Card style={{ gap: space.sm }}>
      <Heading>Sonraki antrenman önerileri</Heading>
      <Muted>{increases > 0 ? `${increases} harekette kilo artırma zamanı.` : 'Şimdilik kilo artışı yok; tekrarlar yükseliyor.'}</Muted>
      {shown.map((load) => (
        <View key={load.name} style={{ gap: 2 }}>
          <View style={styles.loadRow}>
            <Text style={styles.loadName} numberOfLines={1}>{load.name}</Text>
            <Text style={[styles.loadValue, load.suggestion.kind === 'INCREASE' && { color: colors.primary }]}>
              {load.suggestion.kind === 'INCREASE' ? '↑ ' : '= '}
              {kgText(load.suggestion.nextWeightKg!)} kg
            </Text>
          </View>
          <Muted>{load.suggestion.text}</Muted>
        </View>
      ))}
      {loads.length > 5 ? (
        <Pressable accessibilityRole="button" onPress={() => setAll(!all)} hitSlop={6}>
          <Text style={styles.loadMore}>{all ? 'Daha az göster' : `Tümünü göster (${loads.length})`}</Text>
        </Pressable>
      ) : null}
    </Card>
  )
}

/** The scores only as the last month's averages; a week with a note has a box to answer. */
function CheckIns({ memberId }: { memberId: string }) {
  const checkIns = useStudentCheckIns(memberId)
  const reply = useReply(memberId, 'check-ins')
  const [answering, setAnswering] = useState<string | null>(null)
  if (checkIns.isLoading) return <Loading />
  if (checkIns.isError) return <ErrorText>{checkIns.error.message}</ErrorText>
  const list = [...(checkIns.data ?? [])].sort((a, b) => b.weekStart.localeCompare(a.weekStart))
  if (list.length === 0) return <Empty title="Henüz haftalık takip yok" />
  const withNote = list.filter((checkIn) => checkIn.note !== null)
  return (
    <>
      <CheckInAverages checkIns={list} />
      {withNote.length === 0 ? <Muted>Not yazdığı hafta yok; yanıt bekleyen bir şey de yok.</Muted> : null}
      {withNote.map((checkIn) => (
        <Card key={checkIn.id} style={{ gap: space.sm }}>
          <Text style={styles.title}>{formatWeek({ start: checkIn.weekStart, end: weekEnd(checkIn.weekStart) })}</Text>
          <View style={styles.wrap}>
            {CHECK_IN_SCALES.map((scale) => (
              <Pill key={scale.key} label={`${scale.label} ${checkIn[scale.key]}/5`} />
            ))}
            {checkIn.dietAdherencePercent !== null ? <Pill label={`Uyum %${checkIn.dietAdherencePercent}`} /> : null}
          </View>
          <Body>{checkIn.note}</Body>
          <ReplyBox
            reply={checkIn.coachReply}
            busy={reply.isPending && answering === checkIn.id}
            error={reply.isError && answering === checkIn.id ? reply.error.message : null}
            onSend={(text, done) => {
              setAnswering(checkIn.id)
              reply.mutate({ id: checkIn.id, reply: text }, { onSuccess: done })
            }}
          />
        </Card>
      ))}
    </>
  )
}

function Measurements({ memberId }: { memberId: string }) {
  const measurements = useStudentMeasurements(memberId)
  const monthly = useStudentMonthly(memberId)
  return (
    <>
      <TrendChart title="Kilo ve ölçü değişimi" series={bodySeries(measurements.data ?? [], monthly.data ?? [])} />
      <Section title="Ölçümler">
        {measurements.isLoading ? <Loading /> : null}
        {measurements.data?.length === 0 ? <Muted>Henüz ölçüm yok.</Muted> : null}
        {[...(measurements.data ?? [])]
          .sort((a, b) => b.measuredOn.localeCompare(a.measuredOn))
          .slice(0, 20)
          .map((row) => {
            const extras = (['waistCm', 'chestCm', 'hipCm', 'armCm', 'thighCm'] as const).filter((key) => row[key] !== null).map((key) => decimalText(row[key] as number))
            return <Row key={row.id} label={shortDate(row.measuredOn)} value={`${decimalText(row.weightKg)} kg${extras.length ? ` · ${extras.join(' / ')} cm` : ''}`} />
          })}
      </Section>
      <Section title="Ölçü tabloları">
        {monthly.isLoading ? <Loading /> : null}
        {monthly.data?.length === 0 ? <Muted>Henüz ölçü tablosu yok.</Muted> : null}
        {[...(monthly.data ?? [])]
          .sort((a, b) => b.recordedOn.localeCompare(a.recordedOn))
          .map((record) => (
            <View key={record.id} style={{ gap: space.xs }}>
              <Text style={styles.title}>{formatDay(record.recordedOn)}</Text>
              {FIGURES.filter((figure) => record[figure.key] !== null).map((figure) => (
                <Row key={figure.key} label={figure.label} value={`${decimalText(record[figure.key] as number)} ${figure.unit}`} />
              ))}
            </View>
          ))}
        <Muted>Tablodaki bir yanlışı şimdilik sitedeki panelden düzeltebilirsin.</Muted>
      </Section>
    </>
  )
}

function Photos({ memberId }: { memberId: string }) {
  const photos = useStudentPhotos(memberId)
  return (
    <>
      <PhotoCompare photos={photos.data ?? []} pathOf={(id) => `/api/admin/photos/${id}/content`} />
      <Section title="İlerleme fotoğrafları">
        {photos.isLoading ? <Loading /> : null}
        {photos.data?.length === 0 ? <Muted>Henüz fotoğraf yok.</Muted> : null}
        {photosByMonth(photos.data ?? []).map((group) => (
          <View key={group.month} style={{ gap: space.sm }}>
            <Text style={styles.title}>{monthLabel(group.month)}</Text>
            <View style={styles.gallery}>
              {group.photos.map((photo) => (
                <View key={photo.id} style={styles.galleryItem}>
                  <AuthedImage path={`/api/admin/photos/${photo.id}/content`} style={styles.galleryImage} />
                  <Text style={styles.caption} numberOfLines={1}>
                    {PHOTO_POSES.find((pose) => pose.value === photo.pose)?.label ?? photo.pose}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Section>
      <Muted>Öğün fotoğrafları Beslenme bölümünde.</Muted>
    </>
  )
}

function FormChecks({ memberId }: { memberId: string }) {
  const checks = useStudentFormChecks(memberId)
  const reply = useReply(memberId, 'form-checks')
  const [answering, setAnswering] = useState<string | null>(null)
  if (checks.isLoading) return <Loading />
  if (checks.isError) return <ErrorText>{checks.error.message}</ErrorText>
  if ((checks.data ?? []).length === 0) return <Empty title="Henüz form videosu yok" />
  return (
    <>
      {checks.data!.map((check) => (
        <Card key={check.id} style={{ gap: space.sm }}>
          <Text style={styles.title}>{check.exerciseName}</Text>
          <Muted>{shortDate(check.createdAt.slice(0, 10))}</Muted>
          {check.video ? (
            <Button
              label="Videoyu aç"
              variant="secondary"
              onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${check.video!.id}${check.video!.startSeconds ? `&t=${check.video!.startSeconds}s` : ''}`)}
            />
          ) : null}
          {check.note ? <Body muted>{check.note}</Body> : null}
          <ReplyBox
            reply={check.coachReply}
            busy={reply.isPending && answering === check.id}
            error={reply.isError && answering === check.id ? reply.error.message : null}
            onSend={(text, done) => {
              setAnswering(check.id)
              reply.mutate({ id: check.id, reply: text }, { onSuccess: done })
            }}
          />
        </Card>
      ))}
    </>
  )
}

function Details({ member, invite }: { member: Member; invite: MailDelivery | null }) {
  const update = useUpdateStudent(member.id)
  const notes = useStudentNotes(member.id)
  const addNote = useAddNote(member.id)
  const deleteNote = useDeleteNote(member.id)
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const [draft, setDraft] = useState({
    fullName: member.fullName,
    email: member.email,
    phone: member.phone ?? '',
    age: member.age === null ? '' : String(member.age),
    gender: member.gender,
    heightCm: member.heightCm === null ? '' : String(member.heightCm),
    weightKg: member.weightKg === null ? '' : decimalText(member.weightKg),
    sportsBackground: member.sportsBackground ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  // Height and weight are the student's health data: kept only while their consent stands (KVKK m. 6).
  const consented = member.healthDataConsentAt !== null

  const save = () => {
    const age = draft.age.trim() ? Number(draft.age) : null
    if (!draft.fullName.trim() || !draft.email.trim()) return setError('Ad ve e-posta boş olamaz.')
    if (age !== null && !(Number.isInteger(age) && age >= 14 && age <= 100)) return setError('Yaş 14 ile 100 arasında olmalı.')
    const bodyErrors: Partial<Record<'heightCm' | 'weightKg', string>> = {}
    const body = consented ? bodyOf(draft, bodyErrors) : { heightCm: null, weightKg: null }
    const bodyError = bodyErrors.heightCm ?? bodyErrors.weightKg
    if (bodyError) return setError(`${bodyError}.`)
    const { heightCm, weightKg } = body
    setError(null)
    update.mutate(
      {
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        age,
        gender: draft.gender,
        heightCm,
        weightKg,
        sportsBackground: draft.sportsBackground.trim(),
      },
      { onSuccess: () => setEditing(false) },
    )
  }

  return (
    <>
      {member.status === 'PENDING_VERIFICATION' ? <PendingVerificationCard memberId={member.id} firstDelivery={invite} /> : null}
      <Section title="Bilgiler">
        <Muted>Öğrenci no {formatMemberNumber(member.memberNumber)}: aynı adı taşıyanları ayırt etmek için verilir, değiştirilemez.</Muted>
        {editing ? (
          <>
            <Field label="Ad soyad" value={draft.fullName} onChangeText={(fullName) => setDraft({ ...draft, fullName })} />
            <Field label="E-posta" autoCapitalize="none" keyboardType="email-address" value={draft.email} onChangeText={(email) => setDraft({ ...draft, email })} />
            <Field label="Telefon" keyboardType="phone-pad" value={draft.phone} onChangeText={(phone) => setDraft({ ...draft, phone })} />
            <Chips label="Cinsiyet" options={GENDERS} value={draft.gender ?? ('' as MemberGender)} onChange={(gender) => setDraft({ ...draft, gender })} />
            <View style={styles.pair}>
              <View style={styles.half}>
                <Field label="Yaş" keyboardType="number-pad" value={draft.age} onChangeText={(age) => setDraft({ ...draft, age })} />
              </View>
              {consented ? (
                <View style={styles.half}>
                  <Field label="Boy (cm)" keyboardType="number-pad" value={draft.heightCm} onChangeText={(heightCm) => setDraft({ ...draft, heightCm })} />
                </View>
              ) : null}
            </View>
            {consented ? (
              <Field label="Kilo (kg)" keyboardType="decimal-pad" value={draft.weightKg} onChangeText={(weightKg) => setDraft({ ...draft, weightKg })} />
            ) : (
              <Muted>Öğrenci sağlık verisi açık rızası vermedi; boy ve kilo kaydedilemez. Rızayı öğrenci kendi Profil → Gizlilik bölümünden verir.</Muted>
            )}
            <Field label="Spor geçmişi" multiline value={draft.sportsBackground} onChangeText={(sportsBackground) => setDraft({ ...draft, sportsBackground })} style={{ minHeight: 90, textAlignVertical: 'top', paddingTop: space.md }} />
            {error ? <ErrorText>{error}</ErrorText> : null}
            {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
            <Button label="Kaydet" busy={update.isPending} onPress={save} />
            <Button label="Vazgeç" variant="ghost" onPress={() => setEditing(false)} />
          </>
        ) : (
          <>
            <Row label="Telefon" value={member.phone || '—'} />
            <Row label="Cinsiyet" value={genderLabel(member.gender)} />
            <Row label="Yaş" value={member.age === null ? '—' : String(member.age)} />
            <Row label="Boy" value={member.heightCm === null ? '—' : `${member.heightCm} cm`} />
            <Row label="Kilo" value={member.weightKg === null ? '—' : `${decimalText(member.weightKg)} kg`} />
            <Row label="Durum" value={member.status === 'ACTIVE' ? 'Aktif' : 'Onay bekliyor'} />
            <Row label="Kayıt" value={longDate(member.createdAt)} />
            {member.sportsBackground ? <Body muted>{member.sportsBackground}</Body> : null}
            <Button label="Düzenle" variant="secondary" onPress={() => setEditing(true)} />
          </>
        )}
      </Section>

      <Section title="Notların (yalnızca sen görürsün)">
        {notes.isLoading ? <Loading /> : null}
        {(notes.data ?? []).map((entry) => (
          <View key={entry.id} style={styles.note}>
            <Body>{entry.body}</Body>
            <View style={styles.noteFoot}>
              <Muted>{shortDate(entry.createdAt.slice(0, 10))}</Muted>
              <Pressable accessibilityRole="button" accessibilityLabel="Notu sil" onPress={() => confirmAction('Not silinsin mi?', entry.body.slice(0, 80), 'Sil', () => deleteNote.mutate(entry.id))}>
                <Text style={styles.delete}>Sil</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <Field label="Yeni not" multiline maxLength={5000} value={note} onChangeText={setNote} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space.md }} />
        {addNote.isError ? <ErrorText>{addNote.error.message}</ErrorText> : null}
        <Button label="Not ekle" variant="secondary" disabled={!note.trim()} busy={addNote.isPending} onPress={() => addNote.mutate(note.trim(), { onSuccess: () => setNote('') })} />
      </Section>
      <SetPasswordCard memberId={member.id} hasPassword={member.hasPassword} />
      <QuestionnaireCard memberId={member.id} />
      <MembershipsCard memberId={member.id} />
      <DeleteStudentCard member={member} />
    </>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 22, fontWeight: '900' },
  date: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  change: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  changeLabel: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
  changeValue: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 14, fontWeight: '800', textAlign: 'right' },
  loadRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  loadName: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  loadValue: { color: colors.textSecondary, fontSize: 14, fontWeight: '800' },
  loadMore: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  galleryItem: { width: '31%', gap: 4 },
  galleryImage: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.sm },
  caption: { color: colors.textMuted, fontSize: 11 },
  pair: { flexDirection: 'row', gap: space.md },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  note: { gap: space.xs, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.sm },
  noteFoot: { flexDirection: 'row', justifyContent: 'space-between' },
  delete: { color: colors.error, fontSize: 13, fontWeight: '700' },
})
