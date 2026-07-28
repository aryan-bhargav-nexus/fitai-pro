import type { VyraActionDefinition, VyraActionType } from './types'

// Phase 3D Part 3 — the explicit action registry. Every action VYRA can ever
// execute is declared here, once: which product owns it, which capability
// gates it, and that it always requires user confirmation before executing
// (Part 11 — the model never decides this, the registry does). Nothing here
// invents a new action type (Part 4) — these four map 1:1 onto the mutation
// pipeline that already existed before this phase (lib/individual/vyraMutations.ts).
export const ACTION_REGISTRY: Record<VyraActionType, VyraActionDefinition> = {
  'workout.replace_exercise': {
    actionType: 'workout.replace_exercise',
    allowedProduct: 'individual',
    requiredCapability: 'canApplyPlanChanges',
    requiresConfirmation: true,
  },
  'nutrition.replace_meal_item': {
    actionType: 'nutrition.replace_meal_item',
    allowedProduct: 'individual',
    requiredCapability: 'canApplyPlanChanges',
    requiresConfirmation: true,
  },
  'nutrition.replace_meal': {
    actionType: 'nutrition.replace_meal',
    allowedProduct: 'individual',
    requiredCapability: 'canApplyPlanChanges',
    requiresConfirmation: true,
  },
  'nutrition.add_recurring_constraint': {
    actionType: 'nutrition.add_recurring_constraint',
    allowedProduct: 'individual',
    requiredCapability: 'canApplyPlanChanges',
    requiresConfirmation: true,
  },
}

export function isKnownActionType(actionType: string): actionType is VyraActionType {
  return Object.prototype.hasOwnProperty.call(ACTION_REGISTRY, actionType)
}

/** Unknown action type = null, never a thrown error the caller must remember to catch (Part 3). */
export function getActionDefinition(actionType: string): VyraActionDefinition | null {
  return isKnownActionType(actionType) ? ACTION_REGISTRY[actionType] : null
}
