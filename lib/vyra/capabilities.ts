import type { ProductContext, VyraCapabilities } from './types'

// Phase 3A Part 4 — explicit capability model. Unifying architecture is not
// the same as unifying permissions: Gym does not gain Individual's mutation
// powers merely because the underlying engine is now shared. Unsupported
// capabilities are denied here explicitly, not left implicit.
const INDIVIDUAL_CAPABILITIES: VyraCapabilities = {
  canReadWorkoutPlan: true,
  canReadNutritionPlan: true,
  canReadTrainingHistory: true,
  canReadBodyComposition: true,
  canProposeWorkoutChanges: true,
  canProposeNutritionChanges: true,
  canProposeMealReplacement: true,
  canProposeRecurringConstraint: true,
  canApplyPlanChanges: true,
  canNavigateApp: false,
}

// Gym's AI Trainer today is read/chat-only (Phase 3A audit: no mutation
// pipeline, no apply-mutation-equivalent route). This phase makes that
// absence an explicit, tested denial rather than an accidental one.
const GYM_CAPABILITIES: VyraCapabilities = {
  canReadWorkoutPlan: true,
  canReadNutritionPlan: true,
  canReadTrainingHistory: true,
  canReadBodyComposition: true,
  canProposeWorkoutChanges: false,
  canProposeNutritionChanges: false,
  canProposeMealReplacement: false,
  canProposeRecurringConstraint: false,
  canApplyPlanChanges: false,
  canNavigateApp: false,
}

export function getVyraCapabilities(product: ProductContext): VyraCapabilities {
  return product === 'individual' ? INDIVIDUAL_CAPABILITIES : GYM_CAPABILITIES
}
