import { signedText } from '@/lib/home'
import { daysBetween, type LiftPoint } from '@/lib/liftProgress'
import { escapeHtml } from '@/lib/html'
import { BRAND } from '@/lib/planHtml'
import type { ProgressReport } from '@/lib/progressReport'

/**
 * The monthly progress report as one light, printable page (website: lib/pdf/progressPdf.ts): body measures, training,
 * the lifts with their 1RM line, and the weekly check-ins. The coach's copy ends with room for a note.
 */

const number = (value: number) => value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
const signed = (value: number, unit: string) => `${signedText(value)} ${unit}`
const scale = (value: number | null) => (value === null ? '—' : `${number(value)} / 5`)

function day(iso: string, withYear = false): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) })
}

const LINE_W = 120
const LINE_H = 26

/** The lift's workouts as a small line, on a real time axis. */
function sparkline(points: readonly LiftPoint[]): string {
  const values = points.map((point) => point.estimatedOneRepMaxKg)
  const low = Math.min(...values)
  const spread = Math.max(...values) - low || 1
  const first = points[0].on
  const span = Math.max(1, daysBetween(first, points[points.length - 1].on))
  const at = points.map((point) => ({
    x: Math.round((4 + (daysBetween(first, point.on) / span) * (LINE_W - 8)) * 10) / 10,
    y: Math.round((LINE_H - 4 - ((point.estimatedOneRepMaxKg - low) / spread) * (LINE_H - 8)) * 10) / 10,
  }))
  const last = at[at.length - 1]
  return `<svg width="${LINE_W}" height="${LINE_H}" viewBox="0 0 ${LINE_W} ${LINE_H}"><polyline points="${at.map(({ x, y }) => `${x},${y}`).join(' ')}" fill="none" stroke="#de5424" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last.x}" cy="${last.y}" r="3" fill="#de5424"/></svg>`
}

/** Cells are HTML already; whatever a person typed is escaped where the row is written. */
function table(head: string[], rows: string[][]): string {
  const cells = (row: string[], tag: 'th' | 'td') => row.map((cell, index) => `<${tag}${index > 0 ? ' class="num"' : ''}>${cell}</${tag}>`).join('')
  return `<table><thead><tr>${cells(head, 'th')}</tr></thead><tbody>${rows.map((row) => `<tr>${cells(row, 'td')}</tr>`).join('')}</tbody></table>`
}

export function progressHtml(report: ProgressReport, { coach }: { coach: boolean }): string {
  const name = escapeHtml(report.memberName)
  const { workouts, checkIns } = report
  const weight = report.measurements.find((measure) => measure.unit === 'kg')
  const figures = [
    { value: String(workouts.days), label: 'Antrenman günü' },
    { value: `${workouts.activeWeeks} / 4`, label: 'Aktif hafta' },
    ...(weight ? [{ value: signed(weight.change, 'kg'), label: 'Kilo değişimi' }] : []),
    { value: String(checkIns.count), label: 'Haftalık takip' },
  ]
  const measures =
    report.measurements.length === 0
      ? '<p>Bu dönemde karşılaştırılacak iki ölçüm yok. Düzenli ölçüm girmek değişimi görünür kılar.</p>'
      : table(
          ['Ölçü', 'Başlangıç', 'Son', 'Değişim'],
          report.measurements.map((measure) => [measure.label, `${number(measure.start)} ${measure.unit}`, `${number(measure.end)} ${measure.unit}`, `<b>${signed(measure.change, measure.unit)}</b>`]),
        )
  const lifts =
    report.lifts.length === 0
      ? '<p>Bu dönemde en az iki kez yapılıp kilosu yazılan hareket yok.</p>'
      : table(
          ['Hareket', 'Gidişat', 'İlk 1RM', 'Son 1RM', 'Fark'],
          report.lifts.map((lift) => [
            `${escapeHtml(lift.exercise)}<div class="small">${lift.sessions} antrenman</div>`,
            sparkline(lift.points),
            `${number(lift.firstKg)} kg`,
            `${number(lift.lastKg)} kg`,
            `<b>${signed(lift.change, 'kg')}</b>`,
          ]),
        )
  const weekly =
    checkIns.count === 0
      ? '<p>Bu dönemde haftalık takip girilmedi.</p>'
      : table(
          ['Girilen hafta', 'Uyku', 'Stres', 'Enerji', 'Açlık', 'Beslenme uyumu'],
          [[String(checkIns.count), scale(checkIns.sleep), scale(checkIns.stress), scale(checkIns.energy), scale(checkIns.hunger), checkIns.adherence === null ? '—' : `%${number(checkIns.adherence)}`]],
        )
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} · Aylık ilerleme raporu</title>
<style>
  @page { margin: 14mm 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #181615; margin: 0; font-size: 12px; }
  .cover { background: #151312; color: #faf4ee; border-radius: 14px; padding: 22px; margin-bottom: 18px; }
  .brand { color: #ff6b2c; font-size: 9px; font-weight: 800; letter-spacing: 2px; }
  h1 { font-size: 26px; margin: 8px 0 2px; }
  .sub { color: #b9a99e; }
  .stats { display: flex; gap: 10px; margin-top: 14px; }
  .stat { flex: 1; background: #241d1b; border-radius: 10px; padding: 8px 10px; }
  .stat b { display: block; font-size: 18px; color: #ff6b2c; }
  .stat span { color: #b9a99e; font-size: 9.5px; }
  section { break-inside: avoid; margin-bottom: 18px; }
  h2 { font-size: 15px; margin: 0 0 6px; }
  p { color: #7c7570; margin: 4px 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 6px 4px; border-bottom: 1px solid #e8e3de; vertical-align: middle; }
  th { color: #7c7570; font-size: 10px; font-weight: 700; }
  .num { text-align: right; white-space: nowrap; }
  tr { break-inside: avoid; }
  .small { color: #7c7570; font-size: 10px; }
  .line { border-bottom: 1px solid #d8d1ca; height: 28px; }
  .footer { color: #a8a19c; font-size: 9px; text-align: center; margin-top: 16px; }
</style></head>
<body>
<div class="cover"><div class="brand">${escapeHtml(BRAND)}</div><h1>${name}</h1><div class="sub">Aylık ilerleme raporu · ${day(report.from)} – ${day(report.to, true)}</div><div class="stats">${figures.map((figure) => `<div class="stat"><b>${figure.value}</b><span>${figure.label}</span></div>`).join('')}</div></div>
<section><h2>Vücut ölçüleri</h2>${measures}</section>
<section><h2>Antrenman</h2>${table(
    ['', 'Son 30 gün', 'Önceki 30 gün'],
    [
      ['Antrenman günü', String(workouts.days), String(workouts.previousDays)],
      ['Toplam set', workouts.sets.toLocaleString('tr-TR'), ''],
      ['Kaldırılan toplam ağırlık', `${workouts.volumeKg.toLocaleString('tr-TR')} kg`, ''],
    ],
  )}</section>
<section><h2>Güç gelişimi</h2>${lifts}<p class="small">1RM: bir tekrarda kaldırabileceğin tahmini en yüksek ağırlık. Her antrenmanın en güçlü setinden hesaplanır.</p></section>
<section><h2>Haftalık takip</h2>${weekly}</section>
${coach ? `<section><h2>Koçun notu</h2>${'<div class="line"></div>'.repeat(5)}</section>` : ''}
<div class="footer">${name} · ${day(report.to, true)} · s2000coaching.me</div>
</body></html>`
}
