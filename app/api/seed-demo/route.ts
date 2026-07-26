import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'
import { rebuildMemberState } from '@/lib/services/memberState'
import { rebuildMemberSignals } from '@/lib/services/signals'
import { rebuildMemberMemories } from '@/lib/services/memberMemory'
import { INTELLIGENCE_SCENARIOS, checkinRow, attendanceRow, daysAgoIso } from '@/lib/demo/intelligenceScenarios'
import { ADVISOR_GYM_NAME, ADVISOR_OWNER, ADVISOR_TRAINERS, ADVISOR_MEMBERS } from '@/lib/demo/advisorDemoScenarios'

export const maxDuration = 120

// One-time demo seeder. Guarded by a secret key in the query string so it
// can run without a logged-in session. Safe to re-run (idempotent).
// The access key and demo password come from the environment; if either is
// unset the route is disabled — no hard-coded backdoor lives in source.
const SEED_KEY = process.env.SEED_KEY
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD

const DEMO_ASSESSMENT = `## Fitness Status Overview
An intermediate base — BCA score 79, 34.5 kg skeletal muscle mass, 18.2% body fat. Composition is healthy; priority is lean mass and sport-specific power.

## Key Red Flags & Concerns
No major red flags. Visceral fat (8) is healthy. Peanut allergy noted — nutrition avoids all peanut sources.

## Primary Focus Areas
Explosive lower-body power, posterior-chain strength, progressive hypertrophy across a 4–5 day split.

## Goal Feasibility
Target vertical-jump increase in 12 weeks is realistic with consistent plyometrics + strength and adequate protein.`

