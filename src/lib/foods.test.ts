import { describe, expect, it } from 'vitest'

import { afterEdit, caloriesOf, countable, energySplit, foodNamed, macrosOf, macroText, readAmount, searchFoods, sumOf } from '@/lib/foods'
import type { Food } from '@/types/food'
import type { MealItem } from '@/types/nutrition'

const food = (name: string, per100: [number, number, number, number], piece: [string, number] | null = null, baseUnit: 'g' | 'ml' = 'g'): Food => ({
  id: name,
  name,
  baseUnit,
  calories: per100[0],
  proteinG: per100[1],
  carbsG: per100[2],
  fatG: per100[3],
  unitLabel: piece?.[0] ?? null,
  unitWeight: piece?.[1] ?? null,
})
const egg = food('Yumurta', [143, 12.6, 0.7, 9.5], ['adet', 50])
const chicken = food('Tavuk göğsü (pişmiş)', [165, 31, 0, 3.6])
const milk = food('Süt, yarım yağlı', [48, 3.4, 4.8, 1.6], ['su bardağı', 200], 'ml')
const foods = [food('Yumurta akı', [52, 10.9, 0.7, 0.2], ['adet', 33]), egg, chicken, milk, food('Fırın patates', [93, 2.5, 21.2, 0.1])]
const item = (over: Partial<MealItem>): MealItem => ({ id: 'i', displayOrder: 1, name: 'Yumurta', amount: '2 adet', calories: 143, proteinG: 13, carbsG: 1, fatG: 10, note: null, ...over })

describe('searchFoods', () => {
  it('finds a food without Turkish letters, by the start of any word', () => {
    expect(searchFoods(foods, 'göğüs').map((f) => f.name)).toEqual(['Tavuk göğsü (pişmiş)'])
    expect(searchFoods(foods, 'gog').map((f) => f.name)).toEqual(['Tavuk göğsü (pişmiş)'])
    expect(searchFoods(foods, 'tav pis').map((f) => f.name)).toEqual(['Tavuk göğsü (pişmiş)'])
    expect(searchFoods(foods, 'zeytin')).toEqual([])
    expect(searchFoods(foods, 'FIR').map((f) => f.name)).toEqual(['Fırın patates'])
  })

  it('puts the plain food before its variants and is empty for no text', () => {
    expect(searchFoods(foods, 'yum').map((f) => f.name)).toEqual(['Yumurta', 'Yumurta akı'])
    expect(searchFoods(foods, '  ')).toEqual([])
    expect(searchFoods(foods, 'y', 1)).toHaveLength(1)
  })
})

describe('readAmount', () => {
  it('reads grams, pieces and bare numbers', () => {
    expect(readAmount('180', chicken)).toEqual({ text: '180 g', weight: 180 })
    expect(readAmount('180gr', chicken)).toEqual({ text: '180 g', weight: 180 })
    expect(readAmount('3', egg)).toEqual({ text: '3 adet', weight: 150 })
    expect(readAmount('1,5 Adet', egg)).toEqual({ text: '1,5 adet', weight: 75 })
    expect(readAmount('120', egg)).toEqual({ text: '120 g', weight: 120 })
    expect(readAmount('1 su bardağı', milk)).toEqual({ text: '1 su bardağı', weight: 200 })
    expect(readAmount('250', milk)).toEqual({ text: '250 ml', weight: 250 })
    expect(readAmount('0,5 kg', chicken)).toEqual({ text: '0,5 kg', weight: 500 })
    expect(readAmount('2 dilim (60 g)', chicken)).toEqual({ text: '2 dilim (60 g)', weight: 60 })
  })

  it('does not guess', () => {
    for (const text of ['göz kararı', '1 tabak', '0', '', '4-5 adet']) expect(readAmount(text, egg), text).toBeNull()
  })
})

describe('afterEdit', () => {
  it('works a listed food out again', () => {
    expect(afterEdit(item({}), { name: 'yumurta', amount: '3' }, foods)).toEqual({ amount: '3 adet', calories: 215, proteinG: 19, carbsG: 1, fatG: 14 })
  })

  it('clears figures that would stand for another amount', () => {
    expect(afterEdit(item({}), { name: 'Yumurta', amount: 'göz kararı' }, foods).calories).toBeNull()
    expect(afterEdit(item({}), { name: 'Yumurta', amount: '' }, foods).calories).toBeNull()
  })

  it('scales what the coach wrote for a food of their own', () => {
    const own = item({ name: 'Anne köftesi', amount: '100 g', calories: 200, proteinG: 18, carbsG: null, fatG: 12 })
    expect(afterEdit(own, { name: 'Anne köftesi', amount: '150 g' }, foods)).toEqual({ amount: '150 g', calories: 300, proteinG: 27, carbsG: null, fatG: 18 })
    expect(afterEdit(own, { name: 'Anne köftesi', amount: '3 adet' }, foods).calories).toBe(200)
    expect(afterEdit(own, { name: 'Köfte', amount: '100 g' }, foods).calories).toBe(200)
  })
})

describe('countable', () => {
  const blank = { calories: null, proteinG: null, carbsG: null, fatG: null }
  it('fills only uncounted rows whose food and amount the list knows', () => {
    const old = item({ ...blank, amount: '3' })
    const rows = [old, item({}), item({ ...blank, name: 'Anne köftesi' }), item({ ...blank, amount: null }), item({ ...blank, amount: 'göz kararı' })]
    expect(countable(rows, foods)).toEqual([{ item: old, amount: '3 adet', macros: { calories: 215, proteinG: 19, carbsG: 1, fatG: 14 } }])
  })
})

describe('figures', () => {
  it('rounds to whole figures and sums only counted rows', () => {
    expect(macrosOf(chicken, 180)).toEqual({ calories: 297, proteinG: 56, carbsG: 0, fatG: 6 })
    expect(sumOf([item({}), item({ calories: null, proteinG: null, carbsG: null, fatG: null })])).toEqual({ calories: 143, proteinG: 13, carbsG: 1, fatG: 10 })
    expect(sumOf([item({ calories: null, proteinG: null, carbsG: null, fatG: null })])).toBeNull()
    expect(caloriesOf({ proteinG: 10, carbsG: null, fatG: 2 })).toBe(58)
    expect(caloriesOf({ proteinG: null, carbsG: null, fatG: null })).toBeNull()
    expect(macroText({ calories: 1280, proteinG: 56, carbsG: null, fatG: 6 })).toBe('P\u00a056 · Y\u00a06 · 1.280\u00a0kcal')
    expect(foodNamed(foods, ' YUMURTA ')?.name).toBe('Yumurta')
  })

  it('splits a day into shares that add up to 100', () => {
    expect(energySplit({ proteinG: 160, carbsG: 245, fatG: 60 })).toEqual({ protein: 30, carbs: 45, fat: 25 })
    expect(energySplit({ proteinG: 160, carbsG: null, fatG: 60 })).toBeNull()
    expect(energySplit({ proteinG: 0, carbsG: 0, fatG: 0 })).toBeNull()
  })
})
