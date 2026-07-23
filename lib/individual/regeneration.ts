// Vytal Individual — Manual Plan Regeneration (Phase 2). Pure, dependency-free
// decision logic shared by /api/generate-plans, extracted so the actual
// state-transition rules (what gets regenerated vs. preserved, what request
// shapes are valid) can be unit-tested without mocking Supabase or Gemini.

export const REGENERATION_TYPES = ['training', 'nutrition', 'both'] as const
export type RegenerationType = (typeof REGENERATION_TYPES)[number]

export const CHANGE_REQUEST_MAX_LENGTH = 500

export interface RegenerationRequestValid {
  ok: true
  regenerationType: RegenerationType
  changeRequest: string | null
}
export interface RegenerationRequestInvalid {
  ok: false
  error: string
}

/**
 * Validates the client-supplied regeneration fields. `regenerationType`
 * omitted (or absent entirely) defaults to 'both' — required so the existing
 * NextBlockButton call (which has never sent this field) keeps regenerating
 * both training and nutrition exactly as it always has. `changeRequest` is
 * untrusted free text: trimmed, optional, and rejected outright above
 * CHANGE_REQUEST_MAX_LENGTH rather than silently truncated, so the caller
 * always knows definitively whether their full request was honoured.
 */
export function validateRegenerationRequest(body: {
  regenerationType?: unknown
  changeRequest?: unknown
}): RegenerationRequestValid | RegenerationRequestInvalid {
  let regenerationType: RegenerationType = 'both'
  if (body.regenerationType !== undefined && body.regenerationType !== null) {
    if (typeof body.regenerationType !== 'string' || !(REGENERATION_TYPES as readonly string[]).includes(body.regenerationType)) {
      return { ok: false, error: 'Invalid regeneration type.' }
    }
    regenerationType = body.regenerationType as RegenerationType
  }

  let changeRequest: string | null = null
  if (body.changeRequest !== undefined && body.changeRequest !== null) {
    if (typeof body.changeRequest !== 'string') {
      return { ok: false, error: 'Invalid change request.' }
    }
    const trimmed = body.changeRequest.trim()
    if (trimmed.length > CHANGE_REQUEST_MAX_LENGTH) {
      return { ok: false, error: `Please keep your change request under ${CHANGE_REQUEST_MAX_LENGTH} characters.` }
    }
    changeRequest = trimmed.length > 0 ? trimmed : null
  }

  return { ok: true, regenerationType, changeRequest }
}

export interface RegenerationTargets {
  wantsTraining: boolean
  wantsNutrition: boolean
  wantsAssessment: boolean
}

/**
 * What a regeneration mode actually regenerates. `trainer_assessment` is
 * deliberately regenerated only for 'both': it is never displayed anywhere
 * in the Vytal Individual UI and is not consumed by VYRA's context (audited
 * directly — see the Phase 2 report), so a partial regeneration has no
 * semantic reason to spend a Gemini call re-describing a plan half that
 * didn't change. 'both' matches today's full-regeneration behavior (the
 * existing NextBlockButton / next-block flow) exactly.
 */
export function regenerationTargets(regenerationType: RegenerationType): RegenerationTargets {
  return {
    wantsTraining: regenerationType === 'training' || regenerationType === 'both',
    wantsNutrition: regenerationType === 'nutrition' || regenerationType === 'both',
    wantsAssessment: regenerationType === 'both',
  }
}
