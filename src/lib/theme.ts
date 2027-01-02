/**
 * The website's palette (s2000Coaching → frontend/src/index.css): white paper, black ink, one grey for boxes, thin lines.
 * The bright orange is only ever a fill (`action`) with a dark label; as text it is the darker `primary`.
 * `theme.test.ts` keeps every text colour readable on every surface.
 */
export const colors = {
  canvas: '#ffffff',
  surface: '#ffffff',
  surfaceElevated: '#f5f5f5',
  surfaceHigh: '#ebebeb',
  /** Lines between rows. */
  border: '#e2e2e2',
  /** The edge of a box. */
  outline: '#e2e2e2',
  borderStrong: '#c9c9c9',
  /** The fill of a main button, and the label on it. */
  action: '#ff6b2c',
  onAction: '#111111',
  /** The orange as text and small marks. */
  primary: '#b93a06',
  primaryDeep: '#8f2b00',
  /** The orange as a faint wash behind icons and highlighted boxes. */
  primarySoft: 'rgba(255, 107, 44, 0.1)',
  textPrimary: '#111111',
  textSecondary: '#444444',
  textMuted: '#5f5f5f',
  success: '#136f38',
  error: '#b42318',
  warning: '#8a5200',
} as const

export const radius = { sm: 8, md: 10, lg: 14, pill: 999 } as const

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const
