import { escapeHtml } from '@/lib/html'
import { nutritionSheetHtml, type PrintOptions } from '@/lib/nutritionHtml'
import { systemText } from '@/types/trainingSystem'
import { INTENSITY_LABELS, weeklyMinutes, type CardioPlan } from '@/types/cardio'
import { DAY_TYPES, hasTargets, mealCalories, mealsOfDay, targetsOf, type NutritionPlan } from '@/types/nutrition'
import { SET_TONE_PAPER, setToneOf } from '@/lib/setTone'
import {
  SET_TYPES,
  clusterText,
  dropText,
  setTypeName,
  setTypeShort,
  supersetLabels,
  type PlanExercise,
  type SetType,
  type TrainingPlan,
} from '@/types/training'

/**
 * The plan as a printable page, which the phone turns into a PDF (expo-print) and shares. It follows the website's PDF
 * (s2000Coaching → frontend/src/lib/pdf/planPdf.ts): a cover with the week at a glance, a band per training day,
 * a card per exercise with its sets coloured by kind, then the meals and the cardio sessions. Pure, so it is tested.
 */

export interface PlanHtmlInput {
  memberName: string
  training?: TrainingPlan | null
  nutrition?: NutritionPlan | null
  cardio?: CardioPlan | null
}

export const BRAND = 'SÜLEYMAN EMRE ARLI · KOÇHUB'

/** "90 sn", "2 dk", "2 dk 30 sn". */
export function restText(seconds: number): string {
  if (seconds < 60) return `${seconds} sn`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest === 0 ? `${minutes} dk` : `${minutes} dk ${rest} sn`
}

/** One box of an exercise's set row: which set, its reps and its kind. */
export interface SetCell {
  label: string
  reps: string
  type: SetType
}

function setTypeOf(type: string | undefined): SetType {
  return SET_TYPES.some((entry) => entry.value === type) ? (type as SetType) : 'NORMAL'
}

/**
 * The sets of an exercise as boxes, in order. Identical working sets fold into one "4 set" box; the older single
 * prescription stays one box. Same rules as the website's PDF.
 */
export function setCellsOf(exercise: PlanExercise): SetCell[] {
  const perSet = exercise.setReps ?? []
  const kinds = exercise.setTypes ?? []
  if (perSet.length === 0) return [{ label: `${exercise.setCount} set`, reps: exercise.reps, type: 'NORMAL' }]
  const marked = kinds.some((kind) => setTypeShort(kind) !== '')
  if (!marked && perSet.every((rep) => rep === perSet[0])) {
    return [{ label: `${perSet.length} set`, reps: perSet[0], type: 'NORMAL' }]
  }
  return perSet.map((rep, index) => ({ label: `${index + 1}. set`, reps: rep, type: setTypeOf(kinds[index]) }))
}

export interface ExerciseNote {
  label: 'Sistem' | 'Süper set' | 'Drop' | 'Küme' | 'Not'
  text: string
}

/** Under an exercise: its training system, superset partner, drops and clusters, then the coach's note. */
export function exerciseNotes(exercise: PlanExercise, nextName?: string): ExerciseNote[] {
  const notes: ExerciseNote[] = []
  if (exercise.system) notes.push({ label: 'Sistem', text: systemText(exercise.system) })
  if (nextName) notes.push({ label: 'Süper set', text: `Bitirince dinlenmeden ${nextName} hareketine geç; dinlenmeyi ikisinden sonra ver.` })
  ;(exercise.drops ?? []).forEach((drop, at) => {
    if (drop) notes.push({ label: 'Drop', text: `${at + 1}. set: ${dropText(drop)}.` })
  })
  for (const cluster of exercise.clusters ?? []) notes.push({ label: 'Küme', text: `${clusterText(cluster).replace(' küme:', ':')}.` })
  if (exercise.note) notes.push({ label: 'Not', text: exercise.note })
  return notes
}

/** The colour of a set's box by its kind, on paper: warm-up/feel pale, working orange, failure/drop deep. */
export const SET_COLORS: Record<SetType, { bg: string; fg: string }> = {
  NORMAL: SET_TONE_PAPER[setToneOf('NORMAL')],
  ISINMA: SET_TONE_PAPER[setToneOf('ISINMA')],
  HISSETME: SET_TONE_PAPER[setToneOf('HISSETME')],
  TUKENIS: SET_TONE_PAPER[setToneOf('TUKENIS')],
  BACKOFF: SET_TONE_PAPER[setToneOf('BACKOFF')],
  DROP: SET_TONE_PAPER[setToneOf('DROP')],
}

function longDate(date: Date): string {
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
}

