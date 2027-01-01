import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'

import { AddToCalendarButton } from '@/components/appointments'
import { Icon } from '@/components/icons'
import { ProgressReportButton } from '@/components/ProgressReportButton'
import { Text } from '@/components/Text'
import { Card, Segmented } from '@/components/ui'
import { useMyAppointments } from '@/lib/appointmentQueries'
import { useMemberSession } from '@/lib/auth'
import { isWebLink, soonBooking, whenText } from '@/lib/appointments'
import { DISPLAY } from '@/lib/fonts'
import {
  amountText,
  comparisonText,
  currentMembership,
  membershipStatus,
  recentNutrition,
  recentWorkouts,
  renewalTone,
  shortDay,
  summariseMonth,
  todayCalories,
  weekCircles,
  weightTile,
} from '@/lib/home'
import { useNutritionPlan, useWorkoutLogs } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { formatWeek } from '@/lib/tracking'
import { bodySeries } from '@/lib/trend'
import { useIntake, useMealPhotos, useMeasurements, useMemberships, useMonthlyRecords } from '@/lib/trackingQueries'
import { todayIso } from '@/lib/workout'

/**
 * The cards on Ana Menü around its tiles (website: RenewalNotice, UpcomingAppointmentBanner, TodayCard, WeekTracker,
 * RecentRecordsCard, MonthSummaryCard). Each reads what the member already entered and says nothing when it has
 * nothing to say. The logic is in `lib/home.ts`.
 */

/**
 * When the paid period is ending or has ended: the date only. Nothing in the store apps points to paying (Apple 3.1.1,
 * Google Play payments policy); the member renews with the coach.
 */
export function RenewalNotice() {
  const membership = currentMembership(useMemberships().data)
  const tone = renewalTone(membership)
  if (!membership || !tone) return null
  const color = tone === 'ended' ? colors.error : colors.warning
  return (
    <View accessibilityRole="alert" style={[styles.notice, { borderColor: color, backgroundColor: tone === 'ended' ? 'rgba(255, 90, 90, 0.08)' : 'rgba(246, 182, 60, 0.08)' }]}>
      <Text style={[styles.noticeText, { color }]}>
        {membership.label} · {membershipStatus(membership)}
      </Text>
    </View>
  )
}

/** A call with the coach within two days (or under way): when, and the way in. Booking stays in Mesajlar → Randevu. */
export function UpcomingAppointmentStrip() {
  const appointments = useMyAppointments()
  const [now] = useState(() => new Date())
  const booking = soonBooking(appointments.data?.mine ?? [], now.getTime())
  if (!booking) return null
  const link = isWebLink(booking.meetingLink) ? booking.meetingLink.trim() : null
  return (
    <View accessibilityLabel="Yaklaşan randevu" style={styles.strip}>
      <View style={styles.stripTop}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
          <Text style={styles.stripEyebrow}>{upper('Koçunla görüşmen')}</Text>
          <Text style={styles.stripWhen}>{whenText(booking, now)}</Text>
          {!booking.meetingLink ? (
            <Text style={styles.small}>Bağlantı eklenince bildirim gelecek.</Text>
          ) : !link ? (
            <Text style={styles.small}>{booking.meetingLink}</Text>
          ) : null}
        </View>
        <Pressable accessibilityRole="link" onPress={() => router.push('/uye/mesajlar?sekme=randevu')} hitSlop={8}>
          <Text style={styles.link}>Ayrıntı</Text>
        </Pressable>
      </View>
      {link ? (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(link)} style={styles.join}>
          <Text style={styles.joinText}>{upper('Görüşmeye katıl')}</Text>
        </Pressable>
      ) : null}
      <AddToCalendarButton booking={booking} />
    </View>
  )
}

/**
 * "Bugün": whether today's workout is logged (else the day that comes next), today's calorie target for the kind of day
 * and what is left of it, and the week's seven circles.
 */
