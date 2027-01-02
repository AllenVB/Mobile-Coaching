import type { CardioIntensity, CardioSession } from '@/types/cardio'
import { caloriesOf, type Macros } from '@/lib/foods'
import type { Food, SaveFoodInput } from '@/types/food'
import type { MealItem, NutritionPlan, UpsertMealItemInput, UpsertNutritionPlanInput } from '@/types/nutrition'

/**
 * The checks of the coach's nutrition and cardio forms, with the server's limits (UpsertNutritionPlanRequest,
 * UpsertMealItemRequest, CardioPlanDtos), so what the phone lets through the server takes.
 */

/** "" → null, a whole number in range → that number, anything else → an error naming the field. */
function wholeOrNull(text: string, label: string, min: number, max: number): number | null | { error: string } {
  const trimmed = text.trim()
  if (trimmed === '') return null
  if (!/^\d+$/.test(trimmed)) return { error: `${label} tam sayı olmalı.` }
  const value = Number(trimmed)
  if (value < min || value > max) return { error: `${label} ${min} ile ${max} arasında olmalı.` }
  return value
}

function isError(value: unknown): value is { error: string } {
  return typeof value === 'object' && value !== null && 'error' in value
}

export interface TargetsDraft {
  name: string
  note: string
  calories: string
  protein: string
  carbs: string
  fat: string
  restCalories: string
  restProtein: string
  restCarbs: string
  restFat: string
  water: string
}

const text = (value: number | null) => (value == null ? '' : String(value))

export function targetsDraftOf(plan: NutritionPlan): TargetsDraft {
  return {
    name: plan.name,
    note: plan.note ?? '',
    calories: text(plan.targetCalories),
    protein: text(plan.targetProteinG),
    carbs: text(plan.targetCarbsG),
    fat: text(plan.targetFatG),
    restCalories: text(plan.restTargetCalories),
    restProtein: text(plan.restTargetProteinG),
    restCarbs: text(plan.restTargetCarbsG),
    restFat: text(plan.restTargetFatG),
    water: plan.waterLiters == null ? '' : String(plan.waterLiters).replace('.', ','),
  }
}

export function targetsInput(draft: TargetsDraft): { input: UpsertNutritionPlanInput } | { error: string } {
  const name = draft.name.trim()
  if (!name) return { error: 'Planın adını yaz.' }
  const fields = [
    ['targetCalories', wholeOrNull(draft.calories, 'Antrenman günü kalorisi', 500, 10000)],
    ['targetProteinG', wholeOrNull(draft.protein, 'Antrenman günü proteini', 0, 1000)],
    ['targetCarbsG', wholeOrNull(draft.carbs, 'Antrenman günü karbonhidratı', 0, 2000)],
    ['targetFatG', wholeOrNull(draft.fat, 'Antrenman günü yağı', 0, 500)],
    ['restTargetCalories', wholeOrNull(draft.restCalories, 'Dinlenme günü kalorisi', 500, 10000)],
    ['restTargetProteinG', wholeOrNull(draft.restProtein, 'Dinlenme günü proteini', 0, 1000)],
    ['restTargetCarbsG', wholeOrNull(draft.restCarbs, 'Dinlenme günü karbonhidratı', 0, 2000)],
    ['restTargetFatG', wholeOrNull(draft.restFat, 'Dinlenme günü yağı', 0, 500)],
  ] as const
  const input: UpsertNutritionPlanInput = { name, note: draft.note.trim() || null }
  for (const [key, value] of fields) {
    if (isError(value)) return value
    input[key] = value
  }
  const water = draft.water.trim().replace(',', '.')
  if (water === '') input.waterLiters = null
  else {
    const liters = Number(water)
    if (!/^\d+(\.\d+)?$/.test(water) || liters > 20) return { error: 'Suyu litre olarak yaz (en fazla 20).' }
    input.waterLiters = liters
  }
  return { input }
}

export interface ItemDraft {
  name: string
  amount: string
  calories: string
  protein: string
  carbs: string
  fat: string
  note: string
}

export function emptyItemDraft(): ItemDraft {
  return { name: '', amount: '', calories: '', protein: '', carbs: '', fat: '', note: '' }
}

/** The four macro boxes holding these figures. */
export function macroDraft(macros: Macros): Pick<ItemDraft, 'calories' | 'protein' | 'carbs' | 'fat'> {
  return { calories: text(macros.calories), protein: text(macros.proteinG), carbs: text(macros.carbsG), fat: text(macros.fatG) }
}

export function itemDraftOf(item: MealItem): ItemDraft {
  return { name: item.name, amount: item.amount ?? '', note: item.note ?? '', ...macroDraft(item) }
}

export function itemInput(draft: ItemDraft): { input: UpsertMealItemInput } | { error: string } {
  const name = draft.name.trim()
  if (!name) return { error: 'Besinin adını yaz.' }
  if (name.length > 160) return { error: 'Besin adı en fazla 160 karakter olabilir.' }
  if (draft.amount.trim().length > 60) return { error: 'Miktar en fazla 60 karakter olabilir.' }
  const calories = wholeOrNull(draft.calories, 'Kalori', 0, 5000)
  const proteinG = wholeOrNull(draft.protein, 'Protein', 0, 500)
  const carbsG = wholeOrNull(draft.carbs, 'Karbonhidrat', 0, 1000)
  const fatG = wholeOrNull(draft.fat, 'Yağ', 0, 500)
  for (const value of [calories, proteinG, carbsG, fatG]) if (isError(value)) return value
  const macros = { proteinG: proteinG as number | null, carbsG: carbsG as number | null, fatG: fatG as number | null }
  return {
    input: {
      name,
      amount: draft.amount.trim() || null,
      calories: (calories as number | null) ?? caloriesOf(macros),
      ...macros,
      note: draft.note.trim() || null,
    },
  }
}

