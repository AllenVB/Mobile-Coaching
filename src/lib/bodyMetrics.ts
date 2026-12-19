import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { MemberGender } from '@/types/member'

/**
 * Figures worked out from a month's circumferences. Body fat is an ESTIMATE by the US Navy tape method
 * (neck, waist, and hip for women, against height); it is not a measurement, and the screens that show
 * it say so. Lean mass and FFMI follow from it, so they carry the same uncertainty.
 */
export interface DerivedMetrics {
  /** Body-mass index, kg/m². */
  bmi: number | null
  bodyFatPercent: number | null
  leanMassPercent: number | null
  leanMassKg: number | null
  /** Fat-free mass index, kg/m². */
  ffmi: number | null
  /** FFMI adjusted to a 1.80 m height (Kouri et al.), which makes tall and short people comparable. */
  normalizedFfmi: number | null
  /** Shoulder circumference over waist circumference. */
  shoulderWaistRatio: number | null
}

const EMPTY: DerivedMetrics = {
  bmi: null,
  bodyFatPercent: null,
  leanMassPercent: null,
  leanMassKg: null,
  ffmi: null,
  normalizedFfmi: null,
  shoulderWaistRatio: null,
}

/**
 * Navy body-fat estimate in percent (Hodgdon & Beckett, Naval Health Research Center), or null when a needed figure
 * is missing or the tape figures make no sense. All figures are in centimetres, so this is the metric form of the
 * equation (495 / body density − 450). The better-known form with 86.010 and 70.041 takes inches; fed centimetres
 * it reads about six points too high (184 cm, neck 38, waist 80: 17.7 % instead of 11.4 %), which this used to do.
 */
export function navyBodyFat(
  gender: MemberGender | null,
  heightCm: number | null,
  neckCm: number | null,
  waistCm: number | null,
  hipCm: number | null,
): number | null {
  if (heightCm === null || neckCm === null || waistCm === null) {
    return null
  }
  let percent: number
  if (gender === 'MALE') {
    if (waistCm <= neckCm) {
      return null
    }
    percent = 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450
  } else if (gender === 'FEMALE') {
    if (hipCm === null || waistCm + hipCm <= neckCm) {
      return null
    }
    percent = 495 / (1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.221 * Math.log10(heightCm)) - 450
  } else {
    // The formula exists for two sexes only; for anyone else it would be a guess dressed as a number.
    return null
  }
  return percent > 2 && percent < 60 ? percent : null
}

/** What a month's record yields, using the member's profile height when the table has none. */
export function derive(record: MonthlyRecord, gender: MemberGender | null, profileHeightCm: number | null): DerivedMetrics {
  const height = record.heightCm ?? profileHeightCm
  const result: DerivedMetrics = { ...EMPTY }

  if (record.weightKg !== null && height !== null && height > 0) {
    result.bmi = record.weightKg / ((height / 100) * (height / 100))
  }

  if (record.shoulderCm !== null && record.waistCm !== null && record.waistCm > 0) {
    result.shoulderWaistRatio = record.shoulderCm / record.waistCm
  }

  const fat = navyBodyFat(gender, height, record.neckCm, record.waistCm, record.hipCm)
  if (fat !== null) {
    result.bodyFatPercent = fat
    result.leanMassPercent = 100 - fat
    if (record.weightKg !== null && height !== null) {
      const lean = record.weightKg * (1 - fat / 100)
      const meters = height / 100
      result.leanMassKg = lean
      result.ffmi = lean / (meters * meters)
      result.normalizedFfmi = result.ffmi + 6.1 * (1.8 - meters)
    }
  }
  return result
}
