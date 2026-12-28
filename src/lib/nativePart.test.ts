import { beforeEach, describe, expect, it, vi } from 'vitest'

import { loadWithNativePart } from '@/lib/nativePart'

const installed = vi.hoisted(() => new Set<string>())

vi.mock('expo', () => ({ requireOptionalNativeModule: (name: string) => (installed.has(name) ? {} : null) }))

describe('loadWithNativePart', () => {
  beforeEach(() => installed.clear())

  it('shouldNotLoadTheModuleWhenItsNativePartIsMissing', () => {
    const load = vi.fn(() => 'widget')

    expect(loadWithNativePart('ExpoWidgets', load)).toBeNull()
    expect(load).not.toHaveBeenCalled()
  })

  it('shouldLoadTheModuleWhenItsNativePartExists', () => {
    installed.add('ExpoWidgets')

    expect(loadWithNativePart('ExpoWidgets', () => 'widget')).toBe('widget')
  })

  it('shouldGiveNullWhenLoadingThrows', () => {
    installed.add('ExpoWidgets')

    expect(
      loadWithNativePart('ExpoWidgets', () => {
        throw new Error('broken')
      }),
    ).toBeNull()
  })
})
