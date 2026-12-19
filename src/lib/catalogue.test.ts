import { describe, expect, it } from 'vitest'

import type { Exercise } from '@/types/training'

import { catalogueMatches, filterCatalogue } from './catalogue'

const ex = (name: string) => ({ id: name, name }) as Exercise
const catalogue = [ex('Squat'), ex('Bench Press'), ex('İncline Dumbbell Press'), ex('Front Squat'), ex('Şınav')]

describe('catalogue', () => {
  it('should list alphabetically and search without accents', () => {
    expect(filterCatalogue(catalogue, '').map((entry) => entry.name)).toEqual(['Bench Press', 'Front Squat', 'İncline Dumbbell Press', 'Squat', 'Şınav'])
    expect(filterCatalogue(catalogue, 'incline').map((entry) => entry.name)).toEqual(['İncline Dumbbell Press'])
    expect(filterCatalogue(catalogue, 'sinav').map((entry) => entry.name)).toEqual(['Şınav'])
  })

  it('should offer names that start with the typed text first', () => {
    expect(catalogueMatches(catalogue, 'squ').map((entry) => entry.name)).toEqual(['Squat', 'Front Squat'])
    expect(catalogueMatches(catalogue, 'press', 1).map((entry) => entry.name)).toEqual(['Bench Press'])
  })

  it('should offer nothing for an empty field or an exact name', () => {
    expect(catalogueMatches(catalogue, '  ')).toEqual([])
    expect(catalogueMatches(catalogue, 'squat')).toEqual([])
  })
})
