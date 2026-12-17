import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { Segmented } from '@/components/ui'
import { useMemberships } from '@/lib/accountQueries'
import { RENEWAL_NOTICE_DAYS, caloriesOf, comparisonText, formatAmount, membershipStatus, recentNutrition, recentWorkouts, shortDay, summariseMonth, weekDays } from '@/lib/homeData'
import { useTodayWorkout } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import { useIntake, useMealPhotos, useMeasurements, useMonthlyRecords } from '@/lib/trackingQueries'
import { useNutritionPlan } from '@/lib/queries'
import { upper } from '@/lib/text'
import { shortDate } from '@/lib/workout'
import { targetsOf } from '@/types/nutrition'

/**
 * The cards under Ana Menü's tiles, ported from the website's home (s2000Coaching → MemberHomePage): today's workout and
 * calories, the week's circles, the last records and the last thirty days. They only read what the member entered.
 */

function Panel({ title, caption, children }: { title: string; caption?: string; children: React.ReactNode }) {
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{upper(title)}</Text>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      {children}
    </View>
  )
}

function ActionLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} hitSlop={8}>
      <Text style={styles.link}>{upper(label)} →</Text>
    </Pressable>
  )
}

/** One line, only when the package ends within two weeks or has ended. No payment link: nothing is sold in the app. */
export function RenewalNotice() {
  const current = useMemberships().data?.[0]
  if (!current || current.daysLeft > RENEWAL_NOTICE_DAYS) return null
  const expired = current.daysLeft < 0
  return (
    <View style={[styles.notice, expired ? styles.noticeError : styles.noticeWarn]}>
      <Text style={[styles.noticeText, { color: expired ? colors.error : colors.warning }]}>{membershipStatus(current)}</Text>
    </View>
  )
}

/** "Bugünün antrenmanı" and "Bugünün kalorisi", then the week's seven circles. */
export function TodayCards() {
  const today = useTodayWorkout()
  const nutrition = useNutritionPlan().data ?? null
  const intakes = useIntake().data ?? []
  const todaysLog = today.logs.find((log) => log.performedOn === today.today)
  const todaysIntake = intakes.find((row) => row.consumedOn === today.today)
  const kind = todaysIntake?.dayType ?? (todaysLog ? 'ANTRENMAN' : null)
  const target = nutrition && kind ? targetsOf(nutrition, kind === 'DINLENME' ? 'REST' : 'TRAINING').calories : null
  const eaten = todaysIntake ? caloriesOf(todaysIntake) : null
  const goToWorkout = () => (today.day ? router.push({ pathname: '/kayit/[dayId]', params: { dayId: today.day.id, tarih: today.today } }) : router.push('/uye/planlar'))
  const goToNutrition = () => router.push('/uye/planlar')
  const targetText = (calories: number | null) => (calories === null ? 'belirlenmedi' : `${formatAmount(calories)} kcal`)

  return (
    <>
      <Panel title="Bugünün antrenmanı">
        {!today.plan ? (
          <Text style={styles.body}>Koçun antrenman planını hazırlıyor; hazır olunca burada görünür.</Text>
        ) : todaysLog ? (
          <Text style={[styles.body, { color: colors.success, fontWeight: '800' }]}>✓ {todaysLog.dayName} kaydedildi</Text>
        ) : (
          <>
            <Text style={styles.body}>
              Bugün için kayıt yok{today.day ? ' · sıradaki gün: ' : ''}
              {today.day ? <Text style={styles.strong}>{today.day.name}</Text> : null}
            </Text>
            <ActionLink label="Antrenmanı gir" onPress={goToWorkout} />
          </>
        )}
      </Panel>

      <Panel title="Bugünün kalorisi">
        {!nutrition ? (
          <>
            <Text style={styles.body}>Koçun beslenme planını hazırlıyor.</Text>
            <ActionLink label="Bu arada yediklerini yazmaya başla" onPress={goToNutrition} />
          </>
        ) : !kind ? (
          <>
            <Text style={styles.body}>
              Antrenman günü <Text style={styles.strong}>{targetText(targetsOf(nutrition, 'TRAINING').calories)}</Text> · dinlenme günü{' '}
              <Text style={styles.strong}>{targetText(targetsOf(nutrition, 'REST').calories)}</Text>
            </Text>
            <ActionLink label="Bugünü gir" onPress={goToNutrition} />
          </>
        ) : (
          <>
            <Text style={styles.body}>
              {kind === 'DINLENME' ? 'Dinlenme' : 'Antrenman'} günü hedefi: <Text style={styles.strong}>{targetText(target)}</Text>
            </Text>
            {target !== null && eaten !== null ? (
              <Text style={[styles.body, { fontWeight: '800', color: target - eaten >= 0 ? colors.success : colors.warning }]}>
                {target - eaten >= 0 ? `Hedefe kalan: ${formatAmount(target - eaten)} kcal` : `Hedefi ${formatAmount(eaten - target)} kcal aştın`}
              </Text>
            ) : (
              <ActionLink label="Bugünü gir" onPress={goToNutrition} />
            )}
          </>
        )}
      </Panel>

      <WeekTracker trainedDates={new Set(today.logs.map((log) => log.performedOn))} today={today.today} />
    </>
  )
}

