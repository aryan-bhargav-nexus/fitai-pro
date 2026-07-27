import { describe, it, expect } from 'vitest'
import { getVyraCapabilities } from '@/lib/vyra/capabilities'

// Phase 3A Part 4/21 — the capability model is the explicit boundary that
// stops "shared architecture" from silently becoming "shared permissions."
describe('getVyraCapabilities — Phase 3A', () => {
  it('Individual: full read + propose + apply capabilities, never app navigation', () => {
    const caps = getVyraCapabilities('individual')
    expect(caps.canReadWorkoutPlan).toBe(true)
    expect(caps.canReadNutritionPlan).toBe(true)
    expect(caps.canReadTrainingHistory).toBe(true)
    expect(caps.canReadBodyComposition).toBe(true)
    expect(caps.canProposeWorkoutChanges).toBe(true)
    expect(caps.canProposeNutritionChanges).toBe(true)
    expect(caps.canProposeMealReplacement).toBe(true)
    expect(caps.canProposeRecurringConstraint).toBe(true)
    expect(caps.canApplyPlanChanges).toBe(true)
    expect(caps.canNavigateApp).toBe(false)
  })

  it('Gym: full read capabilities, every propose/apply capability explicitly denied', () => {
    const caps = getVyraCapabilities('gym')
    expect(caps.canReadWorkoutPlan).toBe(true)
    expect(caps.canReadNutritionPlan).toBe(true)
    expect(caps.canReadTrainingHistory).toBe(true)
    expect(caps.canReadBodyComposition).toBe(true)
    expect(caps.canProposeWorkoutChanges).toBe(false)
    expect(caps.canProposeNutritionChanges).toBe(false)
    expect(caps.canProposeMealReplacement).toBe(false)
    expect(caps.canProposeRecurringConstraint).toBe(false)
    expect(caps.canApplyPlanChanges).toBe(false)
    expect(caps.canNavigateApp).toBe(false)
  })

  it('Gym never gains Individual\'s mutation capability merely because the engine is shared', () => {
    const gym = getVyraCapabilities('gym')
    const individual = getVyraCapabilities('individual')
    expect(gym.canApplyPlanChanges).toBe(false)
    expect(individual.canApplyPlanChanges).toBe(true)
  })
})
