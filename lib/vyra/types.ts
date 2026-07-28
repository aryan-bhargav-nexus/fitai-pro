// Phase 3A — shared VYRA engine types. The product-agnostic vocabulary both
// Individual (VYRA) and Gym (AI Trainer) chat surfaces are built on, so
// neither product needs its own parallel copy of these shapes.

/** Which product surface a request/response belongs to. Never inferred from
 *  `is_primary` or a client-supplied id — always a hardcoded literal at the
 *  call site, resolved server-side against the authenticated user. */
export type ProductContext = 'individual' | 'gym'

/** Explicit per-product capability table (Phase 3A Part 4). Unsupported
 *  capabilities are denied here, not merely absent from the UI — the prompt
 *  layer states them, and the route layer never calls code paths a product
 *  doesn't have regardless of what the prompt says (defense in depth). */
export interface VyraCapabilities {
  canReadWorkoutPlan: boolean
  canReadNutritionPlan: boolean
  canReadTrainingHistory: boolean
  canReadBodyComposition: boolean
  canProposeWorkoutChanges: boolean
  canProposeNutritionChanges: boolean
  canProposeMealReplacement: boolean
  canProposeRecurringConstraint: boolean
  canApplyPlanChanges: boolean
  /** Always false in Phase 3A, both products — app navigation/control is a
   *  future-phase capability (Part 19: no autonomous actions this phase). */
  canNavigateApp: boolean
}

// The structured proposal shapes VYRA's mutation pipeline already produces
// (lib/individual/vyraMutations.ts) and VyraOverlay.tsx already renders.
// Defined once here so client components stop maintaining their own local
// copies (Phase 3A Part 11) — Gym's chat never populates any of these since
// its capability table denies every propose/apply capability.
export interface VyraWorkoutProposal {
  type: 'replace_exercise'
  day: string
  split: 'split_a' | 'split_b'
  previous: { name: string; exercise_id: string }
  replacement: { name: string; exercise_id: string }
  reason: string
}
export interface VyraNutritionProposal {
  type: 'replace_meal_item'
  day: string
  meal: string
  previous: { food: string }
  replacement: { food: string }
  reason: string
}
export interface VyraMealProposal {
  type: 'replace_meal'
  day: string
  previousMeal: { meal: string }
  newMeal: { meal: string; items: { food: string }[] }
  reason: string
}
export interface VyraRecurringConstraintChange {
  meal: string
  previous: { food: string }
  replacement: { food: string }
}
export interface VyraRecurringConstraintProposal {
  type: 'add_recurring_dietary_constraint'
  day: string
  constraint: string
  changes: VyraRecurringConstraintChange[]
  reason: string
}
export interface VyraRejectedProposal {
  rejected: true
  reason: string
}
export interface VyraMemoryProposal {
  memoryType: string
  memoryKey: string
  memoryValue: string
}

/** Unified internal chat message shape (Phase 3A Part 11) — the superset
 *  Individual's `ChatMessage` already was. Gym's usage is simply the subset
 *  that never populates the proposal fields; this is a type-only
 *  consolidation, not a behavior change for either product. */
export interface VyraChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  workoutProposal?: VyraWorkoutProposal | null
  nutritionProposal?: VyraNutritionProposal | VyraRejectedProposal | null
  mealProposal?: VyraMealProposal | VyraRejectedProposal | null
  recurringConstraintProposal?: VyraRecurringConstraintProposal | VyraRejectedProposal | null
  memoryProposal?: VyraMemoryProposal | null
  planId?: string | null
  /** Phase 3D — server-generated once per plan-mutation proposal, round-tripped
   *  unchanged by the client on confirm. Used as the controlled-action
   *  idempotency key; the model never sees or produces this value. Null for
   *  turns that carry no plan-mutation proposal (including a bare memory-only proposal). */
  actionId?: string | null
}

/** Unified access-resolution result (Phase 3A Part 3) — one shape for both
 *  `resolveVyraAccess` (individual, audience+entitlement) and
 *  `resolveWorkoutMemberContext` (gym, audience+role), so route code never
 *  needs to branch on which underlying resolver ran. */
export interface VyraProductAccessResult {
  allowed: boolean
  product: ProductContext
  profile: Record<string, any> | null
  reason?: 'no_profile' | 'entitlement_required'
}
