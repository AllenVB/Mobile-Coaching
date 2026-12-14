import { describe, expect, it } from 'vitest'

import { DRAFT_KEEP_DAYS, draftStillWanted, fitDraft, isBlank, readDraft, removeDraft, writeDraft, type WorkoutDraft } from './workoutDraft'
import type { KeyValueStore } from './offline'
import type { PlanDay } from '@/types/training'

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => {
      data.set(key, value)
    },
    removeItem: async (key) => {
      data.delete(key)
    },
  }
}

const draft = (savedAt: number, sentSignature: string | null = null): WorkoutDraft => ({
  cells: { e1: [{ weightKg: '80', reps: '8' }] },
  note: '',
  savedAt,
  sentSignature,
})

const day = {
  id: 'd1',
  dayOrder: 1,
  name: 'Göğüs',
  note: null,
  lastPerformedOn: null,
  exercises: [
    { id: 'e1', setCount: 3, setReps: [], reps: '8' },
    { id: 'e2', setCount: 2, setReps: [], reps: '10' },
  ],
} as unknown as PlanDay

describe('draft storage', () => {
  it('shouldReadBackWhatWasWrittenForThatDayAndDate', async () => {
    const store = memoryStore()

    await writeDraft(store, 'm1', 'd1', '2026-12-14', draft(1000), 1000)

    expect(await readDraft(store, 'm1', 'd1', '2026-12-14')).toEqual(draft(1000))
    expect(await readDraft(store, 'm1', 'd1', '2026-12-13')).toBeNull()
    expect(await readDraft(store, 'm2', 'd1', '2026-12-14')).toBeNull()
  })

  it('shouldDropDraftsOlderThanTheKeepWindowOnWrite', async () => {
    const store = memoryStore()
    const day0 = 0
    const later = (DRAFT_KEEP_DAYS + 1) * 24 * 60 * 60 * 1000

    await writeDraft(store, 'm1', 'd1', '2026-11-01', draft(day0), day0)
    await writeDraft(store, 'm1', 'd1', '2026-12-14', draft(later), later)

    expect(await readDraft(store, 'm1', 'd1', '2026-11-01')).toBeNull()
    expect(await readDraft(store, 'm1', 'd1', '2026-12-14')).not.toBeNull()
  })

  it('shouldRemoveOnlyThatDraft', async () => {
    const store = memoryStore()
    await writeDraft(store, 'm1', 'd1', '2026-12-14', draft(1), 1)
    await writeDraft(store, 'm1', 'd2', '2026-12-14', draft(1), 1)

    await removeDraft(store, 'm1', 'd1', '2026-12-14')

    expect(await readDraft(store, 'm1', 'd1', '2026-12-14')).toBeNull()
    expect(await readDraft(store, 'm1', 'd2', '2026-12-14')).not.toBeNull()
  })

  it('shouldTreatUnreadableStorageAsNoDraft', async () => {
    const store = memoryStore()
    store.data.set('s2000.workoutDrafts.m1', '{broken')

    expect(await readDraft(store, 'm1', 'd1', '2026-12-14')).toBeNull()
  })
})

describe('fitDraft', () => {
  it('shouldKeepTypedBoxesAndFitTheCurrentSetCounts', () => {
    const fitted = fitDraft(day, { e1: [{ weightKg: '80', reps: '8' }], gone: [{ weightKg: '1', reps: '1' }] })

    expect(fitted).toEqual({
      e1: [{ weightKg: '80', reps: '8' }, { weightKg: '', reps: '' }, { weightKg: '', reps: '' }],
      e2: [{ weightKg: '', reps: '' }, { weightKg: '', reps: '' }],
    })
  })
})

describe('isBlank', () => {
  it('shouldBeBlankWithNoBoxAndNoNote', () => {
    expect(isBlank({ e1: [{ weightKg: ' ', reps: '' }] }, '')).toBe(true)
    expect(isBlank({ e1: [{ weightKg: '80', reps: '' }] }, '')).toBe(false)
    expect(isBlank({ e1: [{ weightKg: '', reps: '' }] }, 'yorgundum')).toBe(false)
  })
})

describe('draftStillWanted', () => {
  it('shouldOpenANeverSentDraftAlways', () => {
    expect(draftStillWanted(draft(1, null), false)).toBe(true)
  })

  it('shouldDropASentDraftWhoseLogWasDeleted', () => {
    expect(draftStillWanted(draft(1, '{}'), false)).toBe(false)
    expect(draftStillWanted(draft(1, '{}'), true)).toBe(true)
  })
})
