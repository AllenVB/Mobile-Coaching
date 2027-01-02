/** The website's food arithmetic (s2000Coaching → frontend/src/lib/foods.ts); keep the two the same. */

import { fold as foldText } from '@/lib/text'
import type { Food } from '@/types/food'
import type { MealItem } from '@/types/nutrition'

/** The figures a plan's row carries; null is "not counted", not zero. */
export type Macros = Pick<MealItem, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>

const fold = (text: string) => foldText(text).trim()

const words = (text: string) => fold(text).split(/[^a-z0-9%]+/).filter(Boolean)

/**
 * Foods whose name has a word starting with each typed word, best first: the name starts with what was typed, then
 * the shorter name ("Yumurta" before "Yumurta akı"). When nothing matches, the first three letters of each word are
 * enough: "göğüs" is "göğsü" in the list.
 */
export function searchFoods(foods: Food[], query: string, limit = 6): Food[] {
  const typed = words(query)
  if (typed.length === 0) return []
  const found = matching(foods, typed, limit)
  return found.length > 0 || typed.every((part) => part.length < 4) ? found : matching(foods, typed.map((part) => part.slice(0, 3)), limit)
}

function matching(foods: Food[], typed: string[], limit: number): Food[] {
  const start = typed.join(' ')
  return foods
    .filter((food) => {
      const inName = words(food.name)
      return typed.every((part) => inName.some((word) => word.startsWith(part)))
    })
    .map((food) => ({ food, first: words(food.name).join(' ').startsWith(start) ? 0 : 1 }))
    .sort((a, b) => a.first - b.first || a.food.name.length - b.food.name.length || a.food.name.localeCompare(b.food.name, 'tr'))
    .slice(0, limit)
    .map((entry) => entry.food)
}

/** The listed food a row's name stands for, if any. */
export function foodNamed(foods: Food[], name: string): Food | undefined {
  const wanted = fold(name)
  return foods.find((food) => fold(food.name) === wanted)
}

export interface Amount {
  /** How it is written in the plan: "180 g", "3 adet". */
  text: string
  /** In the food's base unit. */
  weight: number
}

const number = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')

/** A bare number is pieces up to here when the food has a usual piece, and grams above it. */
const MOST_PIECES = 10

/**
 * "180", "180 g", "1,5 kg", "3 adet", "2 dilim (60 g)" → a tidy text and the weight behind it. Null when the amount
 * cannot be weighed ("göz kararı", "1 tabak" for a food without that piece).
 */
export function readAmount(text: string, food: Food): Amount | null {
  const inBrackets = /\((\d+(?:[.,]\d+)?)\s*(gr?|ml)\)\s*$/i.exec(text.trim())
  if (inBrackets) return { text: text.trim(), weight: toNumber(inBrackets[1]!) }
  const match = /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(text.trim())
  if (!match) return null
  const value = toNumber(match[1]!)
  if (!(value > 0)) return null
  const unit = fold(match[2]!).replace(/\.$/, '')
  const piece = food.unitLabel !== null && food.unitWeight !== null ? { label: food.unitLabel, weight: food.unitWeight } : null
  if (unit === '') {
    return piece && value <= MOST_PIECES
      ? { text: `${number(value)} ${piece.label}`, weight: value * piece.weight }
      : { text: `${number(value)} ${food.baseUnit}`, weight: value }
  }
  if (unit === 'g' || unit === 'gr' || unit === 'gram' || unit === 'ml') {
    return { text: `${number(value)} ${unit === 'ml' ? 'ml' : 'g'}`, weight: value }
  }
  if (unit === 'kg' || unit === 'l' || unit === 'lt' || unit === 'litre') return { text: text.trim(), weight: value * 1000 }
  if (piece && unit === fold(piece.label)) return { text: `${number(value)} ${piece.label}`, weight: value * piece.weight }
  return null
}

function toNumber(text: string): number {
  return Number(text.replace(',', '.'))
}

/** What that much of the food holds, in whole figures. */
export function macrosOf(food: Food, weight: number): Macros {
  const of = (per100: number) => Math.round((per100 * weight) / 100)
  return { calories: of(food.calories), proteinG: of(food.proteinG), carbsG: of(food.carbsG), fatG: of(food.fatG) }
}

const UNCOUNTED: Macros = { calories: null, proteinG: null, carbsG: null, fatG: null }

/**
 * A row after its name or amount was edited. A listed food is worked out again; if its new amount cannot be weighed the
 * figures are cleared rather than left standing for the old one. A food that is not in the list keeps what the coach
 * wrote, in proportion when both amounts are numbers of the same unit.
 */
