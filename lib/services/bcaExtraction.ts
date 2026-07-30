// Session 2 production-readiness audit (P1): lib/gemini.ts's
// extractInBodyFromImage had no sanity bounds on the numbers Gemini vision
// extraction returns — a garbled/hallucinated read for a blurry or
// low-quality photo (a realistic occurrence, not an attack) would be stored
// as-is and fed straight into a real member's training/nutrition plan
// generation as ground truth, with no backstop. This is a pure, deterministic
// physiological-plausibility check, not a medical validation — it exists to
// catch obviously-wrong extractions (a hallucinated "weight_kg: 9999" or
// "body_fat_percentage: 500"), not to second-guess a genuinely unusual but
// real body composition. An implausible value is nulled out (never
// silently clamped to the boundary, which would fabricate a specific wrong
// number) — the same "missing is not the same as zero/wrong" principle
// used elsewhere in this codebase (see lib/services/score.ts).

export interface InBodyMetricBounds {
  min: number
  max: number
}

// Generous real-world bounds — wide enough to never reject a genuine
// outlier body composition, narrow enough to catch a clearly hallucinated
// number. Not a medical standard; a deliberately conservative plausibility
// filter.
export const INBODY_METRIC_BOUNDS: Record<string, InBodyMetricBounds> = {
  weight_kg: { min: 25, max: 300 },
  smm_kg: { min: 5, max: 90 },
  body_fat_percentage: { min: 2, max: 70 },
  bmi: { min: 10, max: 70 },
  bmr_kcal: { min: 500, max: 4000 },
  visceral_fat: { min: 0, max: 50 },
  inbody_score: { min: 0, max: 100 },
}

/**
 * Pure — nulls out any metric outside its plausible physiological range.
 * Never throws, never clamps to the boundary (a clamped 300 for a
 * hallucinated 9999 is still a fabricated number) — an implausible reading
 * becomes "we don't have this metric," the same missing-data treatment
 * used for any other absent value downstream.
 */
export function sanitizeInBodyMetrics(metrics: Record<string, number | null>): Record<string, number | null> {
  const sanitized: Record<string, number | null> = {}
  for (const key of Object.keys(metrics)) {
    const value = metrics[key]
    const bounds = INBODY_METRIC_BOUNDS[key]
    if (value === null || !bounds) {
      sanitized[key] = value
      continue
    }
    sanitized[key] = value >= bounds.min && value <= bounds.max ? value : null
  }
  return sanitized
}
