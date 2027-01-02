/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { colors } from '@/lib/theme'

const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => channel(parseInt(hex.slice(at, at + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** WCAG contrast ratio: 4.5 is the bar for normal-size text. */
function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** The app's own screens; a home-screen widget has its own, smaller, space. */
function screens(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    return entry.isDirectory() ? (entry.name === 'widgets' ? [] : screens(path)) : entry.name.endsWith('.tsx') ? [path] : []
  })
}

describe('the look', () => {
  it('keeps every text colour readable on every surface', () => {
    for (const text of ['textPrimary', 'textSecondary', 'textMuted', 'primary', 'primaryDeep', 'success', 'error', 'warning'] as const) {
      for (const surface of ['canvas', 'surface', 'surfaceElevated', 'surfaceHigh'] as const) {
        expect(contrast(colors[text], colors[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps the label on a filled button readable', () => {
    expect(contrast(colors.onAction, colors.action)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(colors.canvas, colors.textPrimary)).toBeGreaterThanOrEqual(4.5)
  })

  it('uses a short row of text sizes, none under 13', () => {
    const allowed = new Set([13, 15, 17, 20, 24, 30, 40, 48])
    const others = screens('src').flatMap((file) =>
      [...readFileSync(file, 'utf-8').matchAll(/fontSize: (\d+)/g)].filter((match) => !allowed.has(Number(match[1]))).map((match) => `${file}: ${match[1]}`),
    )
    expect(others).toEqual([])
  })
})
