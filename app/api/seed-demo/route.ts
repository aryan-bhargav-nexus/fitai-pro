import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'

export const maxDuration = 60

// One-time demo seeder. Guarded by a secret key in the query string so it
// can run without a logged-in session. Safe to re-run (idempotent).
// The access key and demo password come from the environment; if either is
// unset the route is disabled — no hard-coded backdoor lives in source.
const SEED_KEY = process.env.SEED_KEY
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD

const DEMO_ASSESSMENT = `## Fitness Status Overview
An intermediate base — InBody score 79, 34.5 kg skeletal muscle mass, 18.2% body fat. Composition is healthy; priority is lean mass and sport-specific power.

## Key Red Flags & Concerns
No major red flags. Visceral fat (8) is healthy. Peanut allergy noted — nutrition avoids all peanut sources.

## Primary Focus Areas
Explosive lower-body power, posterior-chain strength, progressive hypertrophy across a 4–5 day split.

## Goal Feasibility
Target vertical-jump increase in 12 weeks is realistic with consistent plyometrics + strength and adequate protein.`

const DEMO_WORKOUT = JSON.stringify({
  plan_name: 'Power & Hypertrophy — 4 Day',
  overview: 'Blends explosive plyometrics with progressive strength to raise power and lean mass.',
  days: [
    { day: 'Monday', focus: 'Lower — Power', warmup: '5 min bike, hips + ankles',
      exercises: [
        { name: 'Trap-bar Deadlift', sets: 4, reps: '5', rest: '150s', cue: 'Drive floor away, flat back', muscle_group: 'Posterior chain' },
        { name: 'Box Jumps', sets: 5, reps: '3', rest: '90s', cue: 'Land soft, full hip extension', muscle_group: 'Power' },
        { name: 'Bulgarian Split Squat', sets: 3, reps: '8/leg', rest: '90s', cue: 'Vertical shin', muscle_group: 'Quads/Glutes' },
      ], cooldown: 'Hip flexor + calf stretch', notes: 'Jumps before fatigue.' },
    { day: 'Wednesday', focus: 'Upper — Strength', warmup: 'Band pull-aparts',
      exercises: [
        { name: 'Barbell Bench Press', sets: 4, reps: '6', rest: '150s', cue: 'Tuck elbows', muscle_group: 'Chest' },
        { name: 'Weighted Pull-ups', sets: 4, reps: '6', rest: '120s', cue: 'Full hang to chin over bar', muscle_group: 'Back' },
        { name: 'DB Shoulder Press', sets: 3, reps: '10', rest: '90s', cue: 'Ribs down', muscle_group: 'Shoulders' },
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
  const { data: prof } = await supabase.from('profiles').select('id').eq('user_id', created.user.id).single()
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
    await supabase.from('inbody_reports').insert({ member_id: profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+InBody', weight_kg: 78, smm_kg: 34.5, body_fat_percentage: 18.2, bmi: 24.1, bmr_kcal: 1720, visceral_fat: 8, inbody_score: 79 })
  }
  const { count: pl } = await supabase.from('plans').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
  if (!pl) {
    // is_current: true — required since supabase/phase5-events-state.sql added
    // a partial unique index on (member_id) where is_current, and every read
    // that shows "the member's plan" now filters on it.
    await supabase.from('plans').insert({ member_id: profileId, trainer_assessment: DEMO_ASSESSMENT, workout_plan: DEMO_WORKOUT, nutrition_plan: DEMO_NUTRITION, generated_at: new Date().toISOString(), is_current: true })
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

    return NextResponse.json({
      success: true,
      password: DEMO_PASSWORD,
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
