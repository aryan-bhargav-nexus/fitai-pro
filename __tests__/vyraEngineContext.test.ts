import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { assembleVyraEngineContext, serializeVyraEngineContext } from '@/lib/vyra/context'
import { startWorkout } from '@/lib/services/workout'
import { primaryAssistantQuestion } from '@/lib/individual/workoutUi'
import type { IndividualWorkoutPlan } from '@/lib/individual/planSchema'

function fakeOpts() {
  return {
    uniqueKeys: {
      workout_sessions: { columns: 'member_id', where: { status: 'in_progress' } },
      workout_session_exercises: ['session_id', 'position'],
      workout_sets: ['session_exercise_id', 'set_number'],
    },
  }
}

function individualWorkoutPlan(): IndividualWorkoutPlan {
  return {
    format: 'individual_v1', plan_name: 'Fat Loss Block', goal: 'fat_loss', duration_weeks: 4,
    training_days_per_week: 1, session_duration_minutes: 45,
    days: [{
      day: 'Day 1', focus: 'Full body', warmup: 'warm', cooldown: 'cool',
      split_a: [{ exercise_id: 'hack_squat', name: 'Hack Squat', sets: 3, reps: '8-10', rest_seconds: 90, effort: 'RPE 7-8', progression: 'Add reps.', intent: 'Primary.', equipment: ['hack_squat_machine'], movement_pattern: 'squat' }],
      split_b: [{ exercise_id: 'hack_squat', name: 'Hack Squat', sets: 3, reps: '8-10', rest_seconds: 90, effort: 'RPE 7-8', progression: 'Add reps.', intent: 'Primary.', equipment: ['hack_squat_machine'], movement_pattern: 'squat' }],
    }],
    block_summary: { split_a_focus: 'base', split_b_focus: 'progress', progression_note: 'note' },
  }
}

function individualProfileRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'individual-profile-1', name: 'Ada', primary_goal: 'fat_loss', target_goal: null,
    height_cm: 170, weight_kg: 65, body_type: null, training_experience: 'beginner',
    days_available: 3, session_duration_minutes: 45, available_equipment: ['dumbbells'],
    dietary_preference: 'vegetarian', allergens: [], other_allergens: null, injury_history: null,
    ...overrides,
  }
}

