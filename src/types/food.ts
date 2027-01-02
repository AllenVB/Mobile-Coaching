/** One food of the coach's list. The figures are for 100 g (or 100 ml). */
export interface Food {
  id: string
  name: string
  baseUnit: 'g' | 'ml'
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  /** The usual piece and what one weighs: "adet", 50. Null for a food that is only weighed. */
  unitLabel: string | null
  unitWeight: number | null
}

export type SaveFoodInput = Omit<Food, 'id'>
