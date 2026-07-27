import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { assembleVyraEngineContext, serializeVyraEngineContext } from '@/lib/vyra/context'
import type { VyraContextDomain } from '@/lib/vyra/contextRelevance'

function gymProfileRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member',
    name: 'Sam', primary_goal: 'muscle_gain', training_experience: 'intermediate', days_available: 4,
    dietary_preference: 'non-veg', allergens: [], other_allergens: null, injury_history: null,
    age: 28, gender: 'male', medical_considerations: null, sport: null,
    ...overrides,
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

function bcaRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    member_id: 'gym-profile-1', created_at: '2026-01-01T00:00:00Z',
    weight_kg: 80, body_fat_percentage: 20, smm_kg: 35, bmi: 25, bmr_kcal: 1800, visceral_fat: 8, inbody_score: 75,
    ...overrides,
  }
}

// Phase 3C — integration tests over the real assemble/serialize pipeline via
// the existing FakeDB harness (Phase 3A/3B pattern), proving the new
// structured-parsing, bounded-BCA-comparison, bounded-memory, and
// domain-filtering wiring all actually work together, not just in isolation.
describe('assembleVyraEngineContext / serializeVyraEngineContext — Phase 3C enrichment', () => {
  it('Gym: a Phase-2E.1-shaped workout plan renders structurally, not as a raw truncated excerpt', async () => {
    const db: FakeDB = {
      profiles: [gymProfileRow()],
      plans: [{
        id: 'gym-plan-1', member_id: 'gym-profile-1', is_current: true,
        workout_plan: JSON.stringify({
          format: 'gym_v1', plan_name: 'Gym Strength Plan', overview: 'x',
          days: [{ day: 'Monday', focus: 'Push', exercises: [{ exercise_id: 'barbell_bench_press', name: 'Barbell Bench Press', sets: 3, reps: '8-10', rest_seconds: 90, cue: 'Keep shoulder blades pinned', muscle_group: 'Chest' }] }],
        }),
      }],
      workout_sessions: [], workout_session_exercises: [], workout_sets: [],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' })
    expect(ctx!.gymPlan?.workout).not.toBeNull()
    const text = serializeVyraEngineContext(ctx!)
    expect(text).toContain('Barbell Bench Press')
    expect(text).toContain('Keep shoulder blades pinned')
  })

  it('Gym: a legacy free-text workout plan falls back to the raw excerpt, never breaks', async () => {
    const db: FakeDB = {
      profiles: [gymProfileRow()],
      plans: [{ id: 'gym-plan-1', member_id: 'gym-profile-1', is_current: true, workout_plan: 'Push/Pull/Legs split, free text, no exercise IDs.' }],
      workout_sessions: [], workout_session_exercises: [], workout_sets: [],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' })
    expect(ctx!.gymPlan?.workout).toBeNull()
    const text = serializeVyraEngineContext(ctx!)
    expect(text).toContain('Push/Pull/Legs split')
  })

  it('Gym: a structured nutrition plan renders real macros/meals, not a truncated excerpt', async () => {
    const db: FakeDB = {
      profiles: [gymProfileRow()],
      plans: [{
        id: 'gym-plan-1', member_id: 'gym-profile-1', is_current: true,
        nutrition_plan: JSON.stringify({ daily_calories: 2400, protein_g: 180, meal_plan: [{ meal: 'Dinner', foods: ['Chicken', 'Rice'] }] }),
      }],
      workout_sessions: [], workout_session_exercises: [], workout_sets: [],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' })
    expect(ctx!.gymPlan?.nutrition).not.toBeNull()
    const text = serializeVyraEngineContext(ctx!)
    expect(text).toContain('2400 kcal')
    expect(text).toContain('Chicken')
  })

  it('BCA: two scans produce a real deterministic comparison in the serialized context', async () => {
    const db: FakeDB = {
      profiles: [individualProfileRow()],
      inbody_reports: [
        bcaRow({ member_id: 'individual-profile-1', created_at: '2026-02-01T00:00:00Z', weight_kg: 63 }),
        bcaRow({ member_id: 'individual-profile-1', created_at: '2026-01-01T00:00:00Z', weight_kg: 65 }),
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())
    expect(ctx!.bcaScans).toHaveLength(2)
    const text = serializeVyraEngineContext(ctx!)
    expect(text).toContain('Vs. previous scan')
    expect(text).toContain('-2 kg')
  })

  it('BCA: a single scan never fabricates a comparison', async () => {
    const db: FakeDB = {
      profiles: [individualProfileRow()],
      inbody_reports: [bcaRow({ member_id: 'individual-profile-1' })],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())
    expect(ctx!.bcaScans).toHaveLength(1)
    const text = serializeVyraEngineContext(ctx!)
    expect(text).toContain('No previous scan on file')
  })

  it('memory: a large synthetic history stays bounded at the query level (Part 4 budget)', async () => {
    const memoryRows = Array.from({ length: 80 }, (_, i) => ({
      member_id: 'individual-profile-1', scope: 'durable', memory_type: 'preference',
      memory_key: `k${i}`, memory_value: `preference number ${i}`, status: 'active',
      created_at: new Date(2020, 0, 1 + i).toISOString(),
    }))
    const db: FakeDB = { profiles: [individualProfileRow()], vyra_memory: memoryRows }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())
    expect(ctx!.durableMemory.length).toBeLessThanOrEqual(30)
  })

  it('domain filtering measurably shrinks the serialized context and omits unrelated sections', async () => {
    const db: FakeDB = {
      profiles: [individualProfileRow()],
      inbody_reports: [bcaRow({ member_id: 'individual-profile-1' })],
      plans: [{
        id: 'plan-1', member_id: 'individual-profile-1', is_current: true, generated_at: new Date().toISOString(),
        workout_plan: JSON.stringify({
          format: 'individual_v1', plan_name: 'Fat Loss Block', goal: 'fat_loss', duration_weeks: 4,
          training_days_per_week: 1, session_duration_minutes: 45,
          days: [{ day: 'Day 1', focus: 'Full body', split_a: [{ exercise_id: 'hack_squat', name: 'Hack Squat', sets: 3, reps: '8-10', rest_seconds: 90, effort: 'RPE 8', progression: 'x', intent: 'x', equipment: [], movement_pattern: 'squat' }], split_b: [{ exercise_id: 'hack_squat', name: 'Hack Squat', sets: 3, reps: '8-10', rest_seconds: 90, effort: 'RPE 8', progression: 'x', intent: 'x', equipment: [], movement_pattern: 'squat' }] }],
          block_summary: { split_a_focus: 'a', split_b_focus: 'b', progression_note: 'c' },
        }),
        nutrition_plan: JSON.stringify({
          format: 'individual_v1', goal: 'fat_loss', daily_calories_target: 2000, protein_g_target: 150,
          carbs_g_target: 200, fats_g_target: 60, overview: 'x', is_estimate: true,
          days: [{ day: 'default', meals: [{ meal: 'Breakfast', items: [{ food: 'Oats' }], dietary_tags: [] }] }],
        }),
      }],
    }
    const supabase = makeFakeSupabase(db) as never
    const ctx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())

    const full = serializeVyraEngineContext(ctx!)
    const narrow = new Set<VyraContextDomain>(['profile', 'goals'])
    const filtered = serializeVyraEngineContext(ctx!, narrow)

    expect(filtered.length).toBeLessThan(full.length)
    expect(filtered).not.toContain('No BCA on file')
    expect(filtered).not.toContain('Fat Loss Block')
    expect(full).toContain('Fat Loss Block')
  })

  it('Individual and Gym contexts never cross-contaminate the new fields (bcaScans, gymPlan, individualPlan)', async () => {
    const db: FakeDB = {
      profiles: [gymProfileRow(), individualProfileRow()],
    }
    const supabase = makeFakeSupabase(db) as never
    const gymCtx = await assembleVyraEngineContext(supabase, 'user-1', 'gym', { id: 'gym-profile-1', gym_id: 'gym-a' })
    const individualCtx = await assembleVyraEngineContext(supabase, 'user-1', 'individual', individualProfileRow())
    expect(gymCtx!.individualPlan).toBeUndefined()
    expect(individualCtx!.gymPlan).toBeUndefined()
  })
})
