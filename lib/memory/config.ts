// Every Phase 5A confidence/staleness value lives here — nowhere else.
// Deterministic, explainable, no fake AI precision (Part 22).

import type { MemoryType } from './types'

// ---- Confidence (internal 0-100 score; LOW/MEDIUM/HIGH exposed) ----
export const CONFIDENCE_MIN = 0
export const CONFIDENCE_MAX = 100

export const CONFIDENCE_INITIAL_PATTERN = 50   // MEDIUM — a freshly-observed pattern
export const CONFIDENCE_INITIAL_PROFILE_FACT = 85 // HIGH — a stable authoritative profile value

export const CONFIDENCE_REINFORCE_DELTA = 15
export const CONFIDENCE_CONTRADICT_DELTA = -30
export const CONFIDENCE_STALENESS_DELTA = -10

// Band boundaries: LOW 0-39, MEDIUM 40-74, HIGH 75-100.
export const CONFIDENCE_LOW_MAX = 39
export const CONFIDENCE_MEDIUM_MAX = 74

// Lifecycle thresholds — a memory below WEAKENED_THRESHOLD is no longer
// full-strength ('weakened'); one that bottoms out while already weakened
// is retired. Both are plain confidence-score comparisons, not a second
// parallel scoring system.
export const WEAKENED_THRESHOLD = 40
export const RETIRED_THRESHOLD = 0

export function clampConfidence(score: number): number {
  return Math.max(CONFIDENCE_MIN, Math.min(CONFIDENCE_MAX, score))
}

export function confidenceLevel(score: number): 'low' | 'medium' | 'high' {
  if (score <= CONFIDENCE_LOW_MAX) return 'low'
  if (score <= CONFIDENCE_MEDIUM_MAX) return 'medium'
  return 'high'
}

// ---- Staleness (Part 31) — category-specific, applied only at
// evaluation/rebuild time (never a background job). null = does not decay
// merely due to time (profile facts are stable-until-changed; BCA overdue
// scheduling is already tracked natively by its own signal recency). ----
export const STALENESS_WINDOW_DAYS: Record<MemoryType, number | null> = {
  recovery_pattern: 60,
  workout_response: 60,
  nutrition_behavior: 60,
  attendance_pattern: 45,
  positive_consistency: 45,
  bca_progress_pattern: null,
  goal_profile_fact: null,
}
