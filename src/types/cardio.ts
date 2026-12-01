export type CardioIntensity = 'HAFIF' | 'ORTA' | 'YUKSEK'

export interface CardioSession {
  id: string | null
  dayLabel: string | null
  activity: string
  durationMinutes: number | null
  intensity: CardioIntensity | null
  target: string | null
  note: string | null
}

export interface CardioPlan {
  id: string
  memberId: string | null
  name: string
  note: string | null
  active: boolean
  template: boolean
  sessions: CardioSession[]
  createdAt: string
  updatedAt: string
}

export const INTENSITY_LABELS: Record<CardioIntensity, string> = { HAFIF: 'Hafif', ORTA: 'Orta', YUKSEK: 'Yüksek' }

export const DAY_SUGGESTIONS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar', 'Her gün', 'Antrenman sonrası']

export const ACTIVITY_SUGGESTIONS = [
  'Yürüyüş',
  'Eğimli yürüyüş',
  'Koşu',
  'Bisiklet',
  'Bisiklet interval',
  'Eliptik',
  'Kürek',
  'Yüzme',
  'Merdiven',
  'İp atlama',
]

export const MAX_CARDIO_SESSIONS = 21

/** "30 dk · Orta · Konuşabileceğin tempo" */
export function describeSession(session: CardioSession): string {
  return [
    session.durationMinutes ? `${session.durationMinutes} dk` : null,
    session.intensity ? INTENSITY_LABELS[session.intensity] : null,
    session.target,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Minutes a week, counting each session once ("Her gün" is not multiplied: it is what was written). */
export function weeklyMinutes(plan: CardioPlan): number {
  return plan.sessions.reduce((total, session) => total + (session.durationMinutes ?? 0), 0)
}
