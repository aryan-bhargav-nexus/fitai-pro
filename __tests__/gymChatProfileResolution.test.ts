import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { resolveWorkoutMemberContext, startWorkout, completeWorkout } from '@/lib/services/workout'
import { assembleTrainingMemory } from '@/lib/services/trainingMemory'

// Phase 2F safety cleanup — app/api/chat/route.ts (Gym's "AI Trainer" widget,
// its only caller) used to resolve the acting profile via
// `.eq('user_id', memberId).eq('is_primary', true)`, which is wrong: a
// dual-context member's `is_primary` profile can legitimately be their
// Individual one, unrelated to which product they're actually chatting from.
// The fix reuses resolveWorkoutMemberContext (already exported from
// lib/services/workout.ts for exactly this reason) instead of a second,
// divergent resolver. These tests exercise that shared resolver directly —
// the same function the route now calls — rather than mocking the whole
// route handler.

function fakeOpts() {
  return {
    uniqueKeys: {
      workout_sessions: { columns: 'member_id', where: { status: 'in_progress' } },
      workout_session_exercises: ['session_id', 'position'],
      workout_sets: ['session_exercise_id', 'set_number'],
    },
  }
}

describe('resolveWorkoutMemberContext for Gym context — Phase 2F safety cleanup', () => {
  it('1. resolves the Gym profile for a Gym-only user', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: true }],
    }
    const supabase = makeFakeSupabase(db)
    const result = await resolveWorkoutMemberContext(supabase as any, 'user-1', 'gym')
    expect(result?.id).toBe('gym-profile-1')
  })

  it('2. a dual-context user resolves their Gym profile, not their Individual one', async () => {
    const db: FakeDB = {
      profiles: [
        { id: 'individual-profile-1', user_id: 'user-1', gym_id: null, audience: 'individual', is_primary: true },
        { id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: false },
      ],
    }
    const supabase = makeFakeSupabase(db)
    const result = await resolveWorkoutMemberContext(supabase as any, 'user-1', 'gym')
    expect(result?.id).toBe('gym-profile-1')
  })

  it('3. the Individual profile being is_primary has no bearing on Gym resolution', async () => {
    // Same fixture as #2, phrased as the explicit regression case: the old
    // is_primary-based lookup would have returned individual-profile-1 here.
    const db: FakeDB = {
      profiles: [
        { id: 'individual-profile-1', user_id: 'user-1', gym_id: null, audience: 'individual', is_primary: true },
        { id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: false },
      ],
    }
    const supabase = makeFakeSupabase(db)
    const result = await resolveWorkoutMemberContext(supabase as any, 'user-1', 'gym')
    expect(result?.id).not.toBe('individual-profile-1')
    expect(result?.id).toBe('gym-profile-1')
  })

  it('4. the Gym profile resolves correctly even when is_primary=false', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: false }],
    }
    const supabase = makeFakeSupabase(db)
    const result = await resolveWorkoutMemberContext(supabase as any, 'user-1', 'gym')
    expect(result?.id).toBe('gym-profile-1')
  })

  it('5. a user with no Gym member profile cannot use Gym AI Trainer — resolves to null, never falls back to Individual', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'individual-profile-1', user_id: 'user-1', gym_id: null, audience: 'individual', is_primary: true }],
    }
    const supabase = makeFakeSupabase(db)
    const result = await resolveWorkoutMemberContext(supabase as any, 'user-1', 'gym')
    expect(result).toBeNull()
  })

  it('6. never resolves another user\'s Gym profile', async () => {
    const db: FakeDB = {
      profiles: [
        { id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: true },
        { id: 'gym-profile-2', user_id: 'user-2', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: true },
      ],
    }
    const supabase = makeFakeSupabase(db)
    const result = await resolveWorkoutMemberContext(supabase as any, 'user-1', 'gym')
    expect(result?.id).toBe('gym-profile-1')
    expect(result?.id).not.toBe('gym-profile-2')
  })

  it('7. training memory (assembleTrainingMemory) resolves to the SAME Gym profile as the route\'s own resolution', async () => {
    const db: FakeDB = {
      profiles: [
        { id: 'individual-profile-1', user_id: 'user-1', gym_id: null, audience: 'individual', is_primary: true },
        { id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: false },
      ],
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
    const supabase = makeFakeSupabase(db, fakeOpts())

    // The route's own resolution (what app/api/chat/route.ts now calls):
    const routeProfile = await resolveWorkoutMemberContext(supabase as any, 'user-1', 'gym')
    expect(routeProfile?.id).toBe('gym-profile-1')

    // A workout logged under that same resolved Gym profile...
    const started = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    expect(started.data.bundle.session.member_id).toBe('gym-profile-1')
    db.workout_sessions.find((s: any) => s.id === started.data.bundle.session.id)!.started_at = new Date().toISOString()
    await completeWorkout(supabase as any, 'user-1', 'gym', started.data.bundle.session.id)

    // ...must be exactly what training memory sees for the same auth user + 'gym' context.
    const memory = await assembleTrainingMemory(supabase as any, 'user-1', 'gym')
    expect(memory.recentWorkouts).toHaveLength(1)
    expect(memory.recentWorkouts[0].sessionId).toBe(started.data.bundle.session.id)
  })
})
