import Svg, { G, Rect } from 'react-native-svg'

import { colors } from '@/lib/theme'

/** One dumbbell lying flat in a 1024 box; the drawing turns it 45°. The app icon in `assets/` has the same shape. */
const PARTS: [x: number, y: number, width: number, height: number, rx: number][] = [
  [330, 470, 364, 84, 10],
  [140, 452, 64, 120, 24],
  [820, 452, 64, 120, 24],
  [186, 384, 88, 256, 34],
  [750, 384, 88, 256, 34],
  [258, 322, 112, 380, 42],
  [654, 322, 112, 380, 42],
]

/** The KoçHub mark: a diagonal dumbbell, orange with black lines. On the start-up screen it matches the splash image. */
export function Logo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="118 118 788 788">
      <LogoShape />
    </Svg>
  )
}

/** The mark alone, for a drawing of its own (the share card). */
export function LogoShape() {
  return (
    <G transform="rotate(-45 512 512)" fill={colors.action} stroke={colors.textPrimary} strokeWidth={22}>
      {PARTS.map(([x, y, width, height, rx]) => (
        <Rect key={x} x={x} y={y} width={width} height={height} rx={rx} />
      ))}
    </G>
  )
}
