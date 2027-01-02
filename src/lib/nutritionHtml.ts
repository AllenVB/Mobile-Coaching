import { sumOf } from '@/lib/foods'
import { escapeHtml } from '@/lib/html'
import { macroCells, sheetDays, type SheetDay } from '@/lib/nutritionSheet'
import { upper } from '@/lib/text'
import type { Meal, NutritionPlan } from '@/types/nutrition'

/**
 * A nutrition plan alone as a white sheet in the app's typeface, the same as the website's PDF (s2000Coaching →
 * frontend/src/lib/pdf/nutritionPdf.ts): the day's target, a table for each meal, the day's total and the coach's note.
 */

export interface PrintOptions {
  /** The typeface's @font-face rules; without them the page is set in the phone's own font. */
  fontCss?: string
  onIphone?: boolean
}

const SPLIT = [
  { key: 'protein', label: 'Protein', color: '#ff6b2c' },
  { key: 'carbs', label: 'Karbonhidrat', color: '#111' },
  { key: 'fat', label: 'Yağ', color: '#bdbdbd' },
] as const

const note = (text: string) => escapeHtml(text).replace(/\n/g, '<br>')

function figuresHtml(day: SheetDay): string {
  const figures = day.figures.length
    ? `<div class="facts">${day.figures.map((entry, index) => `<div${index === 0 && entry.label.startsWith('kcal') ? ' class="big"' : ''}><b>${entry.value}</b><span>${entry.label}</span></div>`).join('')}</div>`
    : ''
  const { split } = day
  const bar = split
    ? `<div class="bar">${SPLIT.map((part) => `<i style="width:${split[part.key]}%;background:${part.color}"></i>`).join('')}</div><div class="legend">${SPLIT.map((part) => `<span><i style="background:${part.color}"></i>${part.label} %${split[part.key]}</span>`).join('')}</div>`
    : ''
  return figures + bar
}

const cells = (values: string[]) => values.map((value) => `<td class="num">${value}</td>`).join('')
const COLUMNS = '<th class="num">Protein</th><th class="num">Karb.</th><th class="num">Yağ</th><th class="num">kcal</th>'

