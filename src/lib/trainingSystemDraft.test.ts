import { describe, expect, it } from 'vitest'

import { systemInput } from '@/lib/trainingSystemDraft'
import { systemText } from '@/types/trainingSystem'

describe('systemInput', () => {
  it('trims and drops blank steps', () => {
    expect(systemInput({ name: ' Piramit ', principle: ' Kilo artar. ', steps: [' 12 tekrar ', '', '8 tekrar'] })).toEqual({
      input: { name: 'Piramit', principle: 'Kilo artar.', steps: ['12 tekrar', '8 tekrar'] },
    })
  })
  it('asks for what is missing', () => {
    expect(systemInput({ name: '', principle: 'x', steps: ['a'] })).toEqual({ error: 'Sistemin adını yaz.' })
    expect(systemInput({ name: 'a', principle: ' ', steps: ['a'] })).toEqual({ error: 'Sistemin ilkesini birkaç cümleyle yaz.' })
    expect(systemInput({ name: 'a', principle: 'b', steps: [' '] })).toEqual({ error: 'En az bir adım yaz.' })
  })
  it('limits the steps to twelve', () => {
    expect(systemInput({ name: 'a', principle: 'b', steps: Array.from({ length: 13 }, () => 'x') })).toEqual({ error: 'En fazla 12 adım yazabilirsin.' })
  })
})

describe('systemText', () => {
  it('writes the steps on one line', () => {
    expect(systemText({ name: 'Piramit', steps: ['12 tekrar', '8 tekrar'] })).toBe('Piramit: 12 tekrar · 8 tekrar.')
  })
})
