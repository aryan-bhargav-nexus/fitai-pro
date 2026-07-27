import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { resolveResponseMode } from '@/lib/vyra/intentRouting'
import { getVyraCapabilities } from '@/lib/vyra/capabilities'
import { buildVyraSystemPrompt } from '@/lib/vyra/prompt'
import { assembleVyraEngineContext, serializeVyraEngineContext } from '@/lib/vyra/context'
import { startWorkout } from '@/lib/services/workout'

// Phase 3B Part 7/8/10/21 — the routing decision between "stream a
// conversational answer" and "build a structured proposal." Pure, so no
// model/network mocking is needed to prove Individual's normal-chat and
// mutation intents land on the correct path, and that Gym — which never
// classifies intent at all — has no capability that would ever justify
// reaching the structured/mutation path in the first place.
describe('resolveResponseMode — Phase 3B intent routing', () => {
  it('routes ordinary conversational intents to the streaming path', () => {
    expect(resolveResponseMode('informational')).toBe('stream')
    expect(resolveResponseMode('plan_explanation')).toBe('stream')
    expect(resolveResponseMode('temporary_adjustment')).toBe('stream')
    expect(resolveResponseMode('schedule_change')).toBe('stream')
  })

  it('routes mutation-shaped and safety intents to the structured (non-streamed, single-frame) path', () => {
    expect(resolveResponseMode('workout_modification')).toBe('structured')
    expect(resolveResponseMode('nutrition_modification')).toBe('structured')
    expect(resolveResponseMode('durable_preference')).toBe('structured')
    expect(resolveResponseMode('unsupported')).toBe('structured')
    expect(resolveResponseMode('safety_escalation')).toBe('structured')
  })
})

describe('Gym cannot select the Individual mutation path (Phase 3B Part 10)', () => {
  it('Gym has no capability that would ever justify the structured mutation path', () => {
    const gym = getVyraCapabilities('gym')
    expect(gym.canProposeWorkoutChanges).toBe(false)
    expect(gym.canProposeNutritionChanges).toBe(false)
    expect(gym.canProposeMealReplacement).toBe(false)
    expect(gym.canProposeRecurringConstraint).toBe(false)
    expect(gym.canApplyPlanChanges).toBe(false)
  })

  it('Individual retains full mutation capability, unaffected by Gym sharing the same streaming engine', () => {
    const individual = getVyraCapabilities('individual')
    expect(individual.canApplyPlanChanges).toBe(true)
    expect(individual.canProposeWorkoutChanges).toBe(true)
  })
})

function fakeOpts() {
  return {
    uniqueKeys: {
      workout_sessions: { columns: 'member_id', where: { status: 'in_progress' } },
      workout_session_exercises: ['session_id', 'position'],
      workout_sets: ['session_exercise_id', 'set_number'],
    },
  }
}

// Phase 3B Part 18/19 — streaming must not reduce VYRA's grounding. The
// active-exercise/training-memory context this route feeds into the
// streamed answer is assembled by the SAME Phase 3A primitives as before
// (lib/vyra/context.ts) — this proves that context still reaches what will
// become the streamed call's system prompt.
describe('active-exercise context survives into the streamed system prompt', () => {
  it('the canonical exercise name from an in-progress Gym session appears in the assembled prompt', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', name: 'Sam' }],
      plans: [{
        id: 'gym-plan-1', member_id: 'gym-profile-1', is_current: true, generated_at: new Date().toISOString(),
        workout_plan: JSON.stringify({
          format: 'gym_v1', plan_name: 'Gym Plan', overview: 'x',
          days: [{ day: 'Monday', focus: 'Full Body', exercises: [{ exercise_id: 'barbell_bench_press', name: 'Barbell Bench Press', sets: 3, reps: '8-10', rest_seconds: 90, cue: 'x', muscle_group: 'Chest' }] }],
          weekly_notes: 'x', progression: 'x',
        }),
      }],
      workout_sessions: [], workout_session_exercises: [], workout_sets: [],
    }
    const supabase = makeFakeSupabase(db, fakeOpts()) as never

    const started = await startWorkout(supabase, 'user-1', 'gym', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    const sessionId = started.data.bundle.session.id
    const exerciseId = started.data.bundle.exercises[0].exercise_id ?? undefined

    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' }, { surface: 'workout', sessionId, exerciseId })
    const contextText = serializeVyraEngineContext(ctx!)

    const systemPrompt = buildVyraSystemPrompt({
      product: 'gym',
      capabilities: getVyraCapabilities('gym'),
      contextText,
    })

    expect(systemPrompt).toContain('Barbell Bench Press')
  })
})
