import { colors } from '@/lib/theme'
import type { SetType } from '@/types/training'

/**
 * How hard a set is, as a shade of the brand orange: warm-up and feel sets pale, working sets the plain orange,
 * failure and drop sets deep. Back-off sets are working sets at a lighter load, so they share the working shade.
 */
export type SetTone = 'soft' | 'work' | 'hard'

export function setToneOf(type: SetType | null | undefined): SetTone {
  switch (type) {
    case 'ISINMA':
    case 'HISSETME':
      return 'soft'
    case 'TUKENIS':
    case 'DROP':
      return 'hard'
    default:
      return 'work'
  }
}

/** On the app's screens. The deep shade is a filled pill with white text, so it stays readable. */
export const SET_TONE_COLORS: Record<SetTone, { fg: string; bg: string; border: string }> = {
  soft: { fg: colors.textMuted, bg: colors.surfaceElevated, border: colors.border },
  work: { fg: colors.primary, bg: 'rgba(255, 107, 44, 0.1)', border: 'rgba(185, 58, 6, 0.4)' },
  hard: { fg: '#ffffff', bg: '#c2380e', border: '#c2380e' },
}

/** On paper (the plan PDF). */
export const SET_TONE_PAPER: Record<SetTone, { fg: string; bg: string }> = {
  soft: { fg: '#b8714d', bg: '#fff3ec' },
  work: { fg: '#d9531c', bg: '#ffe2d2' },
  hard: { fg: '#ffffff', bg: '#c2380e' },
}