function mealHtml(meal: Meal, countsMacros: boolean): string {
  const hasMacros = countsMacros && meal.items.length > 0
  const total = hasMacros ? sumOf(meal.items) : null
  const rows = meal.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.name)}${item.note ? `<small>${note(item.note)}</small>` : ''}</td><td class="amount${hasMacros ? '' : ' wide'}">${item.amount ? escapeHtml(item.amount) : '–'}</td>${hasMacros ? cells(macroCells(item)) : ''}</tr>`,
    )
    .join('')
  const head = `<div class="head"><h2>${escapeHtml(upper(meal.name))}${meal.timeHint ? `<time>${escapeHtml(meal.timeHint)}</time>` : ''}</h2>${total ? `<b>${total.calories.toLocaleString('tr-TR')} kcal</b>` : ''}</div>`
  const table = rows ? `<table>${hasMacros ? `<tr><th>Besin</th><th class="amount">Miktar</th>${COLUMNS}</tr>` : ''}${rows}</table>` : '<p class="under">Bu öğüne henüz besin eklenmedi.</p>'
  return `<section class="meal">${head}${table}${meal.note ? `<p class="under">${note(meal.note)}</p>` : ''}</section>`
}

function totalHtml(total: NonNullable<SheetDay['total']>): string {
  const target = total.target ? `<tr class="target"><td>Hedef</td>${cells(macroCells(total.target))}</tr>` : ''
  return `<section class="meal"><div class="head"><h2>GÜNÜN TOPLAMI</h2></div><table><tr><th></th>${COLUMNS}</tr><tr><td>${total.label}</td>${cells(macroCells(total.written))}</tr>${target}</table></section>`
}

const CSS = `
  * { box-sizing: border-box; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: Jost, -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #111; background: #fff; font-size: 10.8pt; }
  .top, .foot { display: flex; justify-content: space-between; align-items: baseline; color: #555; font-size: 9.5pt; }
  .top b { color: #111; font-size: 12pt; font-weight: 800; }
  .foot { font-size: 8.5pt; margin-top: 22.7pt; }
  .day + .day { break-before: page; page-break-before: always; }
  /* Room above the capitals, or the dots of İ and Ü are left on the page before. */
  h1 { font-weight: 800; font-size: 38pt; line-height: 1.35; margin: 18pt 0 0; letter-spacing: -.5px; }
  .day + .day h1 { margin-top: 0; }
  .sub { color: #555; font-size: 13pt; margin-bottom: 19.8pt; }
  .facts { display: flex; border-top: 2.2pt solid #111; border-bottom: .6pt solid #ddd; padding: 8.5pt 0; align-items: flex-end; }
  .facts div { flex: 1; }
  .facts .big { flex: 1.5; }
  .facts b { display: block; font-weight: 800; font-size: 19pt; line-height: 1.1; }
  .facts .big b { font-size: 30pt; line-height: 1; }
  .facts span { color: #555; font-size: 9.5pt; }
  .bar { display: flex; height: 8.5pt; margin: 12.8pt 0 4.5pt; }
  .bar i { display: block; border-right: 1.7pt solid #fff; }
  .bar i:last-child { border-right: 0; }
  .legend { color: #555; font-size: 9pt; }
  .legend span { margin-right: 17pt; }
  .legend i { display: inline-block; width: 7.4pt; height: 7.4pt; margin-right: 4pt; }
  .meal { margin-top: 18.4pt; break-inside: avoid; page-break-inside: avoid; }
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: 11.3pt; border-bottom: 1.4pt solid #111; padding-bottom: 4pt; }
  h2 { font-weight: 800; font-size: 14.5pt; line-height: 1.15; }
  time { font-weight: 400; font-size: 11pt; color: #555; margin-left: 8.5pt; }
  .head b { font-weight: 800; font-size: 12pt; white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  td, th { border-bottom: .5pt solid #dedede; padding: 4pt 0; text-align: left; vertical-align: top; font-weight: 400; }
  th { color: #555; font-size: 8.5pt; padding: 2.8pt 0; }
  small { display: block; color: #555; font-size: 9.5pt; }
  .amount { width: 96.4pt; text-align: right; padding-left: 8.5pt; }
  .amount.wide { width: 181.4pt; }
  td.amount { font-weight: 800; }
  .num { width: 45.4pt; text-align: right; color: #555; white-space: nowrap; }
  .target td { font-weight: 800; color: #111; }
  .under { color: #555; font-size: 10pt; padding-top: 4.5pt; }
  .coach { background: #f4f4f4; border-radius: 8.5pt; padding: 14.2pt 17pt; margin-top: 22.7pt; font-size: 11pt; line-height: 1.4; break-inside: avoid; page-break-inside: avoid; }
  .coach b { display: block; font-weight: 800; font-size: 13pt; margin-bottom: 2.8pt; }
`

/**
 * An iPhone lays the page out 595 px wide, one px for each point of A4, and takes the margins with the print call
 * (sharePlan); everywhere else a point is a point and the margins stand here.
 */
export function nutritionSheetHtml(memberName: string, plan: NutritionPlan, today: Date, { fontCss = '', onIphone = false }: PrintOptions = {}): string {
  const days = sheetDays(plan)
  const body = days
    .map((day, index) => {
      const title = index === 0 ? 'BESLENME PLANI' : upper(day.title)
      const under = (index === 0 ? [memberName, day.title, plan.name] : [memberName, plan.name]).map(escapeHtml).join(' · ')
      const meals = day.meals.map((meal) => mealHtml(meal, day.hasMacros)).join('') + day.supplements.map((meal) => mealHtml(meal, false)).join('')
      return `<div class="day"><h1>${title}</h1><p class="sub">${under}</p>${figuresHtml(day)}${meals}${day.total ? totalHtml(day.total) : ''}</div>`
    })
    .join('')
  const empty = `<div class="day"><h1>BESLENME PLANI</h1><p class="sub">${escapeHtml(memberName)} · ${escapeHtml(plan.name)}</p><p class="under">Bu plana henüz öğün eklenmedi.</p></div>`
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(memberName)} · Beslenme planı</title>
<style>
${fontCss}
${onIphone ? `@page { margin: 0; }\n${CSS.replace(/([\d.]+)pt\b/g, '$1px')}` : `@page { size: A4; margin: 40pt 45pt; }\n${CSS}`}
</style></head>
<body>
<div class="top"><b>SÜLEYMAN EMRE ARLI</b><span>${today.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
${body || empty}${plan.note ? `<div class="coach"><b>Koçun notu</b>${note(plan.note)}</div>` : ''}
<div class="foot"><span>s2000coaching.me</span></div>
</body></html>`
}
