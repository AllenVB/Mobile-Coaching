/**
 * "Hesapla": the website's public calculators (s2000Coaching → frontend/src/lib/calculators.ts), here for the member
 * with their own figures filled in. Textbook formulas on what is typed; nothing is stored or sent, and every result is
 * a starting point, not a prescription.
 */

export type Sex = 'FEMALE' | 'MALE'

export interface Body {
  sex: Sex
  ageYears: number
  heightCm: number
  weightKg: number
}

/** Bounds the form accepts; the same ones the member sign-up uses for height and age. */
export const BODY_LIMITS = {
  age: { min: 14, max: 100 },
  height: { min: 100, max: 250 },
  weight: { min: 30, max: 300 },
} as const

/**
 * A typed number ("78,5" or "78.5") inside the bounds; null when empty, 'invalid' when it is not a number or is
 * outside them.
 */
export function readInRange(text: string, min: number, max: number): number | null | 'invalid' {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '') return null
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return 'invalid'
  const value = Number(trimmed)
  return value >= min && value <= max ? value : 'invalid'
}

/** Basal metabolic rate (kcal/day) by the Mifflin–St Jeor equation. */
export function basalMetabolicRate({ sex, ageYears, heightCm, weightKg }: Body): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears
  return sex === 'MALE' ? base + 5 : base - 161
}

export interface ActivityLevel {
  value: string
  label: string
  hint: string
  multiplier: number
}

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  { value: 'sedentary', label: 'Hareketsiz', hint: 'Masa başı, antrenman yok', multiplier: 1.2 },
  { value: 'light', label: 'Hafif', hint: 'Haftada 1–3 gün antrenman', multiplier: 1.375 },
  { value: 'moderate', label: 'Orta', hint: 'Haftada 3–5 gün antrenman', multiplier: 1.55 },
  { value: 'high', label: 'Çok aktif', hint: 'Haftada 6–7 gün antrenman', multiplier: 1.725 },
  { value: 'extreme', label: 'Aşırı', hint: 'Günde iki antrenman ya da ağır fiziksel iş', multiplier: 1.9 },
]

export interface Goal {
  value: string
  label: string
  hint: string
  /** Share of maintenance calories eaten: 0.85 is a 15% deficit. */
  factor: number
}

export const GOALS: Goal[] = [
  { value: 'lose', label: 'Yağ yakmak', hint: 'Yaklaşık %15 açık', factor: 0.85 },
  { value: 'maintain', label: 'Korumak', hint: 'Kiloyu korumak', factor: 1 },
  { value: 'gain', label: 'Kas kazanmak', hint: 'Yaklaşık %10 fazla', factor: 1.1 },
]

export interface CalorieEstimate {
  bmr: number
  maintenance: number
  target: number
  /** True when the goal would have put the target under the resting rate, so it was held at it. */
  heldAtBmr: boolean
}

/** Maintenance is BMR times the activity factor; the target moves it by the goal and never goes under BMR. */
export function estimateCalories(body: Body, activity: ActivityLevel, goal: Goal): CalorieEstimate {
  const bmr = basalMetabolicRate(body)
  const maintenance = bmr * activity.multiplier
  const wanted = maintenance * goal.factor
  const heldAtBmr = wanted < bmr
  return { bmr: Math.round(bmr), maintenance: Math.round(maintenance), target: Math.round(heldAtBmr ? bmr : wanted), heldAtBmr }
}

export interface BodyMassIndex {
  value: number
  category: string
  /** Weights that fall inside the "normal" band for this height. */
  healthyRangeKg: [number, number]
}

/** World Health Organization bands; they say nothing about muscle, which is why the screen says so. */
export function bodyMassIndex(heightCm: number, weightKg: number): BodyMassIndex {
  const meters = heightCm / 100
  const value = weightKg / (meters * meters)
  const category = value < 18.5 ? 'Zayıf' : value < 25 ? 'Normal' : value < 30 ? 'Fazla kilolu' : 'Obez'
  return { value, category, healthyRangeKg: [18.5 * meters * meters, 24.9 * meters * meters] }
}

/** Rep counts the one-rep-max formulas hold up for; beyond it, endurance matters as much as strength. */
export const ONE_REP_MAX_LIMITS = { reps: { min: 1, max: 12 }, weight: { min: 1, max: 700 } } as const

export interface OneRepMaxFormulas {
  epley: number
  brzycki: number
  lombardi: number
  /** The mean of the three: no single formula wins at every rep count, and the mean smooths their disagreement. */
  estimate: number
}

/**
 * The heaviest single the lifter could be expected to do from a set of `reps` with `weightKg`.
 * Epley 1985: w(1 + r/30). Brzycki 1993: w·36/(37 − r). Lombardi 1989: w·r^0.10.
 * (The workout log's records use Epley alone, as the server does: `oneRepMax.ts`.)
 */
export function oneRepMaxFormulas(weightKg: number, reps: number): OneRepMaxFormulas {
  const epley = reps === 1 ? weightKg : weightKg * (1 + reps / 30)
  const brzycki = reps === 1 ? weightKg : (weightKg * 36) / (37 - reps)
  const lombardi = reps === 1 ? weightKg : weightKg * Math.pow(reps, 0.1)
  return { epley, brzycki, lombardi, estimate: (epley + brzycki + lombardi) / 3 }
}

/** Percentages of the one-rep max people train at, and the reps each is usually good for. */
export const PERCENT_TABLE = [
  { percent: 95, reps: '1–2' },
  { percent: 90, reps: '3–4' },
  { percent: 85, reps: '5–6' },
  { percent: 80, reps: '7–8' },
  { percent: 75, reps: '9–10' },
  { percent: 70, reps: '11–12' },
  { percent: 65, reps: '13–15' },
  { percent: 60, reps: '15+' },
] as const

/** A weight rounded to what can be loaded: to the nearest 2,5 kg. */
export function plateWeight(kg: number): number {
  return Math.round(kg / 2.5) * 2.5
}

export interface ProteinGoal {
  value: string
  label: string
  /** grams per kilogram of body weight per day */
  low: number
  high: number
  note: string
}

/**
 * Daily protein by purpose (ISSN position stand; 0,8 g/kg is the healthy-adult recommended intake). The deficit row
 * starts where the general range ends (2,0) and stops where the ISSN's deficit range begins (2,3).
 */
export const PROTEIN_GOALS: ProteinGoal[] = [
  { value: 'health', label: 'Genel sağlık', low: 0.8, high: 1.0, note: 'Sağlıklı yetişkin için önerilen alım 0,8 g/kg.' },
  { value: 'endurance', label: 'Dayanıklılık', low: 1.0, high: 1.6, note: 'Koşu, bisiklet, yüzme gibi sporlar için yayımlanan aralık.' },
  { value: 'muscle', label: 'Kas kazanmak', low: 1.6, high: 2.0, note: 'Ağırlık antrenmanı yapanlar için yayımlanan aralık.' },
  {
    value: 'cut',
    label: 'Yağ yakarken kası korumak',
    low: 2.0,
    high: 2.3,
    note: "Kalori açığında kası korumak için daha fazlası gerekebilir; çok zayıf ve ileri düzey biri için 3,1 g/kg'a kadar çıkabilir.",
  },
]

export function proteinRange(weightKg: number, goal: ProteinGoal): { lowG: number; highG: number } {
  return { lowG: Math.round(weightKg * goal.low), highG: Math.round(weightKg * goal.high) }
}