export function TodayCard({ nextDayName, loggedDayName, onLog }: { nextDayName: string | null; loggedDayName: string | null; onLog: () => void }) {
  const logs = useWorkoutLogs()
  const nutrition = useNutritionPlan()
  const intakes = useIntake()
  const today = todayIso()
  const trainedDates = new Set((logs.data ?? []).map((log) => log.performedOn))
  const calories = todayCalories(nutrition.data, intakes.data ?? [], today, trainedDates.has(today))
  const openNutrition = () => router.push('/takip/beslenme')

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.pair}>
        <Card style={styles.half}>
          <Text style={styles.cardLabel}>{upper('Bugünün antrenmanı')}</Text>
          {loggedDayName ? (
            <Text style={[styles.body, { color: colors.success, fontWeight: '700' }]}>✓ {loggedDayName} kaydedildi</Text>
          ) : nextDayName ? (
            <>
              <Text style={styles.body}>
                Sıradaki gün: <Text style={{ fontWeight: '800' }}>{nextDayName}</Text>
              </Text>
              <SmallLink label="Antrenmanı gir" onPress={onLog} />
            </>
          ) : (
            <Text style={styles.muted}>Koçun planını hazırlıyor.</Text>
          )}
        </Card>
        <Card style={styles.half}>
          <Text style={styles.cardLabel}>{upper('Bugünün kalorisi')}</Text>
          {calories.state === 'no-plan' ? (
            <>
              <Text style={styles.muted}>Koçun beslenme planını hazırlıyor.</Text>
              <SmallLink label="Bugünü gir" onPress={openNutrition} />
            </>
          ) : calories.state === 'both' ? (
            <>
              <View>
                <Text style={styles.small}>Antrenman günü</Text>
                <Text style={[styles.body, { fontWeight: '800' }]}>{kcal(calories.training)}</Text>
              </View>
              <View>
                <Text style={styles.small}>Dinlenme günü</Text>
                <Text style={[styles.body, { fontWeight: '800' }]}>{kcal(calories.rest)}</Text>
              </View>
              <SmallLink label="Bugünü gir" onPress={openNutrition} />
            </>
          ) : (
            <>
              <View>
                <Text style={styles.small}>{calories.kind === 'DINLENME' ? 'Dinlenme' : 'Antrenman'} günü hedefi</Text>
                <Text style={[styles.body, { fontWeight: '800' }]}>{kcal(calories.target)}</Text>
              </View>
              {calories.left !== null ? (
                <Text style={[styles.body, { fontWeight: '700', color: calories.left >= 0 ? colors.success : colors.warning }]}>
                  {calories.left >= 0 ? `Kalan: ${amountText(calories.left)} kcal` : `${amountText(-calories.left)} kcal aştın`}
                </Text>
              ) : (
                <SmallLink label="Bugünü gir" onPress={openNutrition} />
              )}
            </>
          )}
        </Card>
      </View>
      <WeekTracker trainedDates={trainedDates} today={today} />
    </View>
  )
}

function kcal(value: number | null): string {
  return value === null ? 'belirlenmedi' : `${amountText(value)} kcal`
}

function SmallLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
      <Text style={styles.link}>{upper(label)} →</Text>
    </Pressable>
  )
}

