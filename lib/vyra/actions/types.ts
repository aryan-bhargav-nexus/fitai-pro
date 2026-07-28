import type {
  WorkoutMutationProposal, NutritionMutationProposal, MealReplacementProposal, RecurringConstraintProposal,
} from '@/lib/individual/vyraMutations'
import type { ProductContext, VyraCapabilities } from '@/lib/vyra/types'

// Phase 3D — the controlled-action vocabulary. Every action VYRA can ever
// execute is one of these four literal types; an unrecognized string is
// rejected by the registry, never dispatched (Part 3: "no arbitrary table,
// column, RPC, URL, SQL, route, or function name may come from Gemini").
export type VyraActionType =
  | 'workout.replace_exercise'
  | 'nutrition.replace_meal_item'
  | 'nutrition.replace_meal'
  | 'nutrition.add_recurring_constraint'

interface VyraActionRequestBase {
  actionId: string
  product: ProductContext
  memberId: string
  planId: string
}

export interface WorkoutReplaceExerciseAction extends VyraActionRequestBase {
  actionType: 'workout.replace_exercise'
  proposal: WorkoutMutationProposal
}
export interface NutritionReplaceMealItemAction extends VyraActionRequestBase {
  actionType: 'nutrition.replace_meal_item'
  proposal: NutritionMutationProposal
  allergens: string[]
}
export interface NutritionReplaceMealAction extends VyraActionRequestBase {
  actionType: 'nutrition.replace_meal'
  proposal: MealReplacementProposal
  allergens: string[]
}
export interface NutritionAddRecurringConstraintAction extends VyraActionRequestBase {
  actionType: 'nutrition.add_recurring_constraint'
  proposal: RecurringConstraintProposal
  allergens: string[]
  memory: { memoryType: string; memoryKey: string; memoryValue: string }
}

export type VyraActionRequest =
  | WorkoutReplaceExerciseAction
  | NutritionReplaceMealItemAction
  | NutritionReplaceMealAction
  | NutritionAddRecurringConstraintAction

export interface VyraActionResult {
  success: boolean
  actionType: VyraActionType | string
  /** True when this exact actionId had already been applied — no write happened this call (Part 10). */
  alreadyApplied?: boolean
  /** Phase 3D.1 — true when another request currently holds this actionId's
   *  lock and has not yet completed (or crashed mid-flight without ever
   *  completing). Distinct from `alreadyApplied`: this call did NOT
   *  determine the action succeeded, so `success` is false here — never
   *  report completion this request could not verify (Part 3). */
  inProgress?: boolean
  summary?: string
  error?: string
  memorySaved?: boolean
  warning?: string
}

export interface VyraActionDefinition {
  actionType: VyraActionType
  allowedProduct: ProductContext
  requiredCapability: keyof VyraCapabilities
  requiresConfirmation: true
}
