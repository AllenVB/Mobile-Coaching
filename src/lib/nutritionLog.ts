import type { Activity, UpsertActivityInput } from '@/types/activity'
import type { Intake, IntakeDayType, UpsertIntakeInput } from '@/types/intake'
import { caloriesOf, amountText } from '@/lib/home'
import { targetsOf, type DayTargets, type NutritionPlan } from '@/types/nutrition'
import { shiftDay } from '@/lib/workout'
import { parseFigure } from '@/types/monthlyRecord'
import type { Macros } from '@/types/weeklyNutrition'

/**
 * What the member writes down besides workouts (website: DailyIntakeLog, ActivityLog, WeeklyNutritionAlbum): a day's
 * calories, macros and water; a day's steps and cardio minutes; a week's calories and macro split. The same checks
 * as the website, so the server never sees a form it would refuse.
 */

// ---------------------------------------------------------------------------------------------------- daily intake

export interface IntakeDraft {
  dayType: IntakeDayType | ''
  calories: string
  carbs: string
  fat: string
  protein: string
  water: string
}

/** The form for a day: empty, or what was saved for it. */
export function intakeDraftOf(existing: Intake | undefined): IntakeDraft {
  const text = (value: number | null | undefined) => (value != null ? String(value).replace('.', ',') : '')
  return {
    dayType: existing?.dayType ?? '',
    calories: text(existing?.calories),
    carbs: text(existing?.carbsG),
    fat: text(existing?.fatG),
    protein: text(existing?.proteinG),
    water: text(existing?.waterLiters),
  }
}

/** How far back "tekrarla" looks for a day to repeat. */
const REPEAT_DAYS = 14

/** The last day written before `date`, for "Dünküyü tekrarla"; null when there is none lately. */
export function dayToRepeat(intakes: readonly Intake[], date: string): Intake | null {
  const earliest = shiftDay(date, -REPEAT_DAYS)
  return intakes.filter((row) => row.consumedOn < date && row.consumedOn >= earliest).reduce<Intake | null>((last, row) => (last === null || row.consumedOn > last.consumedOn ? row : last), null)
}

/** That day's food as the form for another day. A logged workout decides the kind of day; else it is the same as then. */
export function repeatedDraft(previous: Intake, trained: boolean): IntakeDraft {
  const draft = intakeDraftOf(previous)
  return trained ? { ...draft, dayType: 'ANTRENMAN' } : draft
}

/** Calories implied by the typed macros (4 kcal per gram of carbohydrate and protein, 9 of fat); null when none is typed. */
export function macroCalories(draft: Pick<IntakeDraft, 'carbs' | 'fat' | 'protein'>): number | null {
  const grams = [draft.carbs, draft.fat, draft.protein].map((text) => {
    const value = parseFigure(text)
    return typeof value === 'number' ? value : 0
  })
  return grams.some((value) => value > 0) ? Math.round(grams[0] * 4 + grams[1] * 9 + grams[2] * 4) : null
}

/** What was eaten: by the macros when they are typed, else by the calorie box. */
export function eatenOf(draft: IntakeDraft): number | null {
  const fromMacros = macroCalories(draft)
  if (fromMacros !== null) return fromMacros
  const typed = parseFigure(draft.calories)
  return typeof typed === 'number' ? typed : null
}

/** "Karbonhidrat 120 g · Protein 15 g fazla": what is left of each macro target the coach set. */
export function remainingMacrosText(targets: DayTargets | null, draft: IntakeDraft): string | null {
  if (!targets) return null
  const rows: [string, number | null, string][] = [
    ['Karbonhidrat', targets.carbsG, draft.carbs],
    ['Yağ', targets.fatG, draft.fat],
    ['Protein', targets.proteinG, draft.protein],
  ]
  const parts = rows
    .filter(([, goal]) => goal !== null)
    .map(([name, goal, typed]) => {
      const value = parseFigure(typed)
      const left = (goal as number) - (typeof value === 'number' ? value : 0)
      const amount = Math.abs(Math.round(left * 10) / 10).toLocaleString('tr-TR', { maximumFractionDigits: 1 })
      return `${name} ${left >= 0 ? `${amount} g` : `${amount} g fazla`}`
    })
  return parts.length ? parts.join(' · ') : null
}

/** The day's entry as the server takes it, or what to fix first. */
export function validateIntake(date: string, draft: IntakeDraft): { input: UpsertIntakeInput } | { error: string } {
  if (draft.dayType === '') return { error: 'Önce o günün antrenman mı dinlenme günü mü olduğunu seç.' }
  const kcal = parseFigure(draft.calories)
  if (kcal === null || kcal === 'invalid' || kcal > 20000) return { error: 'O gün aldığın kaloriyi yaz (0 – 20.000).' }
  const [carbs, fat, protein, water] = [draft.carbs, draft.fat, draft.protein, draft.water].map(parseFigure)
  if ([carbs, fat, protein, water].includes('invalid') || (typeof water === 'number' && water > 20)) {
    return { error: 'Makrolar gram, su litre olarak geçerli bir sayı olmalı (su en fazla 20 L).' }
  }
  const grams = (value: number | null | 'invalid') => (typeof value === 'number' ? Math.round(value) : null)
  return {
    input: {
      consumedOn: date,
      calories: Math.round(kcal),
      carbsG: grams(carbs),
      fatG: grams(fat),
      proteinG: grams(protein),
      waterLiters: typeof water === 'number' ? water : null,
      dayType: draft.dayType,
    },
  }
}

/** "K / Y / P (g)": the macros of a saved day, a dash where one was not written. */
export function macrosLine(row: Pick<Intake, 'carbsG' | 'fatG' | 'proteinG'>): string {
  return [row.carbsG, row.fatG, row.proteinG].map((value) => (value ?? '—').toLocaleString('tr-TR')).join(' / ')
}