// Phase 2E.1 — demo data now uses the canonical gym_v1 contract (real
// exercise_id values resolving through lib/individual/exerciseLibrary.ts,
// including the trap_bar_deadlift/box_jump/weighted_pull_up entries Phase
// 2E.1 added specifically because this demo data needed them) rather than
// the old free-text shape, so this demo identity is honest proof that
// workout logging (Phase 2E, once restarted) can consume a real Gym plan
// without any name-matching guesswork — see Phase 2E.1 Part 13's success
// condition. `name` fields intentionally already match the catalog's
// canonical display name (generation would overwrite them anyway).
const DEMO_WORKOUT = JSON.stringify({
  format: 'gym_v1',
  plan_name: 'Power & Hypertrophy — 4 Day',
  overview: 'Blends explosive plyometrics with progressive strength to raise power and lean mass.',
  days: [
    { day: 'Monday', focus: 'Lower — Power', warmup: '5 min bike, hips + ankles',
      exercises: [
        { exercise_id: 'trap_bar_deadlift', name: 'Trap-Bar Deadlift', sets: 4, reps: '5', rest_seconds: 150, cue: 'Drive floor away, flat back', muscle_group: 'Posterior chain' },
        { exercise_id: 'box_jump', name: 'Box Jump', sets: 5, reps: '3', rest_seconds: 90, cue: 'Land soft, full hip extension', muscle_group: 'Power' },
        { exercise_id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', sets: 3, reps: '8/leg', rest_seconds: 90, cue: 'Vertical shin', muscle_group: 'Quads/Glutes' },
      ], cooldown: 'Hip flexor + calf stretch', notes: 'Jumps before fatigue.' },
    { day: 'Wednesday', focus: 'Upper — Strength', warmup: 'Band pull-aparts',
      exercises: [
        { exercise_id: 'barbell_bench_press', name: 'Barbell Bench Press', sets: 4, reps: '6', rest_seconds: 150, cue: 'Tuck elbows', muscle_group: 'Chest' },
        { exercise_id: 'weighted_pull_up', name: 'Weighted Pull-Up', sets: 4, reps: '6', rest_seconds: 120, cue: 'Full hang to chin over bar', muscle_group: 'Back' },
        { exercise_id: 'db_shoulder_press', name: 'Dumbbell Shoulder Press', sets: 3, reps: '10', rest_seconds: 90, cue: 'Ribs down', muscle_group: 'Shoulders' },
      ], cooldown: 'Lat + pec stretch', notes: 'Add load when top reps hit.' },
  ],
  weekly_notes: 'Two more sessions (Fri lower hypertrophy, Sat upper) follow the same structure.',
  progression: 'Progressive overload weekly; deload every 5th week.',
})

const DEMO_NUTRITION = JSON.stringify({
  daily_calories: 2650, protein_g: 165, carbs_g: 300, fats_g: 78,
  overview: 'A slight surplus for lean-mass gain, high protein, peanut-free.',
  meal_plan: [
    { meal: 'Breakfast', time: '8:00 AM', calories: 620, protein_g: 40, carbs_g: 70, fats_g: 18, foods: ['Oats', 'Whey', 'Banana'], description: 'Oats with whey and fruit.' },
    { meal: 'Lunch', time: '1:00 PM', calories: 780, protein_g: 50, carbs_g: 85, fats_g: 22, foods: ['Chicken', 'Rice', 'Veg'], description: 'Chicken, rice and vegetables.' },
    { meal: 'Dinner', time: '8:00 PM', calories: 720, protein_g: 48, carbs_g: 75, fats_g: 20, foods: ['Salmon', 'Potato', 'Salad'], description: 'Salmon with potato and salad.' },
  ],
  foods_to_eat: ['Lean meats', 'Eggs', 'Rice', 'Oats', 'Leafy greens'],
  foods_to_avoid: ['Peanuts', 'Peanut oil', 'Anything with peanut traces'],
  hydration: 'Aim for 3 litres of water per day.',
  supplements: ['Whey protein', 'Creatine 5g/day'],
  notes: 'Peanut allergy — all peanut sources excluded.',
})

type SB = ReturnType<typeof createServiceClient>

async function ensureUser(supabase: SB, email: string, name: string, role: string): Promise<{ userId: string; profileId: string }> {
  const { data: existing } = await supabase.from('profiles').select('id, user_id').eq('email', email).maybeSingle()
  if (existing?.user_id) {
    await supabase.auth.admin.updateUserById(existing.user_id, { password: DEMO_PASSWORD!, email_confirm: true })
    return { userId: existing.user_id, profileId: existing.id }
  }
  const { data: created, error } = await supabase.auth.admin.createUser({ email, password: DEMO_PASSWORD!, email_confirm: true, user_metadata: { name, role } })
  if (error || !created.user) throw new Error(`create ${email} failed: ${error?.message}`)
  const { data: prof } = await supabase.from('profiles').select('id').eq('user_id', created.user.id).eq('is_primary', true).single()
  if (!prof) throw new Error(`profile not created for ${email}`)
  return { userId: created.user.id, profileId: prof.id }
}

async function ensureOrg(supabase: SB, name: string, ownerUserId: string, ownerEmail: string, type: string): Promise<string> {
  const { data: existing } = await supabase.from('gyms').select('id').eq('owner_id', ownerUserId).maybeSingle()
  if (existing) {
    await supabase.from('gyms').update({ name, type }).eq('id', existing.id)
    return existing.id
  }
  const { data: g, error } = await supabase.from('gyms').insert({ name, owner_id: ownerUserId, owner_email: ownerEmail, type, status: 'active' }).select('id').single()
  if (error || !g) throw new Error('create org failed: ' + error?.message)
  return g.id
}

async function seedMemberData(supabase: SB, profileId: string) {
  const { count: ib } = await supabase.from('inbody_reports').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
  if (!ib) {
    await supabase.from('inbody_reports').insert({ member_id: profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+BCA', weight_kg: 78, smm_kg: 34.5, body_fat_percentage: 18.2, bmi: 24.1, bmr_kcal: 1720, visceral_fat: 8, inbody_score: 79 })
  }
  const { count: pl } = await supabase.from('plans').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
  if (!pl) {
    // is_current: true — required since supabase/phase5-events-state.sql added
    // a partial unique index on (member_id) where is_current, and every read
    // that shows "the member's plan" now filters on it.
    await supabase.from('plans').insert({ member_id: profileId, trainer_assessment: DEMO_ASSESSMENT, workout_plan: DEMO_WORKOUT, nutrition_plan: DEMO_NUTRITION, generated_at: new Date().toISOString(), is_current: true })
  }
}

// Scenario data + row builders live in lib/demo/intelligenceScenarios.ts —
// this route only orchestrates writing them (see the import above).
async function seedIntelligenceScenarios(supabase: SB, gymId: string): Promise<string[]> {
  const seeded: string[] = []
  for (const scenario of INTELLIGENCE_SCENARIOS) {
    const email = `demo.${scenario.emailSlug}@vytal.app`
    const user = await ensureUser(supabase, email, scenario.name, 'member')
    await supabase.from('profiles').update({
      role: 'member', name: scenario.name, gym_id: gymId, audience: 'gym',
      age: 27, gender: 'female', primary_goal: scenario.goal, training_experience: scenario.experience,
      days_available: 4, dietary_preference: 'non_vegetarian', onboarding_complete: true,
    }).eq('id', user.profileId)

    const { count: ibCount } = await supabase.from('inbody_reports').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId)
    if (!ibCount) {
      await supabase.from('inbody_reports').insert({
        member_id: user.profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+BCA',
        weight_kg: 74, smm_kg: 32.8, body_fat_percentage: 17.5, bmi: 23.4, bmr_kcal: 1650, visceral_fat: 7, inbody_score: 76,
        created_at: daysAgoIso(scenario.inbodyDaysAgo),
      })
    }

    const { count: planCount } = await supabase.from('plans').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId)
    if (!planCount) {
      // generated_at is 60 days ago for every scenario except 'inactive',
      // which needs it recent enough to demo but old enough to itself
      // exceed the inactivity threshold when there is zero attendance to
      // fall back on (see evaluateAttendanceInactive's planGeneratedAt fallback).
      const generatedDaysAgo = scenario.emailSlug === 'inactive' ? 20 : 60
      await supabase.from('plans').insert({
        member_id: user.profileId, trainer_assessment: DEMO_ASSESSMENT, workout_plan: DEMO_WORKOUT, nutrition_plan: DEMO_NUTRITION,
        generated_at: daysAgoIso(generatedDaysAgo), is_current: true,
      })
    }

    if (scenario.checkins.length > 0) {
      const { count: checkinCount } = await supabase.from('weekly_checkins').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId)
      if (!checkinCount) {
        await supabase.from('weekly_checkins').insert(scenario.checkins.map(c => checkinRow(user.profileId, gymId, c.daysAgo, c.raw)))
      }
    }

    if (scenario.attendanceDaysAgo.length > 0) {
      const { count: attCount } = await supabase.from('attendance_logs').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId)
      if (!attCount) {
        await supabase.from('attendance_logs').insert(scenario.attendanceDaysAgo.map(d => attendanceRow(user.profileId, gymId, d)))
      }
    }

    // member_state is a derived cache — rebuild it from the authoritative
    // data just written (the same path a real "rebuild" admin action would
    // use), then run the real Phase 3 evaluation over it, then the real
    // Phase 5A memory evaluation over the resulting active signals + profile
    // fields. All three calls are idempotent and reconciliation-based:
    // re-running this seeder never duplicates or fabricates a signal or
    // memory, it only reconfirms or updates what the real data supports.
    await rebuildMemberState(supabase, user.profileId)
    await rebuildMemberSignals(supabase, user.profileId)
    await rebuildMemberMemories(supabase, user.profileId)

    seeded.push(email)
  }
  return seeded
}

