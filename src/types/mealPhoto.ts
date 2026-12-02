/** Which meal of the day a photo is of; the order a day runs. */
export type MealSlot = 'KAHVALTI' | 'ARA_OGUN' | 'OGLE' | 'ANTRENMAN' | 'AKSAM' | 'GECE'

export const MEAL_SLOTS: readonly { value: MealSlot; label: string }[] = [
  { value: 'KAHVALTI', label: 'Kahvaltı' },
  { value: 'ARA_OGUN', label: 'Ara öğün' },
  { value: 'OGLE', label: 'Öğle' },
  { value: 'ANTRENMAN', label: 'Antrenman' },
  { value: 'AKSAM', label: 'Akşam' },
  { value: 'GECE', label: 'Gece' },
]

export const slotLabel = (slot: MealSlot): string => MEAL_SLOTS.find((item) => item.value === slot)?.label ?? slot

/** One photographed meal; the image itself is fetched from its own address. */
export interface MealPhoto {
  id: string
  /** `YYYY-MM-DD`. */
  eatenOn: string
  slot: MealSlot
  note: string | null
  createdAt: string
}

export interface UploadMealPhotoInput {
  file: Blob
  eatenOn: string
  slot: MealSlot
  note: string
}

/** Mirrors the server: how far back a meal can be added, and how long photos are kept. */
export const MEAL_PHOTO_DAYS_BACK = 30
export const MEAL_PHOTO_RETENTION_DAYS = 90

/** The meal it most likely is, from the time of day; the member changes it with one tap if not. */
export function slotForHour(hour: number): MealSlot {
  if (hour < 5) return 'GECE'
  if (hour < 11) return 'KAHVALTI'
  if (hour < 12) return 'ARA_OGUN'
  if (hour < 15) return 'OGLE'
  if (hour < 18) return 'ARA_OGUN'
  if (hour < 22) return 'AKSAM'
  return 'GECE'
}

/** Photos by day, newest day first; within a day in the order the day runs (breakfast first). */
export function groupByDay(photos: readonly MealPhoto[]): { day: string; photos: MealPhoto[] }[] {
  const order = new Map(MEAL_SLOTS.map((slot, index) => [slot.value, index]))
  const days = new Map<string, MealPhoto[]>()
  for (const photo of photos) {
    days.set(photo.eatenOn, [...(days.get(photo.eatenOn) ?? []), photo])
  }
  return [...days.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([day, list]) => ({
      day,
      photos: [...list].sort(
        (a, b) => (order.get(a.slot) ?? 0) - (order.get(b.slot) ?? 0) || a.createdAt.localeCompare(b.createdAt),
      ),
    }))
}