// ---------------------------------------------------------------------------------------------------- activity

/** A whole number with optional thousands dots ("9.500"); empty is null. */
export function wholeOrNull(text: string, max: number): number | null | 'invalid' {
  if (text.trim() === '') return null
  const value = Number(text.trim().replace(/\./g, ''))
  return Number.isInteger(value) && value >= 0 && value <= max ? value : 'invalid'
}

export function activityDraftOf(existing: Activity | undefined): { steps: string; cardio: string } {
  return {
    steps: existing?.steps != null ? String(existing.steps) : '',
    cardio: existing?.cardioMinutes != null ? String(existing.cardioMinutes) : '',
  }
}

export function validateActivity(date: string, draft: { steps: string; cardio: string }): { input: UpsertActivityInput } | { error: string } {
  const steps = wholeOrNull(draft.steps, 200000)
  const cardio = wholeOrNull(draft.cardio, 1440)
  if (steps === 'invalid' || cardio === 'invalid') return { error: 'Adım 0–200.000, kardiyo süresi 0–1440 dakika arasında bir tam sayı olmalı.' }
  if (steps === null && cardio === null) return { error: 'Adım sayısı ya da kardiyo süresinden en az birini yaz.' }
  return { input: { performedOn: date, steps, cardioMinutes: cardio } }
}

// ---------------------------------------------------------------------------------------------------- weekly album

export const MAX_WEEK_CALORIES = 100_000

const KCAL_PER_GRAM = { carbs: 4, fat: 9, protein: 4 } as const

const round1 = (value: number) => Math.round(value * 10) / 10

/** The week's calories split by percentage into grams, spread over `days` days (1 = the whole week). */
export function macrosOf(calories: number, carbsPercent: number, fatPercent: number, proteinPercent: number, days = 1): Macros {
  return {
    calories: round1(calories / days),
    carbsG: round1((calories * carbsPercent) / 100 / KCAL_PER_GRAM.carbs / days),
    fatG: round1((calories * fatPercent) / 100 / KCAL_PER_GRAM.fat / days),
    proteinG: round1((calories * proteinPercent) / 100 / KCAL_PER_GRAM.protein / days),
  }
}

export interface WeekDraft {
  calories: string
  carbs: string
  fat: string
  protein: string
}

function parseWhole(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

export type WeekCheck =
  | { ok: true; calories: number; carbsPercent: number; fatPercent: number; proteinPercent: number; weekly: Macros; daily: Macros; total: 100 }
  | { ok: false; error: string; total: number }

/** The week's figures, or what to fix; `total` is the percent sum so far, for the line under the boxes. */
export function checkWeek(draft: WeekDraft): WeekCheck {
  const calories = parseWhole(draft.calories)
  const percents = [draft.carbs, draft.fat, draft.protein].map(parseWhole)
  const total = percents.reduce<number>((sum, value) => sum + (value !== null && !Number.isNaN(value) ? value : 0), 0)
  if (calories === null || Number.isNaN(calories) || calories < 1 || calories > MAX_WEEK_CALORIES) {
    return { ok: false, error: 'Haftalık toplam kaloriyi 1 ile 100.000 arasında bir tam sayı olarak gir.', total }
  }
  if (!percents.every((value) => value !== null && !Number.isNaN(value) && value <= 100)) {
    return { ok: false, error: 'Karbonhidrat, yağ ve protein yüzdelerini 0 ile 100 arasında tam sayı olarak gir.', total }
  }
  if (total !== 100) return { ok: false, error: `Yüzdelerin toplamı 100 olmalı (şu an ${total}).`, total }
  const [carbsPercent, fatPercent, proteinPercent] = percents as number[]
  return {
    ok: true,
    calories,
    carbsPercent,
    fatPercent,
    proteinPercent,
    weekly: macrosOf(calories, carbsPercent, fatPercent, proteinPercent),
    daily: macrosOf(calories, carbsPercent, fatPercent, proteinPercent, 7),
    total: 100,
  }
}

/** "Toplam %100" / "Toplam %80 — 20 puan eksik" / "Toplam %110 — 10 puan fazla". */
export function percentTotalText(total: number): { text: string; tone: 'ok' | 'short' | 'over' } {
  if (total === 100) return { text: 'Toplam %100', tone: 'ok' }
  return total < 100 ? { text: `Toplam %${total} — ${100 - total} puan eksik`, tone: 'short' } : { text: `Toplam %${total} — ${total - 100} puan fazla`, tone: 'over' }
}

/** Of the eight weeks before this one, the (at most four) latest with nothing entered: quick to catch up on. */
export function missingWeeks(weekStarts: readonly string[], saved: ReadonlySet<string>): string[] {
  return weekStarts.slice(1, 9).filter((week) => !saved.has(week)).slice(0, 4)
}

// ------------------------------------------------------------------------------------------------- coach's read

/**
 * A logged day against the target of the day type the student chose (website: MemberIntakeHistory): "hedefe 300 kcal
 * kaldı" or "hedefi 120 kcal aştı". Null when the day has no type or the plan no target for it.
 */
export function targetGapText(entry: Pick<Intake, 'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'dayType'>, plan: NutritionPlan | null): { text: string; over: boolean } | null {
  const target = plan && entry.dayType ? targetsOf(plan, entry.dayType === 'DINLENME' ? 'REST' : 'TRAINING').calories : null
  if (target === null) return null
  const left = target - caloriesOf(entry)
  return left >= 0 ? { text: `hedefe ${amountText(left)} kcal kaldı`, over: false } : { text: `hedefi ${amountText(-left)} kcal aştı`, over: true }
}
