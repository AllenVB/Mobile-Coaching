import { StyleSheet } from 'react-native'

import { Text } from '@/components/Text'
import { percentLabel, type LiftChange, type LiftState } from '@/lib/strength'
import { colors } from '@/lib/theme'

/** "About the same": a grey dark enough beside the red to be told apart without colour vision, light enough to see. */
const SAME = '#6b605a'

/** Always the sign with the colour, so nobody has to tell red from green. */
export const STATE_SIGN: Record<LiftState, string> = { up: '▲', flat: '●', down: '▼', new: '＋', stopped: '–' }
export const STATE_COLOR: Record<LiftState, string> = { up: colors.success, flat: SAME, down: colors.error, new: colors.textMuted, stopped: colors.textMuted }
const WORDS = { new: 'yeni', stopped: 'yapılmıyor' } as const

export function ChangeMark({ change }: { change: LiftChange }) {
  const { state, percent } = change
  return (
    <Text style={styles.text}>
      <Text style={{ color: STATE_COLOR[state] }}>{STATE_SIGN[state]}</Text> {percent !== null ? percentLabel(percent) : state === 'new' ? WORDS.new : WORDS.stopped}
    </Text>
  )
}

const styles = StyleSheet.create({ text: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' } })