function number(value: number): string {
  return value.toLocaleString('tr-TR')
}

function stats(input: PlanHtmlInput): { value: string; label: string }[] {
  const list: { value: string; label: string }[] = []
  if (input.training) {
    const exercises = input.training.days.flatMap((day) => day.exercises)
    list.push({ value: String(input.training.days.length), label: 'Gün' }, { value: String(exercises.length), label: 'Hareket' })
  }
  if (input.nutrition) {
    const calories = targetsOf(input.nutrition, 'TRAINING').calories
    if (calories != null) list.push({ value: number(calories), label: 'kcal hedef' })
    if (input.nutrition.waterLiters != null) list.push({ value: `${String(input.nutrition.waterLiters).replace('.', ',')} L`, label: 'Su / gün' })
  }
  if (input.cardio) {
    const minutes = weeklyMinutes(input.cardio)
    list.push(minutes > 0 ? { value: String(minutes), label: 'dk / hafta' } : { value: String(input.cardio.sessions.length), label: 'Seans' })
  }
  return list.slice(0, 4)
}

function exerciseCard(exercise: PlanExercise, index: number, superset: string | undefined, nextName: string | undefined): string {
  const cells = setCellsOf(exercise)
    .map((cell) => {
      const color = SET_COLORS[cell.type]
      const kind = cell.type === 'NORMAL' ? '' : `<span class="kind">${escapeHtml(setTypeName(cell.type))}</span>`
      return `<div class="set" style="background:${color.bg};color:${color.fg}"><span class="setLabel">${escapeHtml(cell.label)}</span><b>${escapeHtml(cell.reps)}</b>${kind}</div>`
    })
    .join('')
  const meta = [
    exercise.targetWeightKg != null ? `${String(exercise.targetWeightKg).replace('.', ',')} kg` : null,
    exercise.restSeconds ? `Dinlenme ${restText(exercise.restSeconds)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const notes = exerciseNotes(exercise, nextName)
    .map((note) => `<div class="note"><span class="noteLabel">${note.label}</span>${escapeHtml(note.text)}</div>`)
    .join('')
  return `<div class="card">
  <div class="cardHead"><span class="badge">${superset ? escapeHtml(superset) : index + 1}</span><span class="exName">${escapeHtml(exercise.exercise.name)}</span>${meta ? `<span class="meta">${escapeHtml(meta)}</span>` : ''}</div>
  <div class="sets">${cells}</div>${notes}
</div>`
}

function trainingHtml(plan: TrainingPlan): string {
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  return `<h2>Antrenman programı · ${escapeHtml(plan.name)}</h2>${plan.note ? `<p class="lead">${escapeHtml(plan.note)}</p>` : ''}${days
    .map((day) => {
      const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)
      const labels = supersetLabels(exercises)
      const cards = exercises
        .map((exercise, index) => exerciseCard(exercise, index, labels.get(exercise.id), exercise.supersetWithNext ? exercises[index + 1]?.exercise.name : undefined))
        .join('')
      return `<section class="day"><div class="band"><span>${day.dayOrder}. gün</span>${escapeHtml(day.name)}</div>${day.note ? `<p class="lead">${escapeHtml(day.note)}</p>` : ''}${cards || '<p class="lead">Bu güne hareket eklenmedi.</p>'}</section>`
    })
    .join('')}`
}

function nutritionHtml(plan: NutritionPlan): string {
  const blocks = DAY_TYPES.map(({ value, label }) => {
    const meals = mealsOfDay(plan, value).sort((a, b) => a.displayOrder - b.displayOrder)
    const targets = targetsOf(plan, value)
    if (meals.length === 0 && !hasTargets(targets)) return ''
    const target = hasTargets(targets)
      ? `<div class="targets">${[
          targets.calories != null ? `<b>${number(targets.calories)}</b> kcal` : null,
          targets.proteinG != null ? `P <b>${targets.proteinG}</b> g` : null,
          targets.carbsG != null ? `K <b>${targets.carbsG}</b> g` : null,
          targets.fatG != null ? `Y <b>${targets.fatG}</b> g` : null,
        ]
          .filter(Boolean)
          .join(' · ')}</div>`
      : ''
    const mealCards = meals
      .map((meal) => {
        const rows = [...meal.items]
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map(
            (item) =>
              `<tr><td>${escapeHtml(item.name)}${item.note ? `<div class="small">${escapeHtml(item.note)}</div>` : ''}</td><td class="amount">${escapeHtml(item.amount ?? '')}</td><td class="num">${item.calories ?? ''}</td></tr>`,
          )
          .join('')
        const kcal = mealCalories(meal)
        return `<div class="card"><div class="cardHead"><span class="exName">${escapeHtml(meal.name)}</span><span class="meta">${[meal.timeHint, kcal > 0 ? `${number(kcal)} kcal` : null].filter(Boolean).map((part) => escapeHtml(String(part))).join(' · ')}</span></div>${rows ? `<table>${rows}</table>` : ''}${meal.note ? `<div class="note"><span class="noteLabel">Not</span>${escapeHtml(meal.note)}</div>` : ''}</div>`
      })
      .join('')
    return `<section class="day"><div class="band">${escapeHtml(label)}</div>${target}${mealCards}</section>`
  }).join('')
  return `<h2>Beslenme programı · ${escapeHtml(plan.name)}</h2>${plan.note ? `<p class="lead">${escapeHtml(plan.note)}</p>` : ''}${blocks}`
}

function cardioHtml(plan: CardioPlan): string {
  const rows = plan.sessions
    .map(
      (session) =>
        `<tr><td>${escapeHtml(session.dayLabel ?? '')}</td><td><b>${escapeHtml(session.activity)}</b>${session.target ? `<div class="small">${escapeHtml(session.target)}</div>` : ''}${session.note ? `<div class="small">${escapeHtml(session.note)}</div>` : ''}</td><td class="num">${session.durationMinutes != null ? `${session.durationMinutes} dk` : ''}</td><td>${session.intensity ? INTENSITY_LABELS[session.intensity] : ''}</td></tr>`,
    )
    .join('')
  return `<h2>Kardiyo planı · ${escapeHtml(plan.name)}</h2>${plan.note ? `<p class="lead">${escapeHtml(plan.note)}</p>` : ''}<div class="card"><table><tr class="head"><td>Gün</td><td>Aktivite</td><td class="num">Süre</td><td>Şiddet</td></tr>${rows}</table></div>`
}

/** One set as a box on the training sheet: "1. SET" (or the kind, marked) above, the reps big. */
export interface SetChip {
  label: string
  reps: string
  marked: boolean
}

/** One box per set, in order; an exercise written the older way (a count and one reps) repeats that reps. */
export function chipsOf(exercise: PlanExercise): SetChip[] {
  const perSet = exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps : Array.from({ length: exercise.setCount }, () => exercise.reps)
  return perSet.map((reps, index) => {
    const kind = setTypeShort(exercise.setTypes?.[index])
    return { label: kind ? kind.toLocaleUpperCase('tr-TR') : `${index + 1}. SET`, reps, marked: kind !== '' }
  })
}

/** Labelled lines under an exercise's boxes: rest, target weight, then drops, clusters and the coach's note. */
export function detailsOf(exercise: PlanExercise): { label: string; text: string }[] {
  const lines: { label: string; text: string }[] = []
  if (exercise.restSeconds != null && exercise.restSeconds > 0) lines.push({ label: 'Dinlenme', text: restText(exercise.restSeconds) })
  if (exercise.targetWeightKg != null && exercise.targetWeightKg > 0) lines.push({ label: 'Hedef', text: `${String(exercise.targetWeightKg).replace('.', ',')} kg` })
  for (const note of exerciseNotes(exercise)) lines.push({ label: note.label, text: note.text })
  return lines
}

/** The part of a day's name worth printing next to "1. GÜN": nothing when the name only repeats the number. */
export function dayTitle(name: string): string {
  const trimmed = name.trim()
  return /^(\d+\s*\.?\s*)?gün\s*\d*$/i.test(trimmed) ? '' : trimmed
}

/** The training plan alone: dark pages, days one under another, every set in its own box (the site's PDF). */
function trainingSheet(input: PlanHtmlInput, plan: TrainingPlan, today: Date): string {
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  const exerciseCount = days.reduce((total, day) => total + day.exercises.length, 0)
  const setCount = days.reduce((total, day) => total + day.exercises.reduce((sum, exercise) => sum + chipsOf(exercise).length, 0), 0)
  const cards = days
    .map((day, dayIndex) => {
      const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)
      const labels = supersetLabels(exercises)
      const title = dayTitle(day.name)
      const rows = exercises
        .map((exercise) => {
          const tag = labels.get(exercise.id)
          const chips = chipsOf(exercise)
            .map((chip) => `<div class="chip${chip.marked ? ' marked' : ''}"><i>${escapeHtml(chip.label)}</i><b>${escapeHtml(chip.reps)}</b></div>`)
            .join('')
          const details = detailsOf(exercise)
            .map((detail) => `<div class="detail"><em>${escapeHtml(detail.label)}</em><span>${escapeHtml(detail.text)}</span></div>`)
            .join('')
          return `<div class="row"><div class="rowName">${tag ? `<span class="tag">${escapeHtml(tag)}</span>` : ''}<b>${escapeHtml(exercise.exercise.name)}</b><div class="count">${chipsOf(exercise).length} SET</div></div><div class="rowSets"><div class="chips">${chips}</div>${details}</div></div>`
        })
        .join('')
      return `<section class="dayCard"><div class="dayHead"><span class="dayTag">${dayIndex + 1}. GÜN</span>${title ? `<span class="dayName">${escapeHtml(title)}</span>` : ''}</div>${day.note ? `<p class="dayNote">${escapeHtml(day.note)}</p>` : ''}${rows || '<p class="dayNote">Bu güne hareket eklenmedi.</p>'}</section>`
    })
    .join('')
  const usesSuperset = days.some((day) => day.exercises.some((exercise) => exercise.supersetWithNext))
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(input.memberName)} · Antrenman programı</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { background: #0c0b0a; margin: 0; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #faf4ee; font-size: 11px; padding: 14mm 12mm; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; }
  .who, .brand { color: #ff6b2c; font-size: 9px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; }
  .site { color: #968c85; font-size: 9px; text-align: right; margin-top: 4px; }
  h1 { font-size: 24px; margin: 6px 0 4px; letter-spacing: .3px; }
  h1 span { color: #ff6b2c; }
  .sub { color: #968c85; font-size: 10.5px; margin-bottom: 14px; }
  .dayCard { background: #181615; border: 1px solid #2e2a28; border-radius: 12px; padding: 0 14px 4px; margin-bottom: 14px; break-inside: avoid; }
  .dayHead { display: flex; align-items: center; gap: 10px; padding: 12px 0 10px; border-bottom: 1px solid #2e2a28; }
  .dayTag { background: #ff6b2c; color: #fff; font-size: 10px; font-weight: 800; letter-spacing: 1.4px; border-radius: 6px; padding: 4px 10px; }
  .dayName { color: #968c85; font-size: 10px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase; }
  .dayNote { color: #968c85; margin: 8px 0; }
  .row { display: flex; gap: 16px; padding: 12px 0; border-top: 1px solid #2e2a28; }
  .row:first-of-type { border-top: 0; }
  .rowName { width: 31%; flex: none; }
  .rowName b { font-size: 12.5px; }
  .tag { background: #3a241a; color: #ff6b2c; font-size: 8px; font-weight: 800; border-radius: 4px; padding: 1px 5px; margin-right: 5px; }
  .count { color: #ff6b2c; font-size: 9px; font-weight: 800; letter-spacing: 1px; margin-top: 4px; }
  .rowSets { flex: 1; min-width: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; }
  .chip { background: #262321; border-radius: 7px; width: 58px; padding: 5px 0 6px; text-align: center; }
  .chip i { display: block; font-style: normal; color: #685f5b; font-size: 7.5px; font-weight: 800; letter-spacing: .6px; }
  .chip b { display: block; font-size: 15px; margin-top: 2px; }
  .chip.marked { background: #3a241a; }
  .chip.marked i { color: #ff6b2c; }
  .detail { display: flex; gap: 8px; margin-top: 5px; font-size: 9.5px; color: #968c85; }
  .detail em { flex: none; width: 52px; font-style: normal; color: #ff6b2c; font-size: 7.5px; font-weight: 800; letter-spacing: .6px; text-transform: uppercase; padding-top: 2px; }
  .foot { color: #685f5b; font-size: 8.5px; margin-top: 8px; border-top: 1px solid #2e2a28; padding-top: 8px; }
</style></head>
<body>
<div class="top"><div><div class="who">${escapeHtml(input.memberName)}</div></div><div><div class="brand">${escapeHtml(BRAND)}</div><div class="site">s2000coaching.me</div></div></div>
<h1>${days.length} GÜNLÜK ANTRENMAN <span>PROGRAMI</span></h1>
<div class="sub">${escapeHtml(plan.name)} · ${days.length} gün · ${exerciseCount} hareket · ${setCount} set</div>
${plan.note ? `<p class="dayNote">${escapeHtml(plan.note)}</p>` : ''}${cards || '<p class="dayNote">Henüz gün eklenmedi.</p>'}
<div class="foot">s2000coaching.me · ${escapeHtml(longDate(today))}${usesSuperset ? ' · A1/A2: süper set, dinlenmeden arka arkaya' : ''} · Kutular: setlerin tekrarı</div>
</body></html>`
}