/** Seven circles, Monday to Sunday: an orange tick means a workout was logged that day. */
function WeekTracker({ trainedDates, today }: { trainedDates: ReadonlySet<string>; today: string }) {
  const [weeksBack, setWeeksBack] = useState(0)
  const days = weekDays(trainedDates, today, weeksBack)
  const done = days.filter((day) => day.trained).length
  return (
    <View style={styles.panel}>
      <View style={styles.weekHead}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
          <Text style={styles.panelTitle}>{upper('Bu haftaki antrenmanlar')}</Text>
          <Text style={styles.caption}>
            {shortDate(days[0].date)} – {shortDate(days[6].date)} · {done} gün antrenman
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Önceki hafta" onPress={() => setWeeksBack((n) => n + 1)} style={styles.arrow}>
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Sonraki hafta" disabled={weeksBack === 0} onPress={() => setWeeksBack((n) => n - 1)} style={[styles.arrow, weeksBack === 0 && { opacity: 0.3 }]}>
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>
      <View style={styles.week}>
        {days.map((day) => (
          <View key={day.date} style={styles.dayCol}>
            <Text style={styles.dayName}>{day.name}</Text>
            <View
              accessibilityLabel={`${day.name} ${day.trained ? 'antrenman yapıldı' : day.future ? 'henüz gelmedi' : 'antrenman yok'}`}
              style={[
                styles.circle,
                day.trained ? styles.circleDone : day.future ? styles.circleFuture : styles.circleEmpty,
                day.today && { borderColor: colors.primary },
              ]}
            >
              {day.trained ? <Text style={styles.tick}>✓</Text> : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}

/** "Son kayıtlarım": the last workouts and the last week's eating. */
export function RecentRecords({ today }: { today: string }) {
  const [tab, setTab] = useState<'antrenman' | 'beslenme'>('antrenman')
  const logs = useTodayWorkout().logs
  const intakes = useIntake().data ?? []
  const meals = useMealPhotos().data ?? []
  const workouts = recentWorkouts(logs)
  const nutrition = recentNutrition(today, intakes, meals.map((photo) => photo.eatenOn))
  return (
    <Panel title="Son kayıtlarım" caption="Girdiklerin burada; tamamı Planlarım'da, Geçmiş verilerim'de.">
      <Segmented
        options={[
          { value: 'antrenman', label: 'Antrenman' },
          { value: 'beslenme', label: 'Beslenme' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'antrenman' ? (
        workouts.length === 0 ? (
          <Text style={styles.empty}>Henüz antrenman kaydın yok. Antrenmanını bitirince tekrar ve kilolarını gir; burada görünür.</Text>
        ) : (
          workouts.map((row) => (
            <View key={row.id} style={styles.row}>
              <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>{row.dayName}</Text>
                <Text style={styles.caption}>
                  {shortDay(row.date)} · {row.exercises} hareket · {row.sets} set
                </Text>
              </View>
              {row.reaction ? <Text accessibilityLabel={`Koçunun tepkisi: ${row.reaction}`}>{row.reaction}</Text> : null}
            </View>
          ))
        )
      ) : nutrition.length === 0 ? (
        <Text style={styles.empty}>Son 7 günde beslenme kaydın yok. Öğünlerinin fotoğrafını ya da günün kalorisini gir; burada görünür.</Text>
      ) : (
        nutrition.map((row) => (
          <View key={row.date} style={styles.row}>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
              <Text style={styles.rowTitle}>{shortDay(row.date)}</Text>
              <Text style={styles.caption}>
                {[row.waterLiters != null ? `${formatAmount(row.waterLiters)} L su` : null, row.meals > 0 ? `${row.meals} öğün fotoğrafı` : null].filter(Boolean).join(' · ') || 'Yalnızca kalori'}
              </Text>
            </View>
            <Text style={styles.rowTitle}>{row.calories != null ? `${formatAmount(row.calories)} kcal` : 'kalori yok'}</Text>
          </View>
        ))
      )}
      <Pressable accessibilityRole="button" onPress={() => router.push(tab === 'antrenman' ? '/gecmis/antrenman' : '/uye/planlar')} style={styles.seeAll}>
        <Text style={styles.seeAllText}>
          {upper(tab === 'antrenman' ? (workouts.length ? 'Tüm antrenmanlarım' : 'Antrenman gir') : nutrition.length ? 'Tüm beslenme kayıtlarım' : 'Beslenme gir')} →
        </Text>
      </Pressable>
    </Panel>
  )
}

/** "Son 30 gün": days trained against the thirty before, active weeks and the weight's change. */
export function MonthSummary({ today }: { today: string }) {
  const logs = useTodayWorkout().logs
  const records = useMonthlyRecords().data
  const measurements = useMeasurements().data
  if (!measurements) return null
  const summary = summariseMonth(logs.map((log) => log.performedOn), today)
  const delta = summary.workoutDays - summary.previousWorkoutDays
  // Weight comes from the body tables (up to four a month): the change is from the latest to the one before.
  const weights = (records ?? []).filter((record) => record.weightKg !== null).map((record) => Number(record.weightKg))
  const latest = weights[0]
  const change = weights.length >= 2 ? Math.round((weights[0] - weights[1]) * 10) / 10 : null
  const changeText = change === null ? null : `${change > 0 ? '+' : ''}${formatAmount(change)} kg`
  return (
    <Panel title="Son 30 gün">
      <View style={styles.tiles}>
        <Stat label="Antrenman" value={`${summary.workoutDays} gün`} hint={summary.workoutDays > 0 || summary.previousWorkoutDays > 0 ? comparisonText(delta) : undefined} />
        <Stat label="Aktif hafta" value={`${summary.activeWeeks} / 4`} hint="en az bir antrenman" />
        <Stat
          label="Kilo"
          value={changeText ?? (latest !== undefined ? `${formatAmount(latest)} kg` : '—')}
          hint={changeText ? 'önceki kayda göre' : latest !== undefined ? 'son kayıt' : 'ölçü kaydı gerekir'}
        />
      </View>
      {summary.workoutDays === 0 ? (
        <Text style={styles.empty}>Son 30 günde antrenman kaydı yok. Küçük başla: bugünkü antrenmanını gir; koçun görüp ona göre ayarlasın.</Text>
      ) : null}
    </Panel>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{upper(label)}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.lg, gap: space.sm },
  panelTitle: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  caption: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  body: { color: colors.textPrimary, fontSize: 15, lineHeight: 21 },
  strong: { fontWeight: '800' },
  link: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  empty: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center', backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  rowTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  seeAll: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  seeAllText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  notice: { borderRadius: radius.md, borderWidth: 1, padding: space.md },
  noticeWarn: { borderColor: 'rgba(255, 176, 32, 0.4)', backgroundColor: 'rgba(255, 176, 32, 0.1)' },
  noticeError: { borderColor: 'rgba(255, 90, 90, 0.4)', backgroundColor: 'rgba(255, 90, 90, 0.1)' },
  noticeText: { fontSize: 13, lineHeight: 18 },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  arrow: { width: 40, height: 40, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: colors.textSecondary, fontSize: 20 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  dayCol: { alignItems: 'center', gap: 6, flex: 1, flexBasis: 0, minWidth: 0 },
  dayName: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  circle: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  circleDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  circleEmpty: { borderColor: colors.borderStrong },
  circleFuture: { borderColor: colors.border, borderStyle: 'dashed' },
  tick: { color: colors.canvas, fontSize: 15, fontWeight: '900' },
  tiles: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: space.md, gap: 2 },
  statLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  statValue: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  statHint: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
})