// Strategic Advisor Demo — a second, fully isolated gym (own owner, 4
// trainers, 30 members) under the `advisor-demo.*@vytal.app` convention.
// Entirely additive: never touches the original 'Vytal Demo Gym' or its
// accounts. Follows the identical idempotent/real-pipeline pattern as
// seedIntelligenceScenarios above — no signal or feed row is ever written
// directly, only authoritative source rows that the real rebuild functions
// then evaluate.
async function seedAdvisorDemo(supabase: SB) {
  const owner = await ensureUser(supabase, `advisor-demo.${ADVISOR_OWNER.emailSlug}@vytal.app`, ADVISOR_OWNER.name, 'gym_owner')
  const gymId = await ensureOrg(supabase, ADVISOR_GYM_NAME, owner.userId, `advisor-demo.${ADVISOR_OWNER.emailSlug}@vytal.app`, 'gym')
  await supabase.from('profiles').update({ role: 'gym_owner', name: ADVISOR_OWNER.name, gym_id: gymId, audience: 'gym', onboarding_complete: true }).eq('id', owner.profileId)

  const trainerEmails: string[] = []
  for (const t of ADVISOR_TRAINERS) {
    const email = `advisor-demo.${t.emailSlug}@vytal.app`
    const trainer = await ensureUser(supabase, email, t.name, 'trainer')
    await supabase.from('profiles').update({ role: 'trainer', name: t.name, gym_id: gymId, audience: 'gym', onboarding_complete: true }).eq('id', trainer.profileId)
    trainerEmails.push(email)
  }

  // No member->trainer assignment column exists anywhere in the schema
  // (profiles/trainer_signal_actions/etc. only carry gym_id) — trainers get
  // gym-wide access via RLS role checks, not a per-member link. Distribution
  // across trainers is therefore reported, not persisted (see final report).

  const memberEmails: string[] = []
  for (const m of ADVISOR_MEMBERS) {
    const email = `advisor-demo.${m.emailSlug}@vytal.app`
    const user = await ensureUser(supabase, email, m.name, 'member')
    await supabase.from('profiles').update({
      role: 'member', name: m.name, gym_id: gymId, audience: 'gym', age: m.age, gender: m.gender,
      primary_goal: m.goal, training_experience: m.experience, days_available: 4,
      dietary_preference: 'non_vegetarian', onboarding_complete: true,
    }).eq('id', user.profileId)

    if (m.priorInbody) {
      const { count } = await supabase.from('inbody_reports').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId).eq('created_at', daysAgoIso(m.priorInbody.daysAgo))
      if (!count) {
        await supabase.from('inbody_reports').insert({
          member_id: user.profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+BCA',
          weight_kg: m.priorInbody.weightKg, smm_kg: m.priorInbody.smmKg, body_fat_percentage: m.priorInbody.bodyFatPercentage,
          bmi: 23.0, bmr_kcal: 1600, visceral_fat: 9, inbody_score: m.priorInbody.inbodyScore, created_at: daysAgoIso(m.priorInbody.daysAgo),
        })
      }
    }
    const { count: ibCount } = await supabase.from('inbody_reports').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId).eq('created_at', daysAgoIso(m.inbodyDaysAgo))
    if (!ibCount) {
      await supabase.from('inbody_reports').insert({
        member_id: user.profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+BCA',
        weight_kg: 74, smm_kg: 32.8, body_fat_percentage: 17.5, bmi: 23.4, bmr_kcal: 1650, visceral_fat: 7, inbody_score: 76,
        created_at: daysAgoIso(m.inbodyDaysAgo),
      })
    }

    const { count: planCount } = await supabase.from('plans').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId)
    if (!planCount) {
      const generatedDaysAgo = m.category === 'new' ? Math.max(m.inbodyDaysAgo, 2) : 60
      await supabase.from('plans').insert({
        member_id: user.profileId, trainer_assessment: DEMO_ASSESSMENT, workout_plan: DEMO_WORKOUT, nutrition_plan: DEMO_NUTRITION,
        generated_at: daysAgoIso(generatedDaysAgo), is_current: true,
      })
    }

    if (m.checkins.length > 0) {
      const { count: checkinCount } = await supabase.from('weekly_checkins').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId)
      if (!checkinCount) {
        await supabase.from('weekly_checkins').insert(m.checkins.map(c => checkinRow(user.profileId, gymId, c.daysAgo, c.raw)))
      }
    }
    if (m.attendanceDaysAgo.length > 0) {
      const { count: attCount } = await supabase.from('attendance_logs').select('*', { count: 'exact', head: true }).eq('member_id', user.profileId)
      if (!attCount) {
        await supabase.from('attendance_logs').insert(m.attendanceDaysAgo.map(d => attendanceRow(user.profileId, gymId, d)))
      }
    }

    await rebuildMemberState(supabase, user.profileId)
    await rebuildMemberSignals(supabase, user.profileId)
    await rebuildMemberMemories(supabase, user.profileId)

    memberEmails.push(email)
  }

  return { gymId, ownerEmail: `advisor-demo.${ADVISOR_OWNER.emailSlug}@vytal.app`, trainerEmails, memberEmails }
}

