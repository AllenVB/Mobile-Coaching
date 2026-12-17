/** The website's dark palette (s2000Coaching → frontend/src/index.css), so the app and the site feel like one brand. */
export const colors = {
  canvas: '#0a0807',
  surface: '#141010',
  surfaceElevated: '#1b1615',
  surfaceHigh: '#241d1b',
  border: 'rgba(255, 237, 226, 0.09)',
  borderStrong: 'rgba(255, 237, 226, 0.2)',
  primary: '#ff6b2c',
  primaryDeep: '#d4441a',
  /** The orange as a faint wash behind icons and selected chips. */
  primarySoft: 'rgba(255, 107, 44, 0.12)',
  textPrimary: '#faf4ee',
  textSecondary: '#b9a99e',
  textMuted: '#938379',
  success: '#3ddc84',
  error: '#ff5a5a',
  warning: '#ffb020',
} as const

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const
