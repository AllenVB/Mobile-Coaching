/** One record of a figure: its day (yyyy-mm-dd) and value. */
export interface ProgressPoint {
  date: string
  value: number
}

/** How one figure moved between the first and the last time it was recorded. */
export interface FigureTrend {
  first: ProgressPoint
  last: ProgressPoint
  /** last − first, in the figure's own unit. */
  change: number
  /** change as a share of the first value; null when the first value is zero (nothing to compare to). */
  percent: number | null
  direction: 'up' | 'down' | 'flat'
  /** Whole days between the two records. */
  days: number
  /** How many records the figure has — a trend from two points is thin and says so. */
  count: number
}

const DAY_MS = 86_400_000

/**
 * The trend of one figure over everything the member has recorded. Points are sorted by date here
 * rather than trusted to arrive in order, and a figure with fewer than two records has no trend:
 * a single point is a value, not a movement, so it returns null instead of a flat line.
 *
 * <p>Deliberately says nothing about good or bad. Weight going up is the goal for one member and the
 * opposite for another, and the coach — not this function — knows which.
 */
export function trendOf(points: ProgressPoint[]): FigureTrend | null {
  if (points.length < 2) {
    return null
  }
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date))
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const change = last.value - first.value
  const days = Math.round((Date.parse(last.date) - Date.parse(first.date)) / DAY_MS)

  return {
    first,
    last,
    change,
    percent: first.value === 0 ? null : (change / Math.abs(first.value)) * 100,
    // A movement smaller than rounding noise is "no change", not an arrow.
    direction: Math.abs(change) < 1e-9 ? 'flat' : change > 0 ? 'up' : 'down',
    days,
    count: sorted.length,
  }
}