export function afterEdit(item: MealItem, next: { name: string; amount: string }, foods: Food[]): { amount: string } & Macros {
  const kept: Macros = { calories: item.calories, proteinG: item.proteinG, carbsG: item.carbsG, fatG: item.fatG }
  const food = foodNamed(foods, next.name)
  if (food) {
    if (next.amount === '') return { amount: '', ...UNCOUNTED }
    const amount = readAmount(next.amount, food)
    return amount ? { amount: amount.text, ...macrosOf(food, amount.weight) } : { amount: next.amount, ...UNCOUNTED }
  }
  const share = ratio(item.amount ?? '', next.amount)
  if (share === null || fold(next.name) !== fold(item.name)) return { amount: next.amount, ...kept }
  const scaled = (value: number | null) => (value === null ? null : Math.round(value * share))
  return {
    amount: next.amount,
    calories: scaled(kept.calories),
    proteinG: scaled(kept.proteinG),
    carbsG: scaled(kept.carbsG),
    fatG: scaled(kept.fatG),
  }
}

/** "100 g" → "150 g" is 1.5; null unless both are a number with the same words after it. */
function ratio(from: string, to: string): number | null {
  const read = (text: string) => /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(text.trim())
  const [a, b] = [read(from), read(to)]
  if (!a || !b || fold(a[2]!) !== fold(b[2]!) || toNumber(a[1]!) === 0) return null
  return toNumber(b[1]!) / toNumber(a[1]!)
}

/** Energy from the three macros, for a row where only those are known. */
export function caloriesOf({ proteinG, carbsG, fatG }: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): number | null {
  if (proteinG === null && carbsG === null && fatG === null) return null
  return (proteinG ?? 0) * 4 + (carbsG ?? 0) * 4 + (fatG ?? 0) * 9
}

export function isCounted(item: Macros): boolean {
  return item.calories !== null || item.proteinG !== null || item.carbsG !== null || item.fatG !== null
}

/** The uncounted rows whose food and amount the list knows, with what they hold: an older plan filled in at once. */
export function countable(items: MealItem[], foods: Food[]): { item: MealItem; amount: string; macros: Macros }[] {
  return items.flatMap((item) => {
    const food = isCounted(item) ? undefined : foodNamed(foods, item.name)
    const amount = food && readAmount(item.amount ?? '', food)
    return food && amount ? [{ item, amount: amount.text, macros: macrosOf(food, amount.weight) }] : []
  })
}

/** "P 56 · K 0 · Y 6 · 280 kcal" — only what is known; a figure never parts from its letter at a line's end. */
export function macroText(macros: Macros): string {
  return [
    macros.proteinG !== null ? `P ${macros.proteinG}` : null,
    macros.carbsG !== null ? `K ${macros.carbsG}` : null,
    macros.fatG !== null ? `Y ${macros.fatG}` : null,
    macros.calories !== null ? `${macros.calories.toLocaleString('tr-TR')} kcal` : null,
  ]
    .filter(Boolean)
    .map((part) => part!.replace(' ', '\u00a0'))
    .join(' · ')
}

/** The sum of the counted rows; null when none of them is. */
export function sumOf(items: Macros[]): { calories: number; proteinG: number; carbsG: number; fatG: number } | null {
  const counted = items.filter(isCounted)
  if (counted.length === 0) return null
  return counted.reduce<{ calories: number; proteinG: number; carbsG: number; fatG: number }>(
    (total, item) => ({
      calories: total.calories + (item.calories ?? 0),
      proteinG: total.proteinG + (item.proteinG ?? 0),
      carbsG: total.carbsG + (item.carbsG ?? 0),
      fatG: total.fatG + (item.fatG ?? 0),
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  )
}

/** Where the day's energy comes from, in whole percent that always add up to 100; null without all three macros. */
export function energySplit(day: { proteinG: number | null; carbsG: number | null; fatG: number | null }): { protein: number; carbs: number; fat: number } | null {
  if (day.proteinG === null || day.carbsG === null || day.fatG === null) return null
  const [protein, carbs, fat] = [day.proteinG * 4, day.carbsG * 4, day.fatG * 9]
  const all = protein + carbs + fat
  if (all === 0) return null
  const shareOfProtein = Math.round((protein / all) * 100)
  const shareOfFat = Math.round((fat / all) * 100)
  return { protein: shareOfProtein, carbs: 100 - shareOfProtein - shareOfFat, fat: shareOfFat }
}