/** Seven circles, Monday to Sunday: filled where a workout was logged. The arrows go back through earlier weeks. */
function WeekTracker({ trainedDates, today }: { trainedDates: ReadonlySet<string>; today: string }) {
  const [weeksBack, setWeeksBack] = useState(0)
  const week = weekCircles(trainedDates, today, weeksBack)
  const done = week.days.filter((day) => day.trained).length
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.weekTop}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
          <Text style={styles.cardTitle}>{upper('Bu haftaki antrenmanlar')}</Text>
          <Text style={styles.small}>
            {formatWeek(week)} · {done} gün antrenman
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Önceki hafta" onPress={() => setWeeksBack((n) => n + 1)} style={styles.arrow}>
          <Icon name="arrowLeft" size={16} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sonraki hafta"
          disabled={weeksBack === 0}
          onPress={() => setWeeksBack((n) => n - 1)}
          style={[styles.arrow, weeksBack === 0 && { opacity: 0.3 }]}
        >
          <Icon name="arrowRight" size={16} color={colors.textSecondary} />
        </Pressable>
      </View>
      <View style={styles.circles}>
        {week.days.map((day) => (
          <View key={day.date} style={styles.circleCell}>
            <Text style={styles.circleName}>{day.name}</Text>
            <View
              accessibilityLabel={`${day.name} ${day.trained ? 'antrenman yapıldı' : day.future ? 'henüz gelmedi' : 'antrenman yok'}`}
              style={[
                styles.circle,
                day.trained && styles.circleOn,
                day.future && { borderStyle: 'dashed', borderColor: colors.border },
                day.today && styles.circleToday,
              ]}
            >
              {day.trained ? <Icon name="check" size={16} color={colors.canvas} /> : null}
            </View>
          </View>
        ))}
      </View>
    </Card>
  )
}

const RECORD_TABS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
] as const

/** "Son kayıtlarım": the last workouts, and the last week's eating (calories, water, meal photos). */
export function RecentRecordsCard() {
  const [tab, setTab] = useState<(typeof RECORD_TABS)[number]['value']>('antrenman')
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text style={styles.cardTitle}>{upper('Son kayıtlarım')}</Text>
        <Text style={styles.small}>Girdiklerin burada; tamamı Planlarım'da, Geçmiş verilerim'de.</Text>
      </View>
      <Segmented options={[...RECORD_TABS]} value={tab} onChange={setTab} />
      {tab === 'antrenman' ? <RecentWorkouts /> : <RecentNutrition />}
    </Card>
  )
}

function RecentWorkouts() {
  const logs = useWorkoutLogs()
  if (logs.isLoading) return <View style={styles.placeholder} />
  const rows = recentWorkouts(logs.data ?? [])
  return (
    <>
      {rows.length === 0 ? (
        <Text style={styles.empty}>Henüz antrenman kaydın yok. Antrenmanını bitirince tekrar ve kilolarını gir; burada görünür.</Text>
      ) : (
        rows.map((row) => (
          <View key={row.id} style={styles.row}>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {row.dayName}
              </Text>
              <Text style={styles.small}>
                {shortDay(row.date)} · {row.exercises} hareket · {row.sets} set
              </Text>
            </View>
            {row.reaction ? (
              <View accessibilityLabel={`Koçunun tepkisi: ${row.reaction}`} style={styles.reaction}>
                <Text style={{ fontSize: 15 }}>{row.reaction}</Text>
              </View>
            ) : null}
          </View>
        ))
      )}
      <SeeAll label={rows.length ? 'Tüm antrenmanlarım' : 'Antrenman gir'} onPress={() => router.push(rows.length ? '/gecmis/antrenman' : '/uye/planlar')} />
    </>
  )
}

function RecentNutrition() {
  const intakes = useIntake()
  const meals = useMealPhotos()
  if (intakes.isLoading || meals.isLoading) return <View style={styles.placeholder} />
  const rows = recentNutrition(
    todayIso(),
    intakes.data ?? [],
    (meals.data ?? []).map((photo) => photo.eatenOn),
  )
  return (
    <>
      {rows.length === 0 ? (
        <Text style={styles.empty}>Son 7 günde beslenme kaydın yok. Öğünlerinin fotoğrafını ya da günün kalorisini gir; burada görünür.</Text>
      ) : (
        rows.map((row) => (
          <View key={row.date} style={styles.row}>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
              <Text style={styles.rowTitle}>{shortDay(row.date)}</Text>
              <Text style={styles.small}>
                {[row.waterLiters != null ? `${amountText(row.waterLiters)} L su` : null, row.meals > 0 ? `${row.meals} öğün fotoğrafı` : null]
                  .filter(Boolean)
                  .join(' · ') || 'Yalnızca kalori'}
              </Text>
            </View>
            <Text style={row.calories != null ? styles.rowValue : styles.small}>{row.calories != null ? `${amountText(row.calories)} kcal` : 'kalori yok'}</Text>
          </View>
        ))
      )}
      <SeeAll label={rows.length ? 'Tüm beslenme kayıtlarım' : 'Beslenme gir'} onPress={() => router.push('/takip/beslenme')} />
    </>
  )
}

