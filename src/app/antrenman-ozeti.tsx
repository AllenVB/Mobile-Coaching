import { Redirect, router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type Svg from 'react-native-svg'

import { ShareCard } from '@/components/ShareCard'
import { StreakCard } from '@/components/StreakCard'
import { Text } from '@/components/Text'
import { Button, Card, ErrorText } from '@/components/ui'
import { DISPLAY } from '@/lib/fonts'
import { maybeAskForRating } from '@/lib/rating'
import { EXPORT_WIDTH, shareDrawing } from '@/lib/shareImage'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { dateLabel, kgText, todayIso } from '@/lib/workout'
import { lastResult, liftChangeText, minutesText, type LiftResult, type WorkoutResult } from '@/lib/workoutResult'

/** Long enough for the summary to be read first. */
const ASK_AFTER_MS = 2500

/** What "Antrenmanı bitir" opens: how long it took, the records, the difference from last time and the streak. */
export default function WorkoutSummary() {
  const [result] = useState(lastResult)
  if (!result) return <Redirect href="/gecmis/antrenman" />
  return <Summary result={result} />
}

function Summary({ result }: { result: WorkoutResult }) {
  const insets = useSafeAreaInsets()
  const [sharing, setSharing] = useState(false)
  const records = result.lifts.filter((lift) => lift.record)

  // The rating question comes on its own, unless the member has gone on to share or left.
  useEffect(() => {
    if (sharing) return
    const timer = setTimeout(() => void maybeAskForRating(result), ASK_AFTER_MS)
    return () => clearTimeout(timer)
  }, [result, sharing])

  const figures = [
    ...(result.minutes !== null ? [{ value: minutesText(result.minutes), label: 'Süre' }] : []),
    { value: String(result.doneSets), label: 'Set' },
    ...(result.volumeKg > 0 ? [{ value: kgText(result.volumeKg), label: 'kg hacim' }] : []),
  ]

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
      <View style={{ gap: 2 }}>
        <Text style={styles.kicker}>{upper('Antrenman tamam')}</Text>
        <Text style={styles.title}>{result.dayName}</Text>
        <Text style={styles.muted}>{dateLabel(result.date, todayIso())}</Text>
      </View>
      {result.queued ? <Text style={styles.queued}>İnternet yok: antrenmanın telefonda saklandı, bağlantı gelince kendiliğinden gönderilecek.</Text> : null}

      <View style={styles.figures}>
        {figures.map((figure) => (
          <View key={figure.label} style={styles.figure}>
            <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
              {figure.value}
            </Text>
            <Text style={styles.label}>{figure.label}</Text>
          </View>
        ))}
      </View>
      {result.minutes !== null ? <Text style={styles.hint}>Süre ilk setten son sete kadar.</Text> : null}

      {records.length > 0 ? (
        <Card style={styles.records}>
          <Text style={styles.recordTitle}>★ {records.length === 1 ? 'Yeni rekor' : `${records.length} yeni rekor`}</Text>
          {records.map((lift) => (
            <LiftRow key={lift.name} lift={lift} />
          ))}
        </Card>
      ) : null}

      <StreakCard streak={result.streak} />

      {result.lifts.length > 0 ? (
        <Card style={{ gap: space.md }}>
          <View style={{ gap: 2 }}>
            <Text style={styles.cardTitle}>{upper('Geçen sefere göre')}</Text>
            {result.volumeChange ? <Text style={styles.muted}>{result.volumeChange}</Text> : null}
          </View>
          {result.lifts.map((lift) => (
            <LiftRow key={lift.name} lift={lift} compare />
          ))}
          <Text style={styles.hint}>Her hareketin en güçlü seti; fark tahmini 1RM üzerinden.</Text>
        </Card>
      ) : null}

      <Button label="Hikâyende paylaş" onPress={() => setSharing(true)} />
      <Button label="Tamam" variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/uye'))} />
      <Button label="Geçmiş antrenmanlarım" variant="ghost" onPress={() => router.replace('/gecmis/antrenman')} />
      {sharing ? <ShareSheet result={result} onClose={() => setSharing(false)} /> : null}
    </ScrollView>
  )
}

function LiftRow({ lift, compare = false }: { lift: LiftResult; compare?: boolean }) {
  const better = lift.changeKg !== null && lift.changeKg > 0
  return (
    <View style={styles.lift}>
      <Text style={styles.liftName}>{lift.name}</Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.liftSet}>
          {kgText(lift.weightKg)} kg × {lift.reps}
        </Text>
        {compare ? <Text style={[styles.change, better && { color: colors.success }]}>{liftChangeText(lift.changeKg)}</Text> : null}
      </View>
    </View>
  )
}

/** The card as it will look, and the share sheet. Nothing leaves the phone before the member picks where it goes. */
function ShareSheet({ result, onClose }: { result: WorkoutResult; onClose: () => void }) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const drawing = useRef<Svg>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const shown = Math.min(EXPORT_WIDTH, width - 2 * space.xl, ((height - insets.top - insets.bottom - 220) * 9) / 16)

  const share = async () => {
    if (!drawing.current) return
    setError(null)
    setBusy(true)
    try {
      await shareDrawing(drawing.current, 'kochub-antrenman.png')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Paylaşılamadı, tekrar dene.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {/* The one that becomes the picture, at a fixed size whatever the phone; the sheet above covers it. */}
        <View style={styles.export} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ShareCard ref={drawing} result={result} width={EXPORT_WIDTH} />
        </View>
        <View style={[styles.sheet, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.preview} accessible accessibilityRole="image" accessibilityLabel="Paylaşılacak antrenman kartı">
            <ShareCard result={result} width={shown} />
          </View>
          <Text style={styles.shareHint}>Kartta adın, kilon ya da ölçün yok.</Text>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <View style={{ alignSelf: 'stretch', gap: space.sm }}>
            <Button label="Paylaş" busy={busy} onPress={() => void share()} />
            <Button label="Kapat" variant="ghost" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg },
  kicker: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  title: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 30, lineHeight: 40, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 15 },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  queued: { color: colors.warning, fontSize: 15, lineHeight: 19 },
  figures: { flexDirection: 'row', gap: space.sm },
  figure: { flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline, borderRadius: radius.lg, padding: space.md, gap: 2 },
  value: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  records: { gap: space.md, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  recordTitle: { color: colors.primary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '800' },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  lift: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  liftName: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  liftSet: { color: colors.textPrimary, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  change: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  export: { position: 'absolute', top: 0, left: 0 },
  sheet: { ...StyleSheet.absoluteFill, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.lg },
  preview: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated },
  shareHint: { color: colors.textMuted, fontSize: 15 },
})
