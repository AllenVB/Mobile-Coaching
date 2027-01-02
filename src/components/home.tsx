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
  calorieTile,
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
  type WeekCircle,
} from '@/lib/home'
import { useNutritionPlan, useWorkoutLogs } from '@/lib/queries'
import { streakLine, type WeekStreak } from '@/lib/streak'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { formatWeek } from '@/lib/tracking'
import { bodySeries } from '@/lib/trend'
import { useIntake, useMealPhotos, useMeasurements, useMemberships, useMonthlyRecords } from '@/lib/trackingQueries'
import { todayIso } from '@/lib/workout'

/**
 * The cards of Ana Menü and Özetim (website: RenewalNotice, UpcomingAppointmentBanner, TodayCard, WeekTracker,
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
    <View accessibilityRole="alert" style={[styles.notice, { borderColor: color, backgroundColor: tone === 'ended' ? 'rgba(180, 35, 24, 0.08)' : 'rgba(138, 82, 0, 0.08)' }]}>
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

/** Today's calories and the last weight, each a figure and where a tap leads. */
export function TodayTiles() {
  const logs = useWorkoutLogs()
  const nutrition = useNutritionPlan()
  const intakes = useIntake()
  const monthly = useMonthlyRecords()
  const measurements = useMeasurements()
  const today = todayIso()
  const trainedToday = (logs.data ?? []).some((log) => log.performedOn === today)
  const calories = calorieTile(todayCalories(nutrition.data, intakes.data ?? [], today, trainedToday))
  const weights = bodySeries(measurements.data ?? [], monthly.data ?? []).find((series) => series.key === 'weightKg')?.points ?? []
  const weight = weights.length > 0 ? weights[weights.length - 1].value : null
  return (
    <View style={styles.pair}>
      <FigureTile value={calories.value} unit={calories.unit} hint={calories.hint} onPress={() => router.push('/takip/beslenme')} />
      <FigureTile value={weight === null ? '—' : amountText(weight)} unit={weight === null ? undefined : 'kg'} hint="Kilonu gir" onPress={() => router.push('/uye/takip?sekme=aylik')} />
    </View>
  )
}

function FigureTile({ value, unit, hint, onPress }: { value: string; unit?: string; hint: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${hint}: ${value}${unit ? ` ${unit}` : ''}`} onPress={onPress} style={({ pressed }) => [styles.figureTile, pressed && { opacity: 0.85 }]}>
      <Text style={styles.figure} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={styles.figureUnit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.muted}>{hint}</Text>
    </Pressable>
  )
}

/** This week's seven circles and the streak under them; a tap opens the summary, where earlier weeks are too. */
export function WeekStrip({ logs, today, streak }: { logs: readonly { performedOn: string }[]; today: string; streak: WeekStreak }) {
  const week = weekCircles(new Set(logs.map((log) => log.performedOn)), today)
  const done = week.days.filter((day) => day.trained).length
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Özetim. Bu hafta ${done} gün antrenman. ${streakLine(streak)}`}
      onPress={() => router.push('/gecmis/ozet')}
      style={({ pressed }) => [{ gap: space.md }, pressed && { opacity: 0.85 }]}
    >
      <Circles days={week.days} />
      <View style={styles.streak}>
        <Text style={[styles.muted, { flex: 1, flexBasis: 0, minWidth: 0 }]}>{streakLine(streak)}</Text>
        <Icon name="chevronRight" size={18} color={colors.textMuted} />
      </View>
    </Pressable>
  )
}

function Circles({ days }: { days: WeekCircle[] }) {
  return (
    <View style={styles.circles}>
      {days.map((day) => (
        <View key={day.date} style={styles.circleCell}>
          <View
            accessibilityLabel={`${day.name} ${day.trained ? 'antrenman yapıldı' : day.future ? 'henüz gelmedi' : 'antrenman yok'}`}
            style={[styles.circle, day.trained ? styles.circleOn : day.today ? styles.circleToday : null]}
          >
            {day.trained ? <Icon name="check" size={18} color={colors.canvas} /> : null}
          </View>
          <Text style={[styles.circleName, day.today && { color: colors.textPrimary }]}>{day.name}</Text>
        </View>
      ))}
    </View>
  )
}

/** Seven circles, Monday to Sunday: filled where a workout was logged. The arrows go back through earlier weeks. */
export function WeekTracker() {
  const logs = useWorkoutLogs()
  const today = todayIso()
  const trainedDates = new Set((logs.data ?? []).map((log) => log.performedOn))
  const [weeksBack, setWeeksBack] = useState(0)
  const week = weekCircles(trainedDates, today, weeksBack)
  const done = week.days.filter((day) => day.trained).length
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.weekTop}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
          <Text style={styles.cardTitle}>Haftanın antrenmanları</Text>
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
      <Circles days={week.days} />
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
        <Text style={styles.cardTitle}>Son kayıtlarım</Text>
        <Text style={styles.small}>Tamamı Planlarım'da, Geçmiş verilerim'de.</Text>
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
                <Text style={{ fontSize: 17 }}>{row.reaction}</Text>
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
      <Text style={styles.cardTitle}>Son 30 gün</Text>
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
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? <Text style={styles.tileHint}>{hint}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12 },
  noticeText: { fontSize: 15, fontWeight: '600' },
  strip: { gap: space.sm, borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.4)', backgroundColor: 'rgba(255, 107, 44, 0.05)', borderRadius: radius.lg, padding: space.md },
  stripTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  stripEyebrow: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  stripWhen: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  join: { minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  joinText: { color: colors.onAction, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  pair: { flexDirection: 'row', gap: space.md },
  figureTile: { flex: 1, flexBasis: 0, minWidth: 0, gap: 2, backgroundColor: colors.surfaceElevated, borderRadius: radius.lg, padding: space.lg },
  figure: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 30, lineHeight: 36, fontWeight: '800', fontVariant: ['tabular-nums'] },
  figureUnit: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cardTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 15, lineHeight: 20 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  link: { color: colors.primary, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  weekTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  arrow: { width: 40, height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  circles: { flexDirection: 'row', justifyContent: 'space-between' },
  circleCell: { alignItems: 'center', gap: 6, flex: 1, flexBasis: 0, minWidth: 0 },
  circleName: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  circle: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: colors.textPrimary },
  circleToday: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.textPrimary },
  placeholder: { height: 120, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  empty: { color: colors.textMuted, fontSize: 15, textAlign: 'center', backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  rowValue: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  reaction: { backgroundColor: 'rgba(255, 107, 44, 0.12)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  seeAll: { minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  seeAllText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  tiles: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, flexBasis: 0, minWidth: 0, gap: 4, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  tileLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  tileValue: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '800' },
  tileHint: { color: colors.textMuted, fontSize: 13, lineHeight: 14 },
})