// Phase 3A Part 5-7/21 — the shared context assembler must work correctly
// for both products, thread active-exercise context through to training
// memory identically, and never break when active context is absent or
// refers to something the caller doesn't own.
describe('assembleVyraEngineContext — Phase 3A', () => {
  it('individual: assembles context with no active plan gracefully (no crash, hasIndividualPlan false)', async () => {
    const db: FakeDB = { profiles: [individualProfileRow()] }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())
    expect(ctx).not.toBeNull()
    expect(ctx!.product).toBe('individual')
    expect(ctx!.individualPlan?.hasIndividualPlan).toBe(false)
    expect(ctx!.recentCheckins).toEqual([])
    const text = serializeVyraEngineContext(ctx!)
    expect(text).toContain('No active individual_v1 plan on file yet.')
  })

  it('individual: a real active plan (workout + nutrition) is reflected in the serialized context', async () => {
    const nutritionPlan = {
      format: 'individual_v1', goal: 'fat_loss', daily_calories_target: 2000,
      protein_g_target: 150, carbs_g_target: 200, fats_g_target: 60,
      overview: 'Balanced macros', is_estimate: true,
      days: [{ day: 'default', meals: [{ meal: 'Breakfast', items: [{ food: 'Oats' }], dietary_tags: [] }] }],
    }
    const db: FakeDB = {
      profiles: [individualProfileRow()],
      plans: [{ id: 'plan-1', member_id: 'individual-profile-1', is_current: true, generated_at: new Date().toISOString(), workout_plan: JSON.stringify(individualWorkoutPlan()), nutrition_plan: JSON.stringify(nutritionPlan) }],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())
    expect(ctx!.individualPlan?.hasIndividualPlan).toBe(true)
    expect(ctx!.individualPlan?.planId).toBe('plan-1')
    const text = serializeVyraEngineContext(ctx!)
    expect(text).toContain('Fat Loss Block')
  })

  it('individual: a workout plan without a matching nutrition plan does not count as "has an active plan"', async () => {
    const db: FakeDB = {
      profiles: [individualProfileRow()],
      plans: [{ id: 'plan-1', member_id: 'individual-profile-1', is_current: true, generated_at: new Date().toISOString(), workout_plan: JSON.stringify(individualWorkoutPlan()), nutrition_plan: null }],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())
    expect(ctx!.individualPlan?.hasIndividualPlan).toBe(false)
    const text = serializeVyraEngineContext(ctx!)
    expect(text).not.toContain('Fat Loss Block')
  })

  it('gym: assembles context from a resolved profile id (extra DB read for full profile fields)', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', name: 'Sam', primary_goal: 'muscle_gain', training_experience: 'intermediate', days_available: 4, dietary_preference: 'non-veg', allergens: [], other_allergens: null, injury_history: null, age: 28, gender: 'male', medical_considerations: null, sport: null }],
      workout_sessions: [], workout_session_exercises: [], workout_sets: [],
    }
    const supabase = makeFakeSupabase(db, fakeOpts()) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' })
    expect(ctx).not.toBeNull()
    expect(ctx!.product).toBe('gym')
    expect(ctx!.name).toBe('Sam')
    expect(ctx!.recentCheckins).toEqual([])
    expect(ctx!.durableMemory).toEqual([])
    expect(ctx!.attendance).toBeDefined()
  })

  it('active exercise: the canonical exercise name reaches shared training memory identically for both products', async () => {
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
    expect(ctx!.training.currentWorkout?.exerciseName).toBe('Barbell Bench Press')

    // The exact product rule (Phase 2F Part 2): opening from this active
    // exercise defaults the suggested question to "How do I do [name]?" —
    // never a fuzzy guess, never "undefined".
    const question = primaryAssistantQuestion(ctx!.training.currentWorkout?.exerciseName)
    expect(question).toBe('How do I do Barbell Bench Press?')
  })

  it('missing active exercise: context assembles fine, currentWorkout is null, no broken prompt', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', name: 'Sam' }],
      workout_sessions: [], workout_session_exercises: [], workout_sets: [],
    }
    const supabase = makeFakeSupabase(db, fakeOpts()) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' })
    expect(ctx!.training.currentWorkout).toBeNull()
    expect(() => serializeVyraEngineContext(ctx!)).not.toThrow()
    expect(primaryAssistantQuestion(ctx!.training.currentWorkout?.exerciseName)).toBeNull()
  })

  it('a sessionId belonging to a different user never leaks that session\'s data (currentWorkout stays null)', async () => {
    const db: FakeDB = {
      profiles: [
        { id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', name: 'Sam' },
        { id: 'gym-profile-2', user_id: 'user-2', gym_id: 'gym-a', audience: 'gym', role: 'member', name: 'Other' },
      ],
      plans: [{
        id: 'gym-plan-2', member_id: 'gym-profile-2', is_current: true, generated_at: new Date().toISOString(),
        workout_plan: JSON.stringify({
          format: 'gym_v1', plan_name: 'Other Plan', overview: 'x',
          days: [{ day: 'Monday', focus: 'Full Body', exercises: [{ exercise_id: 'barbell_deadlift', name: 'Barbell Deadlift', sets: 3, reps: '5', rest_seconds: 120, cue: 'x', muscle_group: 'Back' }] }],
          weekly_notes: 'x', progression: 'x',
        }),
      }],
      workout_sessions: [], workout_session_exercises: [], workout_sets: [],
    }
    const supabase = makeFakeSupabase(db, fakeOpts()) as never

    const otherUsersSession = await startWorkout(supabase, 'user-2', 'gym', 'Monday')
    if (!otherUsersSession.ok) throw new Error('setup failed')
    const foreignSessionId = otherUsersSession.data.bundle.session.id

    // user-1 tries to open VYRA with user-2's session id as activeContext.
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' }, { surface: 'workout', sessionId: foreignSessionId })
    expect(ctx!.training.currentWorkout).toBeNull()
    const text = serializeVyraEngineContext(ctx!)
    expect(text).not.toContain('Barbell Deadlift')
  })
})
