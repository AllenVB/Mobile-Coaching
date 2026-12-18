/**
 * The website's two typefaces (s2000Coaching → frontend/src/index.css): Bricolage Grotesque for headings and big
 * figures (`font-display`), Plus Jakarta Sans for everything else. React Native chooses a font file by its family
 * name and ignores fontWeight for custom fonts on Android, so each style's weight is turned into the file of that
 * weight here. A style asks for the heading face with `fontFamily: DISPLAY`.
 */
export const DISPLAY = 'display'

type Weight = 400 | 500 | 600 | 700 | 800

const SUFFIX: Record<Weight, string> = {
  400: '400Regular',
  500: '500Medium',
  600: '600SemiBold',
  700: '700Bold',
  800: '800ExtraBold',
}

/** "bold" → 700, "900" → 800 (the heaviest file loaded), "300" → 400 (the lightest), nothing → 400. */
export function weightOf(fontWeight: string | number | undefined | null): Weight {
  if (fontWeight === undefined || fontWeight === null || fontWeight === 'normal') return 400
  if (fontWeight === 'bold') return 700
  const value = typeof fontWeight === 'number' ? fontWeight : Number.parseInt(fontWeight, 10)
  if (Number.isNaN(value)) return 400
  return Math.min(800, Math.max(400, Math.round(value / 100) * 100)) as Weight
}

export interface FontStyleIn {
  fontFamily?: string
  fontWeight?: string | number | null
  fontStyle?: string
}

export interface FontStyleOut {
  fontFamily: string
  fontWeight: 'normal'
  fontStyle?: 'normal'
}

/**
 * The font file for a text style, or null when the style already names a family of its own (left as it is). The
 * weight and the slant are carried by the file, so both go back to normal: a bold over a bold file is drawn twice as
 * heavy on Android, and a slant over an italic file leans twice on iOS.
 */
export function fontOf(style: FontStyleIn): FontStyleOut | null {
  if (style.fontFamily && style.fontFamily !== DISPLAY) return null
  const suffix = SUFFIX[weightOf(style.fontWeight)]
  if (style.fontFamily === DISPLAY) return { fontFamily: `BricolageGrotesque_${suffix}`, fontWeight: 'normal' }
  if (style.fontStyle === 'italic') return { fontFamily: `PlusJakartaSans_${suffix}_Italic`, fontWeight: 'normal', fontStyle: 'normal' }
  return { fontFamily: `PlusJakartaSans_${suffix}`, fontWeight: 'normal' }
}

/** The heading file for navigation headers, which take a family name rather than a style. */
export const HEADER_FONT = 'BricolageGrotesque_700Bold'
