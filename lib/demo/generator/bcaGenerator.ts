import { randInt, randFloat, gaussian, clamp } from './rng'
import { sanitizeInBodyMetrics, INBODY_METRIC_BOUNDS } from '@/lib/services/bcaExtraction'
import type { MemberSpec } from './populationModel'

// Vytal — Developer Demo Gym Generator: BCA (InBody) series generator. Pure,
// no I/O. Produces 1-5 scans per member, oldest-to-newest, with correlated
// metrics (body fat <-> visceral fat <-> skeletal muscle <-> BMR <-> the
// composite inbody_score) and a category-driven trend across scans —
// exactly the "healthy distributions, believable trends" the brief asks
// for. Every row is run through the SAME sanitizeInBodyMetrics bounds check
// the real upload/extraction pipeline (lib/services/bcaExtraction.ts) uses,
// so a generated scan can never be a value production itself would treat as
// implausible.

export interface GeneratedBcaScan {
  daysAgo: number
  weight_kg: number | null
  smm_kg: number | null
  body_fat_percentage: number | null
  bmi: number | null
  bmr_kcal: number | null
  visceral_fat: number | null
  inbody_score: number | null
}

// Per-scan body-fat-percentage delta (older -> newer) by category. Positive
// = getting leaner over time (delta is SUBTRACTED from body fat below),
// negative in the variable name direction is handled explicitly per case.
function bodyFatTrendPerScan(category: MemberSpec['category']): number {
  switch (category) {
    case 'elite': return 0.35
    case 'consistent': return 0.3
    case 'weekend_only': return 0.15
    case 'plateaued': return 0.02
    case 'declining': return -0.3
    case 'inactive': return -0.5
    case 'nutrition_failure': return -0.35
    case 'returning': return -0.1
    case 'rehab': return 0.15
    case 'new': return 0
  }
}

function smmTrendPerScan(category: MemberSpec['category']): number {
  switch (category) {
    case 'elite': return 0.25
    case 'consistent': return 0.15
    case 'weekend_only': return 0.06
    case 'plateaued': return 0.01
    case 'declining': return -0.08
    case 'inactive': return -0.15
    case 'nutrition_failure': return -0.03
    case 'returning': return 0.05
    case 'rehab': return 0.08
    case 'new': return 0
  }
}

function baselineBodyFat(spec: MemberSpec): number {
  const base = spec.gender === 'female' ? 30 : 22
  const experienceAdj = spec.experience === 'advanced' ? -5 : spec.experience === 'beginner' ? 3 : 0
  const categoryAdj =
    spec.category === 'elite' ? -6
      : spec.category === 'declining' || spec.category === 'nutrition_failure' || spec.category === 'inactive' ? 4
        : spec.category === 'plateaued' ? 1
          : 0
  return clamp(base + experienceAdj + categoryAdj, 8, 45)
}

function baselineSmm(spec: MemberSpec): number {
  // Rough physiological anchor: SMM scales with height and (loosely) with
  // training experience/category, gender-differentiated — a plausibility
  // anchor for synthetic data, not a clinical formula.
  const heightFactor = (spec.heightCm - 150) * 0.28
  const base = (spec.gender === 'female' ? 20 : 28) + heightFactor
  const categoryAdj = spec.category === 'elite' ? 5 : spec.category === 'consistent' ? 2 : 0
  return clamp(base + categoryAdj, 15, 55)
}

function computeInbodyScore(bodyFat: number, smm: number, visceralFat: number): number {
  // Composite plausibility score, NOT a clinical formula — mirrors the
  // shape of what a real InBody score rewards (more lean mass, less fat
  // mass, lower visceral fat), scaled to land in a believable 40-95 range
  // for realistic demo bodies rather than spanning the full 0-100 bounds
  // real hallucinated-OCR guardrails allow.
  const raw = 62 + (smm - 28) * 1.1 - (bodyFat - 22) * 0.9 - (visceralFat - 8) * 0.8
  return clamp(Math.round(raw), 35, 98)
}

export function generateBcaSeries(spec: MemberSpec, scanCount: number, historyDays: number, rng: () => number): GeneratedBcaScan[] {
  const count = spec.category === 'new' ? Math.min(scanCount, 1) : clamp(scanCount, 1, 5)
  const windowDays = Math.max(2, Math.min(historyDays, spec.membershipStartDaysAgo))

  // Spread scans oldest -> newest across the window, evenly with jitter,
  // most recent scan always within the last ~5 days so "current" BCA state
  // reads as up to date.
  const daysAgoOldestToNewest: number[] = []
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) // 0 (oldest) -> 1 (newest)
    const base = windowDays - t * (windowDays - 3)
    daysAgoOldestToNewest.push(Math.max(2, Math.round(base + randInt(rng, -2, 2))))
  }
  // Ensure strictly decreasing (oldest has the largest daysAgo).
  daysAgoOldestToNewest.sort((a, b) => b - a)

  const bfTrend = bodyFatTrendPerScan(spec.category)
  const smmTrend = smmTrendPerScan(spec.category)

  let bodyFat = baselineBodyFat(spec) + (count > 1 ? bfTrend * (count - 1) * 0.5 : 0) // start further from "current" for longer series
  let smm = baselineSmm(spec) - (count > 1 ? smmTrend * (count - 1) * 0.5 : 0)
  let weight = spec.weightKg + gaussian(rng, 0, 1.2)

  const scans: GeneratedBcaScan[] = []
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      bodyFat = clamp(bodyFat - bfTrend + gaussian(rng, 0, 0.4), 6, 50)
      smm = clamp(smm + smmTrend + gaussian(rng, 0, 0.3), 12, 60)
      // Weight drifts loosely with body-fat/muscle trend direction, not a
      // strict function of it — real bodies don't move in lockstep.
      weight = clamp(weight + (bfTrend > 0 ? -0.3 : 0.2) + gaussian(rng, 0, 0.5), 40, 180)
    }
    const heightM = spec.heightCm / 100
    const bmi = weight / (heightM * heightM)
    const visceralFat = clamp(Math.round((bodyFat - 8) * 0.35 + gaussian(rng, 0, 0.6)), 1, 25)
    const bmr = Math.round(370 + 21.6 * smm + (spec.gender === 'male' ? 60 : 0))
    const inbodyScore = computeInbodyScore(bodyFat, smm, visceralFat)

    const sanitized = sanitizeInBodyMetrics({
      weight_kg: randFloat(rng, weight - 0.05, weight + 0.05, 1),
      smm_kg: randFloat(rng, smm - 0.05, smm + 0.05, 1),
      body_fat_percentage: randFloat(rng, bodyFat - 0.05, bodyFat + 0.05, 1),
      bmi: Math.round(bmi * 10) / 10,
      bmr_kcal: bmr,
      visceral_fat: visceralFat,
      inbody_score: inbodyScore,
    })

    scans.push({
      daysAgo: daysAgoOldestToNewest[i],
      weight_kg: sanitized.weight_kg,
      smm_kg: sanitized.smm_kg,
      body_fat_percentage: sanitized.body_fat_percentage,
      bmi: sanitized.bmi,
      bmr_kcal: sanitized.bmr_kcal,
      visceral_fat: sanitized.visceral_fat,
      inbody_score: sanitized.inbody_score,
    })
  }

  return scans
}

// Re-exported purely so callers/tests can assert against the same bounds
// this module enforces without a second import path.
export { INBODY_METRIC_BOUNDS }