export function planHtml(input: PlanHtmlInput, today = new Date(), print: PrintOptions = {}): string {
  if (input.training && !input.nutrition && !input.cardio) return trainingSheet(input, input.training, today)
  if (input.nutrition && !input.training && !input.cardio) return nutritionSheetHtml(input.memberName, input.nutrition, today, print)
  const parts = [input.training ? trainingHtml(input.training) : '', input.nutrition ? nutritionHtml(input.nutrition) : '', input.cardio ? cardioHtml(input.cardio) : '']
  const body = parts.join('') || '<p class="lead">Henüz atanmış bir plan yok.</p>'
  const figures = stats(input)
    .map((stat) => `<div class="stat"><b>${escapeHtml(stat.value)}</b><span>${escapeHtml(stat.label)}</span></div>`)
    .join('')
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(input.memberName)} · Program</title>
<style>
  @page { margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #181615; background: #f9f7f4; margin: 0; font-size: 11px; }
  .cover { background: #151312; color: #faf4ee; border-radius: 14px; padding: 22px 22px 18px; margin-bottom: 18px; }
  .brand { color: #ff6b2c; font-size: 9px; font-weight: 800; letter-spacing: 2px; }
  .cover h1 { font-size: 26px; margin: 8px 0 2px; }
  .cover .sub { color: #b9a99e; font-size: 11px; }
  .stats { display: flex; gap: 10px; margin-top: 14px; }
  .stat { flex: 1; background: #241d1b; border-radius: 10px; padding: 8px 10px; }
  .stat b { display: block; font-size: 18px; color: #ff6b2c; }
  .stat span { color: #b9a99e; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; }
  h2 { font-size: 15px; margin: 18px 0 8px; }
  .lead { color: #7c7570; margin: 4px 0 8px; }
  .day { break-inside: auto; }
  .band { background: #de5424; color: #fff; font-weight: 800; border-radius: 8px; padding: 7px 10px; margin: 12px 0 8px; font-size: 12px; }
  .band span { opacity: .8; margin-right: 8px; font-weight: 700; }
  .card { background: #fff; border: 1px solid #e8e3de; border-radius: 10px; padding: 9px 10px; margin-bottom: 7px; break-inside: avoid; }
  .cardHead { display: flex; align-items: baseline; gap: 8px; }
  .badge { background: #181615; color: #fff; border-radius: 6px; min-width: 20px; text-align: center; font-weight: 800; padding: 1px 5px; }
  .exName { font-weight: 800; font-size: 12px; flex: 1; }
  .meta { color: #7c7570; font-size: 10px; white-space: nowrap; }
  .sets { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }
  .set { border-radius: 7px; padding: 4px 7px; display: flex; gap: 5px; align-items: baseline; }
  .setLabel { font-size: 9px; opacity: .75; }
  .kind { font-size: 8px; font-weight: 800; text-transform: uppercase; letter-spacing: .5px; }
  .note { color: #4a3c36; font-size: 10px; margin-top: 5px; }
  .noteLabel { color: #de5424; font-weight: 800; margin-right: 6px; text-transform: uppercase; font-size: 8.5px; letter-spacing: .5px; }
  .targets { background: #f5f2ef; border-radius: 8px; padding: 6px 10px; margin-bottom: 7px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  td { padding: 4px 4px; border-top: 1px solid #f0ebe6; vertical-align: top; }
  tr.head td { color: #7c7570; font-weight: 700; border-top: 0; }
  .amount { color: #4a3c36; white-space: nowrap; }
  .num { text-align: right; white-space: nowrap; }
  .small { color: #7c7570; font-size: 9.5px; }
  .footer { color: #a8a19c; font-size: 9px; text-align: center; margin-top: 16px; }
</style></head>
<body>
<div class="cover"><div class="brand">${escapeHtml(BRAND)}</div><h1>${escapeHtml(input.memberName)}</h1><div class="sub">Sana özel hazırlandı · ${escapeHtml(longDate(today))}</div>${figures ? `<div class="stats">${figures}</div>` : ''}</div>
${body}
<div class="footer">${escapeHtml(input.memberName)} · ${escapeHtml(longDate(today))} · s2000coaching.me</div>
</body></html>`
}

/** "program-antrenman-ayse.pdf": no spaces or Turkish letters, so every app takes it. */
export function pdfFileName(kind: string, memberName: string, prefix = 'program'): string {
  const ascii = (text: string) =>
    text
      .toLocaleLowerCase('tr-TR')
      .replace(/ç/g, 'c')
      .replace(/ğ/g, 'g')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ş/g, 's')
      .replace(/ü/g, 'u')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  return `${prefix}-${ascii(kind)}-${ascii(memberName.split(/\s+/)[0] ?? 'uye') || 'uye'}.pdf`
}
