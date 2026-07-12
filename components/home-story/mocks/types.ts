// Shared type shapes for future home-story product-mockup components
// (Website Phase 2+). Deliberately NOT imported from the real product's
// lib/ modules — marketing recreations should stay decoupled from product
// internals so a future product refactor can never break the marketing
// site. Each type below documents exactly which real file it mirrors and
// must be kept in sync by hand if that file's shape changes.
//
// No visual mockup components exist yet — this file is architecture only,
// per Website Phase 1's explicit scope (Part 11).

// Mirrors lib/signals/types.ts SignalSeverity
export type MockSignalSeverity = 'info' | 'low' | 'medium' | 'high'

// Mirrors lib/intelligence/config.ts PriorityLevel
export type MockPriorityLevel = 'urgent' | 'high' | 'medium' | 'low' | 'positive'

// Mirrors lib/intelligence/types.ts WorkflowStatus
export type MockWorkflowStatus = 'unreviewed' | 'acknowledged' | 'actioned' | 'dismissed'

// Mirrors lib/intelligence/types.ts IntelligenceFeedItem, trimmed to what a
// marketing recreation actually needs to render.
export interface MockIntelligenceCard {
  memberName: string
  priorityLevel: MockPriorityLevel
  primaryReason: string
  primaryEvidence: string
  secondaryReasons?: string[]
  recommendedAction: string
  workflowStatus: MockWorkflowStatus
}

// Mirrors the 5-dimension shape from lib/checkins/questions.ts CORE_QUESTIONS.
export interface MockCheckinDimension {
  key: 'energy' | 'recovery' | 'soreness' | 'workout_difficulty' | 'nutrition_adherence'
  label: string
  raw: 1 | 2 | 3 | 4 | 5
  score: number
}

// Mirrors the inbody_reports columns surfaced in the existing member BCA UI.
export interface MockBcaMetrics {
  bodyFatPercentage: number
  skeletalMuscleKg: number
  bmrKcal: number
  inbodyScore: number
}
