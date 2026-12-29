import { useEffect, useState } from 'react'
import { AppState, Pressable, StyleSheet, Vibration, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { cancelRestEnd, hideRestFromLockScreen, scheduleRestEnd, showRestOnLockScreen } from '@/lib/phone'
import { phoneStore } from '@/lib/phoneStore'
import { REST_LENGTHS, clockText, parseRestSeconds, restProgress, secondsLeft } from '@/lib/restTimer'
import { colors, radius, space } from '@/lib/theme'

const LENGTH_KEY = 's2000.restSeconds'

/** Asks a running screen's timer to start: `seconds` (null: the length picked on the chips); a new `id` each time. */
export interface RestRequest {
  id: number
  seconds: number | null
}

/**
 * A small rest timer for between sets: one row, the length picked from a few chips, a tap starts it and another
 * stops it. When it ends the phone vibrates and, locked or not, a notification says so. The log screen also starts it
 * itself when a set is ticked (`request`), with that exercise's rest.
 */
export function RestTimer({ request }: { request?: RestRequest | null }) {
  const [length, setLength] = useState(90)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  // The length of the rest running now: the picked one, or the exercise's when the log screen started it.
  const [runLength, setRunLength] = useState(90)

  useEffect(() => {
    void phoneStore.getItem(LENGTH_KEY).then((raw) => setLength(parseRestSeconds(raw)))
  }, [])

  // Redraws while running; the time left comes from the end time, so a slow tick never drifts.
  useEffect(() => {
    if (endsAt === null) return
    const tick = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(tick)
  }, [endsAt])

  const left = endsAt === null ? length : secondsLeft(endsAt, now)
  const finished = endsAt !== null && left === 0

  useEffect(() => {
    if (!finished) return
    Vibration.vibrate([0, 400, 200, 400])
    if (AppState.currentState === 'active') hideRestFromLockScreen()
  }, [finished])

  const start = (seconds = length) => {
    const at = Date.now()
    setNow(at)
    setEndsAt(at + seconds * 1000)
    setRunLength(seconds)
    void scheduleRestEnd(seconds)
    showRestOnLockScreen(seconds)
  }

  // A set ticked on the log screen: rest starts with that exercise's time, without changing the picked length.
  useEffect(() => {
    if (!request) return
    start(request.seconds ?? length)
    // Only a new request starts it; `length` changing on its own must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id])

  const stop = () => {
    setEndsAt(null)
    void cancelRestEnd()
    hideRestFromLockScreen()
  }

  const pick = (seconds: number) => {
    setLength(seconds)
    void phoneStore.setItem(LENGTH_KEY, String(seconds))
  }

  const running = endsAt !== null && !finished
  const label = finished ? 'Dinlenme bitti' : running ? 'Dinleniyorsun' : 'Dinlenme sayacı'

  return (
    <View style={[styles.bar, finished && styles.barDone]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={running ? `Dinlenme sayacını durdur, ${clockText(left)} kaldı` : `Dinlenme sayacını başlat, ${clockText(length)}`}
        onPress={running || finished ? stop : () => start()}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.8 }]}
      >
        <View style={[styles.button, running && styles.buttonRunning]}>
          <Icon name={running ? 'stop' : finished ? 'check' : 'play'} size={16} color={running ? colors.textPrimary : colors.canvas} />
        </View>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
          <Text style={styles.label} numberOfLines={1}>{label}</Text>
          {running ? (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${restProgress(endsAt, now, runLength) * 100}%` }]} />
            </View>
          ) : null}
        </View>
        <Text style={[styles.clock, finished && { color: colors.primary }]}>{clockText(left)}</Text>
      </Pressable>

      {running || finished ? null : (
        <View style={styles.chips}>
          {REST_LENGTHS.map((seconds) => (
            <Pressable
              key={seconds}
              accessibilityRole="button"
              accessibilityState={{ selected: seconds === length }}
              accessibilityLabel={`${seconds} saniye`}
              onPress={() => pick(seconds)}
              hitSlop={4}
              style={[styles.chip, seconds === length && styles.chipOn]}
            >
              <Text style={[styles.chipText, seconds === length && styles.chipTextOn]}>{seconds}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingVertical: space.sm, paddingHorizontal: space.sm },
  barDone: { borderColor: colors.primary },
  main: { flex: 1, flexBasis: 0, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  buttonRunning: { backgroundColor: colors.surfaceHigh },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  clock: { color: colors.textPrimary, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary },
  chips: { flexDirection: 'row', gap: 4 },
  chip: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh },
  chipOn: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  chipTextOn: { color: colors.primary },
})
