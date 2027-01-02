import { describe, expect, it } from 'vitest'

import { escapeHtml } from '@/lib/html'
import { chipsOf, dayTitle, detailsOf, exerciseNotes, pdfFileName, planHtml, restText, setCellsOf } from '@/lib/planHtml'
import type { CardioPlan } from '@/types/cardio'
import type { NutritionPlan } from '@/types/nutrition'
import type { PlanExercise, TrainingPlan } from '@/types/training'

function exercise(overrides: Partial<PlanExercise> = {}): PlanExercise {
  return {
    id: 'e1',
    exercise: { id: 'x1', name: 'Squat' } as PlanExercise['exercise'],
    displayOrder: 0,
    setCount: 3,
    reps: '8-10',
    targetWeightKg: null,
    restSeconds: null,
    note: null,
    lastPerformed: [],
    ...overrides,
  }
}

describe('set boxes', () => {
  it('keeps an older single prescription as one box', () => {
    expect(setCellsOf(exercise())).toEqual([{ label: '3 set', reps: '8-10', type: 'NORMAL' }])
  })

  it('folds identical working sets into one box', () => {
    expect(setCellsOf(exercise({ setReps: ['10', '10', '10'], setTypes: ['NORMAL', 'NORMAL', 'NORMAL'] }))).toEqual([
      { label: '3 set', reps: '10', type: 'NORMAL' },
    ])
  })

  it('names each set when kinds differ', () => {
    const cells = setCellsOf(exercise({ setReps: ['12', '8'], setTypes: ['ISINMA', 'NORMAL'] }))
    expect(cells).toEqual([
      { label: '1. set', reps: '12', type: 'ISINMA' },
      { label: '2. set', reps: '8', type: 'NORMAL' },
    ])
  })
})

describe('notes and text', () => {
  it('writes the superset partner, then the coach’s note', () => {
    const notes = exerciseNotes(exercise({ note: 'Dizler dışa' }), 'Leg curl')
    expect(notes.map((note) => note.label)).toEqual(['Süper set', 'Not'])
    expect(notes[0].text).toContain('Leg curl')
  })

  it('writes rest times the Turkish way', () => {
    expect(restText(45)).toBe('45 sn')
    expect(restText(120)).toBe('2 dk')
    expect(restText(150)).toBe('2 dk 30 sn')
  })

  it('escapes what people typed', () => {
    expect(escapeHtml('<b>"Ali" & Veli\'</b>')).toBe('&lt;b&gt;&quot;Ali&quot; &amp; Veli&#39;&lt;/b&gt;')
  })
})

describe('training sheet', () => {
  it('makes one box per set, naming marked kinds', () => {
    expect(chipsOf(exercise({ setReps: ['15', '8'], setTypes: ['ISINMA', 'NORMAL'] }))).toEqual([
      { label: 'ISINMA', reps: '15', marked: true },
      { label: '2. SET', reps: '8', marked: false },
    ])
    expect(chipsOf(exercise({ setReps: [], setCount: 2, reps: '8-12' })).map((chip) => chip.reps)).toEqual(['8-12', '8-12'])
  })

  it('explains an exercise: rest, target weight, then the coach’s note', () => {
    expect(detailsOf(exercise())).toEqual([])
    expect(detailsOf(exercise({ restSeconds: 90, targetWeightKg: 40, note: 'Yavaş in' }))).toEqual([
      { label: 'Dinlenme', text: '1 dk 30 sn' },
      { label: 'Hedef', text: '40 kg' },
      { label: 'Not', text: 'Yavaş in' },
    ])
  })

  it('leaves out a day name that only repeats its number', () => {
    expect(dayTitle('Gün 2')).toBe('')
    expect(dayTitle('Göğüs • Biceps')).toBe('Göğüs • Biceps')
  })

  it('draws the training plan alone as dark day cards', () => {
    const plan = {
      id: 't', name: 'Hipertrofi', note: null, template: false, active: true, updatedAt: '2026-12-01T00:00:00Z',
      days: [{ id: 'd1', dayOrder: 1, name: 'Göğüs', note: null, lastPerformedOn: null, exercises: [exercise({ setReps: ['10', '8'], restSeconds: 90 })] }],
    } as TrainingPlan
    const html = planHtml({ memberName: 'Ayşe', training: plan }, new Date('2026-12-02T10:00:00Z'))
    expect(html).toContain('1 GÜNLÜK ANTRENMAN')
    expect(html).toContain('1. GÜN')
    expect(html).toContain('2. SET')
    expect(html).toContain('Dinlenme')
    expect(html).toContain('2 Aralık 2026')
  })
})

describe('plan page', () => {
  const training: TrainingPlan = {
    id: 't',
    name: 'Hipertrofi <A>',
    note: null,
    template: false,
    active: true,
    updatedAt: '2026-12-01T00:00:00Z',
    days: [{ id: 'd1', dayOrder: 1, name: 'Bacak', note: null, lastPerformedOn: null, exercises: [exercise({ restSeconds: 90, targetWeightKg: 62.5 })] }],
  }
  const nutrition = {
    id: 'n',
    name: 'Kesim',
    note: null,
    targetCalories: 2200,
    targetProteinG: 180,
    targetCarbsG: null,
    targetFatG: null,
    restTargetCalories: null,
    restTargetProteinG: null,
    restTargetCarbsG: null,
    restTargetFatG: null,
    waterLiters: 3.5,
    meals: [
      {
        id: 'm1',
        displayOrder: 0,
        name: 'Kahvaltı',
        timeHint: '08:00',
        note: null,
        kind: 'MEAL',
        dayType: 'TRAINING',
        items: [{ id: 'i1', displayOrder: 0, name: 'Yumurta', amount: '3 adet', calories: 210, proteinG: 18, carbsG: 1, fatG: 15, note: null }],
      },
    ],
  } as unknown as NutritionPlan
  const cardio = {
    id: 'c',
    name: 'Kardiyo',
    note: null,
    sessions: [{ id: 's1', dayLabel: 'Pazartesi', activity: 'Yürüyüş', durationMinutes: 40, intensity: 'HAFIF', target: null, note: null }],
  } as unknown as CardioPlan

  it('puts every assigned plan on the page, with the week at a glance', () => {
    const html = planHtml({ memberName: 'Ayşe Yılmaz', training, nutrition, cardio }, new Date('2026-12-02T10:00:00Z'))
    expect(html).toContain('Ayşe Yılmaz')
    expect(html).toContain('Hipertrofi &lt;A&gt;')
    expect(html).toContain('Squat')
    expect(html).toContain('Dinlenme 1 dk 30 sn')
    expect(html).toContain('62,5 kg')
    expect(html).toContain('Yumurta')
    expect(html).toContain('2.200')
    expect(html).toContain('3,5 L')
    expect(html).toContain('Yürüyüş')
    expect(html).toContain('40 dk')
    expect(html).toContain('2 Aralık 2026')
  })

  it('says so when nothing is assigned', () => {
    expect(planHtml({ memberName: 'Ali' })).toContain('Henüz atanmış bir plan yok.')
  })
})

describe('file name', () => {
  it('has no spaces or Turkish letters', () => {
    expect(pdfFileName('Antrenman', 'Şükrü Öztürk')).toBe('program-antrenman-sukru.pdf')
    expect(pdfFileName('Beslenme', 'Işıl')).toBe('program-beslenme-isil.pdf')
  })
})
