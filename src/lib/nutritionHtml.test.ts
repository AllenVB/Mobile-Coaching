import { describe, expect, it } from 'vitest'

import { nutritionSheetHtml } from '@/lib/nutritionHtml'
import { planHtml } from '@/lib/planHtml'
import type { NutritionPlan } from '@/types/nutrition'

const row = (name: string, amount: string | null, counted: boolean) => ({ id: name, displayOrder: 1, name, amount, calories: counted ? 210 : null, proteinG: counted ? 18 : null, carbsG: counted ? 1 : null, fatG: counted ? 15 : null, note: null })
const meal = (over: object) => ({ id: 'm', displayOrder: 1, name: 'Öğle <1>', timeHint: '13:00', note: null, kind: 'MEAL', dayType: 'TRAINING', items: [row('Yumurta', '3 adet', true)], ...over })
const plan = (meals: object[], note: string | null = null) =>
  ({ id: 'p', name: 'Kesim', note, targetCalories: 2200, targetProteinG: 160, targetCarbsG: 245, targetFatG: 60, restTargetCalories: null, restTargetProteinG: null, restTargetCarbsG: null, restTargetFatG: null, waterLiters: 3.5, meals }) as unknown as NutritionPlan
const today = new Date('2027-01-02T10:00:00Z')

describe('the nutrition sheet', () => {
  it('is what a nutrition plan alone is printed as', () => {
    const input = { memberName: 'Ayşe', nutrition: plan([meal({})]) }
    expect(planHtml(input, today)).toBe(nutritionSheetHtml('Ayşe', input.nutrition, today))
  })

  it('writes the target, the meal table and the total', () => {
    const html = nutritionSheetHtml('Ayşe', plan([meal({})], 'Bol su iç.\nErken yat.'), today)
    for (const text of ['BESLENME PLANI', 'Ayşe · Antrenman günü · Kesim', '2.200', '3,5 L', 'Protein %30', 'ÖĞLE &lt;1&gt;', '3 adet', '18 g', 'GÜNÜN TOPLAMI', 'Hedef', 'Bol su iç.<br>Erken yat.', '2 Ocak 2027']) expect(html).toContain(text)
  })

  it('has no macro columns for a plan written without figures', () => {
    const html = nutritionSheetHtml('Ayşe', plan([meal({ items: [row('Yumurta', null, false)] })]), today)
    expect(html).not.toContain('>Karb.<')
    expect(html).not.toContain('GÜNÜN TOPLAMI')
  })

  it('gives an iPhone pixels and no paper margins, everything else points', () => {
    const iphone = nutritionSheetHtml('Ayşe', plan([meal({})]), today, { onIphone: true, fontCss: '@font-face { font-family: Jost; }' })
    expect(iphone).toContain('@page { margin: 0; }')
    expect(iphone).toContain('font-size: 38px')
    expect(iphone).toContain('@font-face')
    expect(iphone).not.toMatch(/\dpt\b/)
    expect(nutritionSheetHtml('Ayşe', plan([meal({})]), today)).toContain('font-size: 38pt')
  })
})