export interface FoodDraft {
  name: string
  baseUnit: 'g' | 'ml'
  calories: string
  protein: string
  carbs: string
  fat: string
  unitLabel: string
  unitWeight: string
}

export function foodDraftOf(food: Food | null, name = ''): FoodDraft {
  const comma = (value: number | null | undefined) => (value == null ? '' : String(value).replace('.', ','))
  return {
    name: food?.name ?? name,
    baseUnit: food?.baseUnit ?? 'g',
    calories: comma(food?.calories),
    protein: comma(food?.proteinG),
    carbs: comma(food?.carbsG),
    fat: comma(food?.fatG),
    unitLabel: food?.unitLabel ?? '',
    unitWeight: comma(food?.unitWeight),
  }
}

/** A food for the coach's list (SaveFoodRequest): what 100 g holds, and what one piece weighs if it is counted in pieces. */
export function foodInput(draft: FoodDraft): { input: SaveFoodInput } | { error: string } {
  const name = draft.name.trim()
  if (!name) return { error: 'Besinin adını yaz.' }
  const figure = (value: string) => (/^\d+([.,]\d+)?$/.test(value.trim()) ? Math.round(Number(value.trim().replace(',', '.')) * 10) / 10 : NaN)
  const [calories, proteinG, carbsG, fatG] = [draft.calories, draft.protein, draft.carbs, draft.fat].map(figure) as [number, number, number, number]
  if (!(calories <= 900)) return { error: 'Kaloriyi 0 ile 900 arasında yaz.' }
  if (!(proteinG <= 100 && carbsG <= 100 && fatG <= 100)) return { error: 'Protein, karbonhidrat ve yağı 0 ile 100 arasında yaz.' }
  if (proteinG + carbsG + fatG > 101) return { error: 'Protein, karbonhidrat ve yağın toplamı 100 gramı geçemez.' }
  const unitLabel = draft.unitLabel.trim() || null
  const hasWeight = draft.unitWeight.trim() !== ''
  if (!unitLabel && hasWeight) return { error: 'Birimin adını yaz (adet, dilim…).' }
  const unitWeight = unitLabel ? figure(draft.unitWeight) : null
  if (unitWeight !== null && !(unitWeight >= 0.1 && unitWeight <= 2000)) return { error: `1 ${unitLabel} kaç ${draft.baseUnit}, onu yaz.` }
  return { input: { name, baseUnit: draft.baseUnit, calories, proteinG, carbsG, fatG, unitLabel, unitWeight } }
}

export interface SessionDraft {
  /** The saved session's id, kept so saving changes it rather than replacing it; null for a new one. */
  id: string | null
  dayLabel: string
  activity: string
  minutes: string
  intensity: CardioIntensity | null
  target: string
  note: string
}

export function sessionDraftOf(session: CardioSession): SessionDraft {
  return {
    id: session.id,
    dayLabel: session.dayLabel ?? '',
    activity: session.activity,
    minutes: session.durationMinutes == null ? '' : String(session.durationMinutes),
    intensity: session.intensity,
    target: session.target ?? '',
    note: session.note ?? '',
  }
}

export function emptySessionDraft(): SessionDraft {
  return { id: null, dayLabel: '', activity: '', minutes: '', intensity: null, target: '', note: '' }
}

export const MAX_CARDIO_SESSIONS = 21

/** The whole cardio plan as it is saved: every session checked, at most 21. */
export function cardioInput(name: string, note: string, sessions: SessionDraft[]): { input: { name: string; note: string | null; sessions: CardioSession[] } } | { error: string } {
  if (!name.trim()) return { error: 'Planın adını yaz.' }
  if (sessions.length > MAX_CARDIO_SESSIONS) return { error: `Bir planda en fazla ${MAX_CARDIO_SESSIONS} seans olabilir.` }
  const out: CardioSession[] = []
  for (const [index, session] of sessions.entries()) {
    const which = `${index + 1}. seans`
    if (!session.activity.trim()) return { error: `${which}: aktiviteyi yaz.` }
    if (session.activity.trim().length > 80) return { error: `${which}: aktivite en fazla 80 karakter olabilir.` }
    if (session.dayLabel.trim().length > 40) return { error: `${which}: gün en fazla 40 karakter olabilir.` }
    if (session.target.trim().length > 120) return { error: `${which}: hedef en fazla 120 karakter olabilir.` }
    const minutes = wholeOrNull(session.minutes, `${which}: süre`, 1, 600)
    if (isError(minutes)) return minutes
    out.push({
      id: session.id,
      dayLabel: session.dayLabel.trim() || null,
      activity: session.activity.trim(),
      durationMinutes: minutes,
      intensity: session.intensity,
      target: session.target.trim() || null,
      note: session.note.trim() || null,
    })
  }
  return { input: { name: name.trim(), note: note.trim() || null, sessions: out } }
}