async function resetAdvisorWorkflow(supabase: SB, gymId: string) {
  const { data: gymSignalIds } = await supabase.from('member_signals').select('id').eq('gym_id', gymId)
  const ids = (gymSignalIds ?? []).map((s: { id: string }) => s.id)
  if (ids.length > 0) {
    await supabase.from('trainer_signal_actions').delete().in('signal_id', ids)
  }
}

export async function GET(req: NextRequest) {
  try {
    // Throttle to slow key brute-forcing: 10 attempts/IP/hour.
    if (!(await checkRateLimit(`seed-demo:${clientIp(req)}`, 10, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    // Disabled unless both env vars are configured — prevents an accidental
    // publicly-reachable super_admin seeder in production.
    if (!SEED_KEY || !DEMO_PASSWORD) {
      return NextResponse.json({ error: 'Seeder disabled' }, { status: 404 })
    }
    const providedKey = new URL(req.url).searchParams.get('key') || ''
    if (providedKey.length !== SEED_KEY.length ||
        !crypto.timingSafeEqual(Buffer.from(providedKey), Buffer.from(SEED_KEY))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const supabase = createServiceClient()

    // Super admin
    const admin = await ensureUser(supabase, 'demo.admin@vytal.app', 'Demo Admin', 'super_admin')
    await supabase.from('profiles').update({ role: 'super_admin', name: 'Demo Admin', audience: 'gym', onboarding_complete: true }).eq('id', admin.profileId)

    // --- GYM ---
    const owner = await ensureUser(supabase, 'demo.owner@vytal.app', 'Demo Gym Owner', 'gym_owner')
    const gymId = await ensureOrg(supabase, 'Vytal Demo Gym', owner.userId, 'demo.owner@vytal.app', 'gym')
    await supabase.from('profiles').update({ role: 'gym_owner', name: 'Demo Gym Owner', gym_id: gymId, audience: 'gym', onboarding_complete: true }).eq('id', owner.profileId)
    const member = await ensureUser(supabase, 'demo.member@vytal.app', 'Demo Member', 'member')
    await supabase.from('profiles').update({
      role: 'member', name: 'Demo Member', gym_id: gymId, audience: 'gym', age: 28, gender: 'male',
      primary_goal: 'muscle_gain', training_experience: 'intermediate', days_available: 4, dietary_preference: 'non_vegetarian',
      sport: 'Basketball', target_goal: 'Increase vertical jump', goal_timeframe: 'in 12 weeks',
      available_equipment: ['Dumbbells', 'Barbell & plates', 'Bench'], allergens: ['Peanuts'], onboarding_complete: true,
    }).eq('id', member.profileId)
    await seedMemberData(supabase, member.profileId)

    // --- INTELLIGENCE DEMO SCENARIOS (Vytal Demo Gym only) ---
    // Optional, additive to the single "Demo Member" above — gives the
    // Trainer Intelligence Feed enough realistic, gym-scoped, real-architecture
    // signals to demo convincingly. Skipped unless explicitly requested so a
    // plain re-seed of the 4 existing demo orgs stays fast and unchanged.
    let intelligenceScenariosSeeded: string[] = []
    if (new URL(req.url).searchParams.get('scenarios') === '1') {
      intelligenceScenariosSeeded = await seedIntelligenceScenarios(supabase, gymId)
    }

    // Optional, explicit, gym-scoped workflow reset — clears any
    // acknowledge/actioned/dismissed state accumulated during a previous
    // demo/rehearsal so every intelligence item starts Unreviewed again.
    // Never touches member_signals/member_signal_evidence (detection truth
    // is untouched) and is hard-scoped to this one demo gym's signals only.
    let workflowReset = false
    if (new URL(req.url).searchParams.get('resetWorkflow') === '1') {
      const { data: gymSignalIds } = await supabase.from('member_signals').select('id').eq('gym_id', gymId)
      const ids = (gymSignalIds ?? []).map((s: { id: string }) => s.id)
      if (ids.length > 0) {
        await supabase.from('trainer_signal_actions').delete().in('signal_id', ids)
      }
      workflowReset = true
    }

    // --- SPORTS ACADEMY ---
    const coach = await ensureUser(supabase, 'demo.coach@vytal.app', 'Demo Coach', 'gym_owner')
    const academyId = await ensureOrg(supabase, 'Vytal Demo Academy', coach.userId, 'demo.coach@vytal.app', 'academy')
    await supabase.from('profiles').update({ role: 'gym_owner', name: 'Demo Coach', gym_id: academyId, audience: 'academy', onboarding_complete: true }).eq('id', coach.profileId)
    const athlete = await ensureUser(supabase, 'demo.athlete@vytal.app', 'Demo Athlete', 'member')
    await supabase.from('profiles').update({
      role: 'member', name: 'Demo Athlete', gym_id: academyId, audience: 'academy', age: 19, gender: 'male',
      primary_goal: 'strength', training_experience: 'intermediate', days_available: 5, dietary_preference: 'non_vegetarian',
      sport: 'Basketball', position: 'Point Guard', team_name: 'U-19 First Team', competition_date: 'Nationals — 15 Sep 2026',
      target_goal: 'Increase vertical jump', goal_timeframe: 'in 12 weeks', onboarding_complete: true,
    }).eq('id', athlete.profileId)
    await seedMemberData(supabase, athlete.profileId)

    // --- PRIVATE TRAINER ---
    const trainer = await ensureUser(supabase, 'demo.trainer@vytal.app', 'Demo Trainer', 'gym_owner')
    const practiceId = await ensureOrg(supabase, 'Vytal Demo Practice', trainer.userId, 'demo.trainer@vytal.app', 'trainer')
    await supabase.from('profiles').update({ role: 'gym_owner', name: 'Demo Trainer', gym_id: practiceId, audience: 'trainer', onboarding_complete: true }).eq('id', trainer.profileId)
    const client = await ensureUser(supabase, 'demo.client@vytal.app', 'Demo Client', 'member')
    await supabase.from('profiles').update({
      role: 'member', name: 'Demo Client', gym_id: practiceId, audience: 'trainer', age: 34, gender: 'female',
      primary_goal: 'fat_loss', training_experience: 'beginner', days_available: 3, dietary_preference: 'vegetarian',
      target_goal: 'Run a 10K', goal_timeframe: 'in 10 weeks', available_equipment: ['Dumbbells', 'Resistance bands'], onboarding_complete: true,
    }).eq('id', client.profileId)
    await seedMemberData(supabase, client.profileId)

    // --- INDIVIDUAL (self-serve, no org) ---
    const solo = await ensureUser(supabase, 'demo.solo@vytal.app', 'Demo Individual', 'member')
    await supabase.from('profiles').update({
      role: 'member', name: 'Demo Individual', gym_id: null, audience: 'individual', age: 25, gender: 'male',
      primary_goal: 'fitness', training_experience: 'beginner', days_available: 4, dietary_preference: 'eggetarian',
      available_equipment: ['Bodyweight only', 'Dumbbells', 'Resistance bands'], target_goal: 'Get lean and fit', goal_timeframe: 'in 16 weeks', onboarding_complete: true,
    }).eq('id', solo.profileId)
    await seedMemberData(supabase, solo.profileId)

    // --- STRATEGIC ADVISOR DEMO (separate, isolated gym) ---
    // Opt-in and fully additive — never touches 'Vytal Demo Gym' or any
    // account created above. Safe to combine with resetWorkflow=1 in the
    // same request; that param only ever scopes to the original demo gym's
    // gymId, never this one.
    let advisorSeed: { gymId: string; ownerEmail: string; trainerEmails: string[]; memberEmails: string[] } | null = null
    if (new URL(req.url).searchParams.get('advisor') === '1') {
      advisorSeed = await seedAdvisorDemo(supabase)
    }
    let advisorWorkflowReset = false
    if (advisorSeed && new URL(req.url).searchParams.get('advisorReset') === '1') {
      await resetAdvisorWorkflow(supabase, advisorSeed.gymId)
      advisorWorkflowReset = true
    }

    return NextResponse.json({
      success: true,
      password: DEMO_PASSWORD,
      intelligenceScenariosSeeded,
      workflowReset,
      advisorDemo: advisorSeed ? { ...advisorSeed, workflowReset: advisorWorkflowReset } : null,
      accounts: [
        { audience: '—', role: 'super_admin', email: 'demo.admin@vytal.app' },
        { audience: 'gym', role: 'gym_owner', email: 'demo.owner@vytal.app' },
        { audience: 'gym', role: 'member', email: 'demo.member@vytal.app' },
        { audience: 'academy', role: 'coach', email: 'demo.coach@vytal.app' },
        { audience: 'academy', role: 'athlete', email: 'demo.athlete@vytal.app' },
        { audience: 'trainer', role: 'trainer', email: 'demo.trainer@vytal.app' },
        { audience: 'trainer', role: 'client', email: 'demo.client@vytal.app' },
        { audience: 'individual', role: 'member', email: 'demo.solo@vytal.app' },
      ],
    })
  } catch (err) {
    await logError('seed-demo', err, { severity: 'warning' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Seed failed' }, { status: 500 })
  }
}
