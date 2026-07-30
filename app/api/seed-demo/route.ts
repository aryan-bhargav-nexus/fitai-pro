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

// Advisor Demo Gym v2 polish — every one of the 30 advisor-demo members was
// previously getting the exact same DEMO_ASSESSMENT/DEMO_WORKOUT/
// DEMO_NUTRITION text above (a fat-loss member and a strength member had
// byte-identical plans, and the assessment's hardcoded "79 / 34.5kg / 18.2%"
// numbers didn't match the actual inbody_reports row for any member with a
// currentInbody override). This block is additive and ADVISOR-DEMO-ONLY —
// DEMO_ASSESSMENT/DEMO_WORKOUT/DEMO_NUTRITION above are untouched and still
// used exactly as before by seedMemberData/seedIntelligenceScenarios for the
// other three demo orgs. Every exercise_id below is a real, existing catalog
// entry (lib/individual/exerciseLibrary.ts) — no invented ids.
type AdvisorGoal = 'fat_loss' | 'muscle_gain' | 'strength' | 'fitness'

const ADVISOR_WORKOUT_BY_GOAL: Record<AdvisorGoal, unknown> = {
  fat_loss: {
    format: 'gym_v1', plan_name: 'Metabolic Strength & Conditioning — 4 Day',
    overview: 'Full-body strength circuits paired with conditioning finishers to maximize calorie burn while preserving lean mass.',
    days: [
      { day: 'Monday', focus: 'Full Body — Strength Circuit', warmup: '5 min bike, dynamic hips',
        exercises: [
          { exercise_id: 'back_squat', name: 'Barbell Back Squat', sets: 3, reps: '10', rest_seconds: 60, cue: 'Chest up, drive through heels', muscle_group: 'Quads/Glutes' },
          { exercise_id: 'db_row', name: 'Dumbbell Row', sets: 3, reps: '12', rest_seconds: 45, cue: 'Squeeze shoulder blade', muscle_group: 'Back' },
          { exercise_id: 'db_bench_press', name: 'Dumbbell Bench Press', sets: 3, reps: '10', rest_seconds: 60, cue: 'Controlled descent', muscle_group: 'Chest' },
          { exercise_id: 'kettlebell_swing', name: 'Kettlebell Swing', sets: 4, reps: '15', rest_seconds: 45, cue: 'Hip snap, not a squat', muscle_group: 'Posterior chain' },
        ], cooldown: 'Hip flexor stretch', notes: 'Keep rest short to hold heart rate up.' },
      { day: 'Wednesday', focus: 'Lower Body + Core + Conditioning', warmup: '5 min row, leg swings',
        exercises: [
          { exercise_id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', sets: 3, reps: '10', rest_seconds: 60, cue: 'Hinge, soft knees', muscle_group: 'Hamstrings' },
          { exercise_id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', sets: 3, reps: '8/leg', rest_seconds: 60, cue: 'Vertical shin', muscle_group: 'Quads/Glutes' },
          { exercise_id: 'plank', name: 'Plank', sets: 3, reps: '45 sec', rest_seconds: 30, cue: 'Ribs down, glutes tight', muscle_group: 'Core' },
          { exercise_id: 'bw_intervals', name: 'Bodyweight Interval Circuit', sets: 1, reps: '12 min', rest_seconds: 0, cue: 'Sustainable pace, not all-out', muscle_group: 'Conditioning' },
        ], cooldown: 'Full-body stretch', notes: 'Finisher intensity should feel challenging but repeatable.' },
    ],
    weekly_notes: 'Two more sessions (Fri full body, Sat conditioning-focused) follow the same structure.',
    progression: 'Add a rep or a small load increase weekly; deload every 5th week.',
  },
  muscle_gain: {
    format: 'gym_v1', plan_name: 'Hypertrophy Push/Pull/Legs — 4 Day',
    overview: 'Higher-volume push/pull/legs split targeting progressive muscle growth across all major groups.',
    days: [
      { day: 'Monday', focus: 'Push — Chest, Shoulders, Triceps', warmup: '5 min bike, band pull-aparts',
        exercises: [
          { exercise_id: 'barbell_bench_press', name: 'Barbell Bench Press', sets: 4, reps: '8', rest_seconds: 120, cue: 'Tuck elbows, full ROM', muscle_group: 'Chest' },
          { exercise_id: 'db_shoulder_press', name: 'Dumbbell Shoulder Press', sets: 3, reps: '10', rest_seconds: 90, cue: 'Ribs down', muscle_group: 'Shoulders' },
          { exercise_id: 'db_chest_fly', name: 'Dumbbell Chest Fly', sets: 3, reps: '12', rest_seconds: 60, cue: 'Slight elbow bend', muscle_group: 'Chest' },
          { exercise_id: 'triceps_pushdown', name: 'Cable Triceps Pushdown', sets: 3, reps: '12', rest_seconds: 60, cue: 'Elbows pinned to sides', muscle_group: 'Triceps' },
        ], cooldown: 'Chest + shoulder stretch', notes: 'Push close to failure on the last set of each exercise.' },
      { day: 'Wednesday', focus: 'Pull — Back, Biceps', warmup: '5 min row',
        exercises: [
          { exercise_id: 'barbell_row', name: 'Barbell Row', sets: 4, reps: '8', rest_seconds: 120, cue: 'Flat back, pull to lower ribs', muscle_group: 'Back' },
          { exercise_id: 'lat_pulldown', name: 'Lat Pulldown', sets: 3, reps: '10', rest_seconds: 90, cue: 'Drive elbows down', muscle_group: 'Back' },
          { exercise_id: 'db_biceps_curl', name: 'Dumbbell Biceps Curl', sets: 3, reps: '12', rest_seconds: 60, cue: 'No swinging', muscle_group: 'Biceps' },
        ], cooldown: 'Lat stretch', notes: 'Strict form over heavier weight.' },
    ],
    weekly_notes: 'Two more sessions (Fri legs, Sat push/pull accessories) follow the same structure.',
    progression: 'Progressive overload weekly on compounds; deload every 5th week.',
  },
  strength: {
    format: 'gym_v1', plan_name: 'Power & Strength — 4 Day',
    overview: 'Blends explosive plyometrics with heavy compound strength work to raise power output.',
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
  },
  fitness: {
    format: 'gym_v1', plan_name: 'Balanced Full-Body — 4 Day',
    overview: 'Balanced, sustainable full-body training for general fitness — approachable movements, steady progression.',
    days: [
      { day: 'Monday', focus: 'Full Body A', warmup: '5 min bike, dynamic stretching',
        exercises: [
          { exercise_id: 'goblet_squat', name: 'Goblet Squat', sets: 3, reps: '10', rest_seconds: 75, cue: 'Elbows inside knees at bottom', muscle_group: 'Quads/Glutes' },
          { exercise_id: 'inverted_row', name: 'Inverted Row', sets: 3, reps: '10', rest_seconds: 75, cue: 'Straight body line', muscle_group: 'Back' },
          { exercise_id: 'pushup', name: 'Push-Up', sets: 3, reps: '10', rest_seconds: 60, cue: 'Full range, controlled', muscle_group: 'Chest' },
          { exercise_id: 'plank', name: 'Plank', sets: 3, reps: '30 sec', rest_seconds: 30, cue: 'Ribs down', muscle_group: 'Core' },
        ], cooldown: 'Full-body stretch', notes: 'Focus on consistent form over load.' },
      { day: 'Wednesday', focus: 'Full Body B', warmup: '5 min row, leg swings',
        exercises: [
          { exercise_id: 'db_lunge', name: 'Dumbbell Walking Lunge', sets: 3, reps: '10/leg', rest_seconds: 75, cue: 'Upright torso', muscle_group: 'Quads/Glutes' },
          { exercise_id: 'glute_bridge', name: 'Glute Bridge', sets: 3, reps: '15', rest_seconds: 60, cue: 'Squeeze at top', muscle_group: 'Glutes' },
          { exercise_id: 'db_shoulder_press', name: 'Dumbbell Shoulder Press', sets: 3, reps: '10', rest_seconds: 75, cue: 'Ribs down', muscle_group: 'Shoulders' },
          { exercise_id: 'dead_bug', name: 'Dead Bug', sets: 3, reps: '10/side', rest_seconds: 45, cue: 'Low back flat on floor', muscle_group: 'Core' },
        ], cooldown: 'Hip + shoulder stretch', notes: 'Sustainable pace — this is a for-life routine, not a sprint.' },
    ],
    weekly_notes: 'Two more sessions (Fri full body, Sat light cardio + mobility) follow the same structure.',
    progression: 'Add a rep or light load increase every 1-2 weeks; deload if energy is consistently low.',
  },
}

const ADVISOR_NUTRITION_BY_GOAL: Record<AdvisorGoal, unknown> = {
  fat_loss: {
    daily_calories: 1850, protein_g: 150, carbs_g: 150, fats_g: 62,
    overview: 'A moderate calorie deficit with high protein to preserve lean mass while losing fat.',
    meal_plan: [
      { meal: 'Breakfast', time: '8:00 AM', calories: 420, protein_g: 35, carbs_g: 35, fats_g: 15, foods: ['Egg whites', 'Oats', 'Berries'], description: 'Egg whites with oats and berries.' },
      { meal: 'Lunch', time: '1:00 PM', calories: 560, protein_g: 45, carbs_g: 55, fats_g: 18, foods: ['Grilled chicken', 'Quinoa', 'Salad'], description: 'Grilled chicken with quinoa and salad.' },
      { meal: 'Dinner', time: '8:00 PM', calories: 520, protein_g: 45, carbs_g: 40, fats_g: 20, foods: ['Fish', 'Steamed vegetables'], description: 'Fish with steamed vegetables.' },
    ],
    foods_to_eat: ['Lean protein', 'Leafy greens', 'Berries', 'Oats', 'Greek yogurt'],
    foods_to_avoid: ['Sugary drinks', 'Fried foods', 'Refined carbs'],
    hydration: 'Aim for 3 litres of water per day.',
    supplements: ['Whey protein'],
    notes: 'Prioritize protein and fiber at every meal to manage hunger through the deficit.',
  },
  muscle_gain: {
    daily_calories: 2800, protein_g: 170, carbs_g: 320, fats_g: 80,
    overview: 'A steady calorie surplus with high protein to support consistent lean-mass gain.',
    meal_plan: [
      { meal: 'Breakfast', time: '8:00 AM', calories: 650, protein_g: 42, carbs_g: 75, fats_g: 20, foods: ['Oats', 'Whey', 'Peanut butter', 'Banana'], description: 'Oats with whey, peanut butter and banana.' },
      { meal: 'Lunch', time: '1:00 PM', calories: 820, protein_g: 55, carbs_g: 90, fats_g: 24, foods: ['Chicken', 'Rice', 'Vegetables'], description: 'Chicken, rice and vegetables.' },
      { meal: 'Dinner', time: '8:00 PM', calories: 760, protein_g: 50, carbs_g: 80, fats_g: 22, foods: ['Salmon', 'Sweet potato', 'Salad'], description: 'Salmon with sweet potato and salad.' },
    ],
    foods_to_eat: ['Lean meats', 'Eggs', 'Rice', 'Oats', 'Nuts'],
    foods_to_avoid: ['Excess alcohol', 'Empty-calorie snacking that crowds out protein'],
    hydration: 'Aim for 3-4 litres of water per day, more on training days.',
    supplements: ['Whey protein', 'Creatine 5g/day'],
    notes: 'Consistency in hitting the surplus matters more than any single meal.',
  },
  strength: {
    daily_calories: 2650, protein_g: 165, carbs_g: 300, fats_g: 78,
    overview: 'A slight surplus for power and lean-mass gain, high protein.',
    meal_plan: [
      { meal: 'Breakfast', time: '8:00 AM', calories: 620, protein_g: 40, carbs_g: 70, fats_g: 18, foods: ['Oats', 'Whey', 'Banana'], description: 'Oats with whey and fruit.' },
      { meal: 'Lunch', time: '1:00 PM', calories: 780, protein_g: 50, carbs_g: 85, fats_g: 22, foods: ['Chicken', 'Rice', 'Vegetables'], description: 'Chicken, rice and vegetables.' },
      { meal: 'Dinner', time: '8:00 PM', calories: 720, protein_g: 48, carbs_g: 75, fats_g: 20, foods: ['Salmon', 'Potato', 'Salad'], description: 'Salmon with potato and salad.' },
    ],
    foods_to_eat: ['Lean meats', 'Eggs', 'Rice', 'Oats', 'Leafy greens'],
    foods_to_avoid: ['Late-night heavy meals before training days'],
    hydration: 'Aim for 3 litres of water per day.',
    supplements: ['Whey protein', 'Creatine 5g/day'],
    notes: 'Time carbohydrates around training sessions for performance.',
  },
  fitness: {
    daily_calories: 2100, protein_g: 130, carbs_g: 220, fats_g: 65,
    overview: 'A balanced, maintenance-level plan supporting general fitness and energy through the day.',
    meal_plan: [
      { meal: 'Breakfast', time: '8:00 AM', calories: 480, protein_g: 30, carbs_g: 55, fats_g: 15, foods: ['Greek yogurt', 'Granola', 'Fruit'], description: 'Greek yogurt with granola and fruit.' },
      { meal: 'Lunch', time: '1:00 PM', calories: 650, protein_g: 40, carbs_g: 70, fats_g: 20, foods: ['Turkey wrap', 'Side salad'], description: 'Turkey wrap with a side salad.' },
      { meal: 'Dinner', time: '8:00 PM', calories: 620, protein_g: 40, carbs_g: 65, fats_g: 20, foods: ['Stir-fry vegetables', 'Tofu or chicken', 'Rice'], description: 'Stir-fry with rice.' },
    ],
    foods_to_eat: ['Whole grains', 'Vegetables', 'Lean protein', 'Fruit'],
    foods_to_avoid: ['Excess processed snacks'],
    hydration: 'Aim for 2.5-3 litres of water per day.',
    supplements: [],
    notes: 'This plan supports consistent training without a strict deficit or surplus.',
  },
}

const ADVISOR_GOAL_FOCUS: Record<AdvisorGoal, string> = {
  fat_loss: 'Sustainable fat loss through a moderate deficit, higher training frequency and protein-forward nutrition, while preserving lean muscle mass.',
  muscle_gain: 'Progressive hypertrophy across all major muscle groups, supported by a consistent calorie surplus and high protein intake.',
  strength: 'Explosive lower-body power, posterior-chain strength, and progressive load on the main compound lifts.',
  fitness: 'Building a sustainable, well-rounded training habit — balanced strength and conditioning without an aggressive body-composition target.',
}

// Assessment is built from the member's ACTUAL seeded InBody numbers (not a
// hardcoded figure) so the text on their profile always matches the report
// data shown elsewhere — the exact contradiction this replaces.
function buildAdvisorAssessment(goal: AdvisorGoal, experience: string, current: { inbodyScore: number; smmKg: number; bodyFatPercentage: number; visceralFat: number }): string {
  return `## Fitness Status Overview
A ${experience} base — BCA score ${current.inbodyScore}, ${current.smmKg.toFixed(1)} kg skeletal muscle mass, ${current.bodyFatPercentage.toFixed(1)}% body fat.

## Key Red Flags & Concerns
${current.visceralFat <= 9 ? `No major red flags. Visceral fat (${current.visceralFat}) is in the healthy range.` : `Visceral fat (${current.visceralFat}) is elevated — worth monitoring alongside the training and nutrition plan below.`}

## Primary Focus Areas
${ADVISOR_GOAL_FOCUS[goal]}

## Goal Feasibility
A realistic outcome over the next 8-12 weeks with consistent training and nutrition adherence.`
}

type SB = ReturnType<typeof createServiceClient>

// A minimal, real (not fabricated-signal) workout_sessions row — status
// 'completed' is what evaluateWorkoutAdherenceDeclining's window query reads
// (lib/services/signals.ts). Only used for the one advisor-demo member
// scripted with a workoutSessions spec (see AdvisorMember).
function workoutSessionRow(memberId: string, gymId: string, daysAgo: number) {
  const at = daysAgoIso(daysAgo)
  return {
    member_id: memberId, gym_id: gymId, audience: 'gym' as const,
    source_day_label: 'Workout', status: 'completed' as const,
    started_at: at, completed_at: at, last_activity_at: at,
  }
}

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

// Root-cause fix (Advisor Demo Gym data-integrity investigation): the old
// per-table "insert only if this member has zero rows" guards made a
// reseed a no-op for any member who already existed — which was ALL of
// them, since this gym is never freshly created, only redesigned in place.
// A redesigned blueprint (new checkin/attendance/plan content) silently
// never reached a single existing member; only `profiles` (an unconditional
// update) and `inbody_reports` (accidentally date-keyed, so it just kept
// accumulating extra rows) ever changed. Advisor-demo accounts are pure
// synthetic fixtures (name says "Synthetic" outright) — there is no real
// user data here to protect — so the correct contract for THIS gym only is
// "every reseed fully regenerates every member's demo artifacts," not
// "insert if absent." This does not touch seedMemberData/
// seedIntelligenceScenarios above, which still serve the other demo orgs
// with the original insert-if-absent behaviour, unchanged.
//
// Every table cleared here is demo-GENERATED content, never the account
// itself: the member's `profiles` row (and its auth user) is preserved and
// simply updated in place, exactly as before. Children are deleted before
// parents even though every FK below already cascades (member_signals ->
// member_signal_evidence/trainer_signal_actions, member_memories ->
// member_memory_evidence, plans -> plan_versions, weekly_checkins ->
// weekly_checkin_responses, workout_sessions -> workout_session_exercises ->
// workout_sets) — explicit beats relying silently on cascade config, and
// gives an exact, auditable list of what gets cleared. gym_id is included
// as a second, defensive filter on every table that has the column, so a
// bug can never make this reach into another gym's data; inbody_reports
// and plans have no gym_id column, so member_id alone (already unique to
// one advisor-demo member) scopes those two.
async function clearAdvisorMemberArtifacts(supabase: SB, memberId: string, gymId: string) {
  await supabase.from('trainer_signal_actions').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('member_signal_evidence').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('member_signals').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('member_memory_evidence').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('member_memories').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('workout_sessions').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('plan_versions').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('plans').delete().eq('member_id', memberId)
  await supabase.from('weekly_checkin_responses').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('weekly_checkins').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('attendance_logs').delete().eq('member_id', memberId).eq('gym_id', gymId)
  await supabase.from('inbody_reports').delete().eq('member_id', memberId)
  await supabase.from('member_events').delete().eq('member_id', memberId).eq('gym_id', gymId)
  // member_state is deliberately NOT deleted — it's a single upserted row
  // per member (member_id is its primary key) that rebuildMemberState
  // recomputes in place from whatever source data currently exists; its
  // two source pointers (current_plan_id, latest_inbody_id) are already
  // ON DELETE SET NULL against plans/inbody_reports, so the deletes above
  // can never leave it referencing a row that no longer exists.
}

// Strategic Advisor Demo — a second, fully isolated gym (own owner, 4
// trainers, 30 members) under the `advisor-demo.*@vytal.app` convention.
// Entirely additive at the ORG level: never touches the original 'Vytal
// Demo Gym' or its accounts. Each member's own demo artifacts, however,
// are fully cleared and regenerated on every run (see
// clearAdvisorMemberArtifacts above) — no signal or feed row is ever
// written directly either way, only authoritative source rows that the
// real rebuild functions then evaluate.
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

  // profiles.assigned_trainer_id now exists (supabase/trainer-assignment.sql,
  // lib/services/permissions.ts) but is deliberately left unset here — this
  // change is data-only (Advisor Demo Gym v2 blueprint) and explicitly out
  // of scope for wiring up trainer assignment. Every member currently falls
  // into the "assigned_trainer_id IS NULL" general pool, so all 4 trainers
  // see an identical, gym-wide Action Centre. Assigning members across
  // ADVISOR_TRAINERS is a ready, separate follow-up once that feature is
  // approved for this demo — nothing here blocks it.

  const memberEmails: string[] = []
  for (const m of ADVISOR_MEMBERS) {
    const email = `advisor-demo.${m.emailSlug}@vytal.app`
    const user = await ensureUser(supabase, email, m.name, 'member')
    await supabase.from('profiles').update({
      role: 'member', name: m.name, gym_id: gymId, audience: 'gym', age: m.age, gender: m.gender,
      primary_goal: m.goal, training_experience: m.experience, days_available: 4,
      dietary_preference: 'non_vegetarian', onboarding_complete: true,
    }).eq('id', user.profileId)

    // Full clear-then-regenerate (not update-in-place) — see
    // clearAdvisorMemberArtifacts's header comment for why. Every insert
    // below is now unconditional: the guards that used to check "does this
    // row already exist" are gone because the answer is always "no" at
    // this point in a given run.
    await clearAdvisorMemberArtifacts(supabase, user.profileId, gymId)

    if (m.priorInbody) {
      await supabase.from('inbody_reports').insert({
        member_id: user.profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+BCA',
        weight_kg: m.priorInbody.weightKg, smm_kg: m.priorInbody.smmKg, body_fat_percentage: m.priorInbody.bodyFatPercentage,
        bmi: m.priorInbody.bmi, bmr_kcal: m.priorInbody.bmrKcal, visceral_fat: m.priorInbody.visceralFat, inbody_score: m.priorInbody.inbodyScore, created_at: daysAgoIso(m.priorInbody.daysAgo),
      })
    }
    // currentInbody lets a persona's CURRENT body composition differ (a
    // weight-loss member shouldn't share numbers with a muscle-gain member)
    // — falls back to the original flat default when a member has no story
    // that needs one.
    const current = m.currentInbody ?? { weightKg: 74, smmKg: 32.8, bodyFatPercentage: 17.5, bmi: 23.4, bmrKcal: 1650, visceralFat: 7, inbodyScore: 76 }
    await supabase.from('inbody_reports').insert({
      member_id: user.profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+BCA',
      weight_kg: current.weightKg, smm_kg: current.smmKg, body_fat_percentage: current.bodyFatPercentage,
      bmi: current.bmi, bmr_kcal: current.bmrKcal, visceral_fat: current.visceralFat, inbody_score: current.inbodyScore,
      created_at: daysAgoIso(m.inbodyDaysAgo),
    })

    const generatedDaysAgo = m.category === 'new' ? Math.max(m.inbodyDaysAgo, 2) : 60
    await supabase.from('plans').insert({
      member_id: user.profileId,
      trainer_assessment: buildAdvisorAssessment(m.goal, m.experience, current),
      workout_plan: JSON.stringify(ADVISOR_WORKOUT_BY_GOAL[m.goal]),
      nutrition_plan: JSON.stringify(ADVISOR_NUTRITION_BY_GOAL[m.goal]),
      generated_at: daysAgoIso(generatedDaysAgo), is_current: true,
    })

    if (m.checkins.length > 0) {
      await supabase.from('weekly_checkins').insert(m.checkins.map(c => checkinRow(user.profileId, gymId, c.daysAgo, c.raw)))
    }
    if (m.attendanceDaysAgo.length > 0) {
      await supabase.from('attendance_logs').insert(m.attendanceDaysAgo.map(d => attendanceRow(user.profileId, gymId, d)))
    }

    // workout.adherence_declining reads real completed workout_sessions —
    // the only signal type that needs this table, and only one advisor-demo
    // member (m10) is scripted to exercise it. Everyone else is untouched
    // (no workout_sessions rows), same as before this change.
    if (m.workoutSessions) {
      const allDaysAgo = [...m.workoutSessions.previousDaysAgo, ...m.workoutSessions.recentDaysAgo]
      await supabase.from('workout_sessions').insert(allDaysAgo.map(d => workoutSessionRow(user.profileId, gymId, d)))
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