function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [styles.seeAll, pressed && { borderColor: colors.primary }]}>
      <Text style={styles.seeAllText}>{upper(label)} →</Text>
    </Pressable>
  )
}

/** "Son 30 gün": days trained (against the thirty before), active weeks of the last four, and the weight's move. */
export function MonthSummaryCard({ onLog }: { onLog: () => void }) {
  const session = useMemberSession()
  const logs = useWorkoutLogs()
  const monthly = useMonthlyRecords()
  const measurements = useMeasurements()
  if (!logs.data) return null
  const summary = summariseMonth(
    logs.data.map((log) => log.performedOn),
    todayIso(),
  )
  const weights = bodySeries(measurements.data ?? [], monthly.data ?? []).find((series) => series.key === 'weightKg')
  const weight = weightTile((weights?.points ?? []).map((point) => point.value))
  const comparison = comparisonText(summary)
  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.cardTitle}>{upper('Son 30 gün')}</Text>
      <View style={styles.tiles}>
        <SummaryTile label="Antrenman" value={`${summary.workoutDays} gün`} hint={comparison} />
        <SummaryTile label="Aktif hafta" value={`${summary.activeWeeks} / 4`} hint="en az bir antrenman" />
        <SummaryTile label="Kilo" value={weight.value} hint={weight.hint} />
      </View>
      {summary.workoutDays === 0 ? (
        <Text style={styles.small}>
          Son 30 günde antrenman kaydı yok. Küçük başla:{' '}
          <Text accessibilityRole="link" onPress={onLog} style={styles.link}>
            bugünkü antrenmanını gir
          </Text>
          ; koçun görüp ona göre ayarlasın.
        </Text>
      ) : (
        <ProgressReportButton memberName={session?.member.fullName ?? ''} />
      )}
    </Card>
  )
}

function SummaryTile({ label, value, hint }: { label: string; value: string; hint: string | null }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{upper(label)}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? <Text style={styles.tileHint}>{hint}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12 },
  noticeText: { fontSize: 13, fontWeight: '600' },
  strip: { gap: space.sm, borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.4)', backgroundColor: 'rgba(255, 107, 44, 0.05)', borderRadius: radius.lg, padding: space.md },
  stripTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  stripEyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  stripWhen: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  join: { minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  joinText: { color: colors.canvas, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  pair: { flexDirection: 'row', gap: space.md },
  half: { flex: 1, flexBasis: 0, minWidth: 0, gap: space.sm },
  cardLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  cardTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1.4 },
  body: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  link: { color: colors.primary, fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
  weekTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  arrow: { width: 40, height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  circles: { flexDirection: 'row', justifyContent: 'space-between' },
  circleCell: { alignItems: 'center', gap: 6, flex: 1, flexBasis: 0, minWidth: 0 },
  circleName: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  circle: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  circleToday: { boxShadow: '0 0 0 3px rgba(255, 107, 44, 0.35)' },
  placeholder: { height: 120, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  empty: { color: colors.textMuted, fontSize: 13, textAlign: 'center', backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  rowValue: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  reaction: { backgroundColor: 'rgba(255, 107, 44, 0.12)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  seeAll: { minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  seeAllText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  tiles: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, flexBasis: 0, minWidth: 0, gap: 4, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: space.md },
  tileLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  tileValue: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 18, fontWeight: '800' },
  tileHint: { color: colors.textMuted, fontSize: 11, lineHeight: 14 },
})
