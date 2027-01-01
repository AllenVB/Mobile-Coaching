import type { Ref } from 'react'
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg'

import { LogoShape } from '@/components/Logo'
import { upper } from '@/lib/text'
import { colors } from '@/lib/theme'
import { kgText } from '@/lib/workout'
import { minutesText, type WorkoutResult } from '@/lib/workoutResult'

const HEAVY = 'BricolageGrotesque_800ExtraBold'
const TEXT = 'PlusJakartaSans_600SemiBold'

/** Drawn text does not wrap or cut itself. */
const fit = (text: string, length: number) => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text)

/**
 * The finished workout as a 9:16 picture for an Instagram story. It carries only the workout: no name, weight, measure,
 * photo or note, so nothing about the member's body leaves the phone with it.
 */
export function ShareCard({ result, width, ref }: { result: WorkoutResult; width: number; ref?: Ref<Svg> }) {
  const figures = [
    ...(result.minutes !== null ? [{ value: minutesText(result.minutes), label: 'Süre' }] : []),
    { value: String(result.doneSets), label: 'Set' },
    ...(result.volumeKg > 0 ? [{ value: `${kgText(result.volumeKg)} kg`, label: 'Kaldırılan' }] : []),
    ...(result.streak.weeks > 0 ? [{ value: `${result.streak.weeks} hafta`, label: 'Seri' }] : []),
  ]
  const records = result.lifts.filter((lift) => lift.record)
  const shown = (records.length > 0 ? records : result.lifts).slice(0, 3)
  const gridBottom = 830 + Math.ceil(figures.length / 2) * 250

  return (
    <Svg ref={ref} width={width} height={(width * 16) / 9} viewBox="0 0 1080 1920">
      <Rect x={0} y={0} width={1080} height={1920} fill={colors.canvas} />
      <Circle cx={1010} cy={120} r={430} fill={colors.primary} fillOpacity={0.1} />
      <Circle cx={1010} cy={120} r={290} fill={colors.primary} fillOpacity={0.14} />
      <G transform="translate(70 210) scale(0.28)">
        <LogoShape />
      </G>
      <SvgText x={90} y={610} fill={colors.primary} fontFamily={TEXT} fontSize={44} letterSpacing={6}>
        {upper('Antrenman tamam')}
      </SvgText>
      <SvgText x={86} y={730} fill={colors.textPrimary} fontFamily={HEAVY} fontSize={104}>
        {fit(result.dayName, 17)}
      </SvgText>
      {figures.map((figure, index) => (
        <G key={figure.label} transform={`translate(${90 + (index % 2) * 470} ${830 + Math.floor(index / 2) * 250})`}>
          <SvgText x={0} y={110} fill={colors.textPrimary} fontFamily={HEAVY} fontSize={92}>
            {figure.value}
          </SvgText>
          <SvgText x={2} y={168} fill={colors.textMuted} fontFamily={TEXT} fontSize={40}>
            {figure.label}
          </SvgText>
        </G>
      ))}
      <Line x1={90} y1={gridBottom} x2={990} y2={gridBottom} stroke={colors.borderStrong} strokeWidth={3} />
      {shown.length > 0 ? (
        <SvgText x={90} y={gridBottom + 80} fill={colors.primary} fontFamily={TEXT} fontSize={40} letterSpacing={4}>
          {upper(records.length > 1 ? 'Yeni rekorlar' : records.length === 1 ? 'Yeni rekor' : 'En güçlü setler')}
        </SvgText>
      ) : null}
      {shown.map((lift, index) => (
        <G key={lift.name} transform={`translate(0 ${gridBottom + 110 + index * 78})`}>
          <SvgText x={90} y={50} fill={colors.textPrimary} fontFamily={TEXT} fontSize={44}>
            {fit(lift.name, 24)}
          </SvgText>
          <SvgText x={990} y={50} textAnchor="end" fill={colors.textPrimary} fontFamily={HEAVY} fontSize={44}>
            {`${kgText(lift.weightKg)} kg × ${lift.reps}`}
          </SvgText>
        </G>
      ))}
      <SvgText x={90} y={1800} fill={colors.textPrimary} fontFamily={HEAVY} fontSize={52}>
        KoçHub
      </SvgText>
      <SvgText x={990} y={1798} textAnchor="end" fill={colors.textMuted} fontFamily={TEXT} fontSize={38}>
        Fitness Koçluk Sistemi
      </SvgText>
    </Svg>
  )
}
