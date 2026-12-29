import Svg, { Circle, Path, Rect } from 'react-native-svg'

/**
 * The website's line icons (s2000Coaching → frontend/src/components/ui/icons.tsx): 24×24, round ends, drawn in the
 * colour they are given. The ones the site does not have (minus, share, microphone…) are drawn the same way.
 */
type Part =
  | { d: string; fill?: boolean }
  | { circle: [cx: number, cy: number, r: number]; fill?: boolean }
  | { rect: [x: number, y: number, width: number, height: number, rx: number]; fill?: boolean }

interface Glyph {
  /** Stroke width; the site's navigation icons use 2, its small action icons 1.8. */
  width?: number
  /** Solid shapes (play, stop…) rather than lines. */
  solid?: boolean
  parts: Part[]
}

const GLYPHS = {
  home: { parts: [{ d: 'M3 10.5 12 3l9 7.5' }, { d: 'M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5' }] },
  dumbbell: { parts: [{ d: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10' }] },
  chart: { parts: [{ d: 'M4 20V4' }, { d: 'M4 20h16' }, { d: 'M8 16v-4M12 16V8M16 16v-6' }] },
  pulse: { width: 1.8, parts: [{ d: 'M3 12h4l2-5 4 10 2-5h6' }] },
  camera: {
    parts: [{ d: 'M4 8.5h2.6l1.3-2h8.2l1.3 2H20a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z' }, { circle: [12, 13.5, 3.2] }],
  },
  history: { parts: [{ d: 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1' }, { d: 'M3 4v4h4' }, { d: 'M12 7.5V12l3 1.8' }] },
  chat: { parts: [{ d: 'M20 12c0 3.9-3.6 7-8 7a9 9 0 0 1-2.6-.4L5 20l1.2-3.3A6.6 6.6 0 0 1 4 12c0-3.9 3.6-7 8-7s8 3.1 8 7Z' }] },
  user: { parts: [{ circle: [12, 8, 3.5] }, { d: 'M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5' }] },
  users: { parts: [{ circle: [9, 8, 3.2] }, { d: 'M3 19c0-3 2.7-5 6-5s6 2 6 5' }, { d: 'M16 5.5a3.2 3.2 0 0 1 0 6.3M17.5 14.5c2.1.6 3.5 2.2 3.5 4.5' }] },
  clipboard: { parts: [{ rect: [5, 5, 14, 16, 2] }, { d: 'M9 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.5H9V5Z' }, { d: 'M9 11h6M9 15h4' }] },
  settings: {
    parts: [{ circle: [12, 12, 3] }, { d: 'M12 3.5v2M12 18.5v2M20.5 12h-2M5.5 12h-2M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4M17.7 17.7l-1.4-1.4M7.7 7.7 6.3 6.3' }],
  },
  globe: {
    width: 1.8,
    parts: [{ circle: [12, 12, 8.5] }, { d: 'M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5Z' }],
  },
  apple: {
    parts: [
      { d: 'M12 8c-1.5-1.5-4-1.8-5.5-.3C5 9.2 5 12.5 6.5 15.5 7.6 17.7 9 20 10.8 20c.9 0 1.3-.5 2.2-.5s1.3.5 2.2.5c1.8 0 3.2-2.3 4.3-4.5 1.5-3 1.5-6.3 0-7.8C18 6.2 15.5 6.5 14 8' },
      { d: 'M12 8V5m0 0c0-1.1.9-2 2-2' },
    ],
  },
  arrowLeft: { parts: [{ d: 'M19 12H5M11 6l-6 6 6 6' }] },
  arrowRight: { width: 1.8, parts: [{ d: 'M5 12h14M13 6l6 6-6 6' }] },
  bell: { width: 1.8, parts: [{ d: 'M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15L18 15.5Z' }, { d: 'M10 18a2 2 0 0 0 4 0' }] },
  shield: { width: 1.8, parts: [{ d: 'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z' }, { d: 'M9 12l2 2 4-4' }] },
  clock: { width: 1.8, parts: [{ circle: [12, 12, 8.5] }, { d: 'M12 7.5V12l3 2' }] },
  alarm: { width: 1.8, parts: [{ circle: [12, 13, 7.5] }, { d: 'M12 9.5V13l2.5 1.5' }, { d: 'M5 4 3 6M19 4l2 2' }] },
  calendar: { width: 1.8, parts: [{ rect: [3.5, 5, 17, 15.5, 2] }, { d: 'M3.5 10h17M8 3v4M16 3v4' }] },
  calculator: {
    width: 1.8,
    parts: [
      { rect: [5, 3, 14, 18, 2] },
      { d: 'M8.5 7h7' },
      { circle: [9, 12, 1], fill: true },
      { circle: [12, 12, 1], fill: true },
      { circle: [15, 12, 1], fill: true },
      { circle: [9, 16, 1], fill: true },
      { circle: [12, 16, 1], fill: true },
      { circle: [15, 16, 1], fill: true },
    ],
  },
  trash: { width: 1.8, parts: [{ d: 'M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-9 0 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12' }] },
  plus: { width: 1.8, parts: [{ d: 'M12 5v14M5 12h14' }] },
  minus: { width: 1.8, parts: [{ d: 'M5 12h14' }] },
  plusCircle: { width: 1.8, parts: [{ circle: [12, 12, 8.5] }, { d: 'M12 8.5v7M8.5 12h7' }] },
  pencil: {
    width: 1.8,
    parts: [{ d: 'M4 20l.9-3.9a2 2 0 0 1 .53-.96l10.1-10.1a1.6 1.6 0 0 1 2.26 0l1.17 1.17a1.6 1.6 0 0 1 0 2.26l-10.1 10.1a2 2 0 0 1-.96.53L4 20Z' }],
  },
  close: { width: 1.8, parts: [{ d: 'M6 6l12 12M18 6L6 18' }] },
  check: { width: 2.2, parts: [{ d: 'M5 12.5l4.5 4.5L19 7.5' }] },
  chevronDown: { width: 1.8, parts: [{ d: 'M6 9l6 6 6-6' }] },
  chevronUp: { width: 1.8, parts: [{ d: 'M6 15l6-6 6 6' }] },
  chevronRight: { width: 1.8, parts: [{ d: 'M9 6l6 6-6 6' }] },
  download: { width: 1.8, parts: [{ d: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14' }] },
  share: { width: 1.8, parts: [{ d: 'M12 3v12M8 7l4-4 4 4' }, { d: 'M7 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1' }] },
  document: { width: 1.8, parts: [{ d: 'M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z' }, { d: 'M14 3v5h5M9 13h6M9 17h4' }] },
  copy: { width: 1.8, parts: [{ rect: [8, 8, 12, 12, 2] }, { d: 'M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3' }] },
  megaphone: { width: 1.8, parts: [{ d: 'M4 10v4a1 1 0 0 0 1 1h2l7 4V5L7 9H5a1 1 0 0 0-1 1Z' }, { d: 'M17.5 9a4 4 0 0 1 0 6M8 15l1 5' }] },
  key: { width: 1.8, parts: [{ circle: [8, 15.5, 4] }, { d: 'M10.9 12.6 19 4.5m-3 3 2.5 2.5M13.5 10l2 2' }] },
  link: { width: 1.8, parts: [{ d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1' }, { d: 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1' }] },
  image: { width: 1.8, parts: [{ rect: [3, 4, 18, 16, 2] }, { circle: [8.5, 9.5, 1.5] }, { d: 'M21 16l-5-5-9 9' }] },
  mic: { width: 1.8, parts: [{ rect: [9, 3, 6, 11, 3] }, { d: 'M5 11a7 7 0 0 0 14 0M12 18v3' }] },
  trendingUp: { width: 1.8, parts: [{ d: 'M3 17l6-6 4 4 8-8' }, { d: 'M15 7h6v6' }] },
  repeat: { width: 1.8, parts: [{ d: 'M17 2l4 4-4 4' }, { d: 'M3 11V9a3 3 0 0 1 3-3h15' }, { d: 'M7 22l-4-4 4-4' }, { d: 'M21 13v2a3 3 0 0 1-3 3H3' }] },
  eyeOff: { width: 1.8, parts: [{ d: 'M4 4l16 16' }, { d: 'M9.6 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.3 7.6A16.600 16.600 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-.9' }, { d: 'M9.900 9.900a3 3 0 0 0 4.200 4.200' }] },
  eye: { width: 1.8, parts: [{ d: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z' }, { circle: [12, 12, 3] }] },
  play: { solid: true, parts: [{ d: 'M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z' }] },
  pause: { solid: true, parts: [{ rect: [6.5, 5, 4, 14, 1] }, { rect: [13.5, 5, 4, 14, 1] }] },
  stop: { solid: true, parts: [{ rect: [6, 6, 12, 12, 2] }] },
  more: { solid: true, parts: [{ circle: [6, 12, 1.6] }, { circle: [12, 12, 1.6] }, { circle: [18, 12, 1.6] }] },
} satisfies Record<string, Glyph>

export type IconName = keyof typeof GLYPHS

export interface IconProps {
  name: IconName
  color: string
  size?: number
}

export function Icon({ name, color, size = 20 }: IconProps) {
  const glyph: Glyph = GLYPHS[name]
  const line = { stroke: color, strokeWidth: glyph.width ?? 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {glyph.parts.map((part, index) => {
        const paint = glyph.solid || part.fill ? { fill: color } : line
        if ('d' in part) return <Path key={index} d={part.d} {...paint} />
        if ('circle' in part) {
          const [cx, cy, r] = part.circle
          return <Circle key={index} cx={cx} cy={cy} r={r} {...paint} />
        }
        const [x, y, width, height, rx] = part.rect
        return <Rect key={index} x={x} y={y} width={width} height={height} rx={rx} {...paint} />
      })}
    </Svg>
  )
}
