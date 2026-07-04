import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'

export const maxDuration = 60

// One-time demo seeder. Guarded by a secret key in the query string so it
// can run without a logged-in session. Safe to re-run (idempotent).
const SEED_KEY = 'vytal-seed-9f3a2b7c'
const DEMO_PASSWORD = 'VytalDemo!2026'

const DEMO_ASSESSMENT = `## Fitness Status Overview
Demo Member presents a solid intermediate base — an InBody score of 79, 34.5 kg skeletal muscle mass and 18.2% body fat. Composition is healthy; the priority is lean-mass gain and sport-specific power for basketball.

## Key Red Flags & Concerns
No major red flags. Visceral fat (8) is in a healthy range. Peanut allergy noted — nutrition avoids all peanut sources.

## Primary Focus Areas
Explosive lower-body power (vertical jump), posterior-chain strength, and progressive hypertrophy across a 4-day split.

## 3-Month Milestones
Add ~2 kg lean mass, improve counter-movement jump by 4–6 cm, and hit a 1.5× bodyweight trap-bar deadlift.

## Goal Feasibility
Target: increase vertical jump in 12 weeks — realistic. With 4 sessions/week of plyometrics + strength and adequate protein, a 4–6 cm gain is achievable and safe at this training age.`

const DEMO_WORKOUT = JSON.stringify({
  plan_name: 'Basketball Power & Hypertrophy — 4 Day',
  overview: 'A 4-day split blending explosive plyometrics with progressive strength to raise vertical jump and lean mass.',
  days: [
    {
      day: 'Monday', focus: 'Lower — Power', warmup: '5 min bike, hips + ankles mobility',
      exercises: [
        { name: 'Trap-bar Deadlift', sets: 4, reps: '5', rest: '150s', cue: 'Drive floor away, flat back', muscle_group: 'Posterior chain' },
        { name: 'Box Jumps', sets: 5, reps: '3', rest: '90s', cue: 'Land soft, full hip extension', muscle_group: 'Power' },
        { name: 'Bulgarian Split Squat', sets: 3, reps: '8/leg', rest: '90s', cue: 'Vertical shin, control down', muscle_group: 'Quads/Glutes' },
      ],
      cooldown: 'Hip flexor + calf stretch', notes: 'Jumps before fatigue — quality over quantity.',
    },
    {
      day: 'Wednesday', focus: 'Upper — Strength', warmup: 'Band pull-aparts, scap push-ups',
      exercises: [
        { name: 'Barbell Bench Press', sets: 4, reps: '6', rest: '150s', cue: 'Tuck elbows, drive through mid-foot', muscle_group: 'Chest' },
        { name: 'Weighted Pull-ups', sets: 4, reps: '6', rest: '120s', cue: 'Full hang to chin over bar', muscle_group: 'Back' },
        { name: 'DB Shoulder Press', sets: 3, reps: '10', rest: '90s', cue: 'Ribs down, press to lockout', muscle_group: 'Shoulders' },
      ],
      cooldown: 'Lat + pec stretch', notes: 'Add load when all sets hit top reps.',
    },
  ],
  weekly_notes: 'Two more sessions (Fri: Lower hypertrophy, Sat: Upper hypertrophy) follow the same structure.',
  progression: 'Progressive overload weekly; deload every 5th week.',
})

const DEMO_NUTRITION = JSON.stringify({
  daily_calories: 2650, protein_g: 165, carbs_g: 300, fats_g: 78,
  overview: 'A slight surplus to support lean-mass gain, high protein, peanut-free.',
  meal_plan: [
    { meal: 'Breakfast', time: '8:00 AM', calories: 620, protein_g: 40, carbs_g: 70, fats_g: 18, foods: ['Oats', 'Whey', 'Banana', 'Almond butter'], description: 'Oats with whey and fruit.' },
    { meal: 'Lunch', time: '1:00 PM', calories: 780, protein_g: 50, carbs_g: 85, fats_g: 22, foods: ['Chicken', 'Rice', 'Veg', 'Olive oil'], description: 'Chicken, rice and vegetables.' },
    { meal: 'Dinner', time: '8:00 PM', calories: 720, protein_g: 48, carbs_g: 75, fats_g: 20, foods: ['Salmon', 'Potato', 'Salad'], description: 'Salmon with potato and salad.' },
  ],
  foods_to_eat: ['Lean meats', 'Eggs', 'Rice', 'Oats', 'Leafy greens', 'Olive oil'],
  foods_to_avoid: ['Peanuts', 'Peanut oil', 'Anything with peanut traces'],
  hydration: 'Aim for 3 litres of water per day.',
  supplements: ['Whey protein', 'Creatine 5g/day'],
  notes: 'Peanut allergy — all peanut sources strictly excluded.',
})

async function ensureUser(
  supabase: ReturnType<typeof createServiceClient>,
  email: string, name: string, role: string,
): Promise<{ userId: string; profileId: string }> {
  const { data: existing } = await supabase.from('profiles').select('id, user_id').eq('email', email).maybeSingle()
  if (existing?.user_id) {
    await supabase.auth.admin.updateUserById(existing.user_id, { password: DEMO_PASSWORD, email_confirm: true })
    return { userId: existing.user_id, profileId: existing.id }
  }
  const { data: created, error } = await supabase.auth.admin.createUser({
    email, password: DEMO_PASSWORD, email_confirm: true, user_metadata: { name, role },
  })
  if (error || !created.user) throw new Error(`create ${email} failed: ${error?.message}`)
  const { data: prof } = await supabase.from('profiles').select('id').eq('user_id', created.user.id).single()
  if (!prof) throw new Error(`profile not created for ${email}`)
  return { userId: created.user.id, profileId: prof.id }
}

export async function GET(req: NextRequest) {
  try {
    if (new URL(req.url).searchParams.get('key') !== SEED_KEY) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const supabase = createServiceClient()

    // 1) Super admin
    const admin = await ensureUser(supabase, 'demo.admin@vytal.app', 'Demo Admin', 'super_admin')
    await supabase.from('profiles').update({ role: 'super_admin', name: 'Demo Admin', onboarding_complete: true }).eq('id', admin.profileId)

    // 2) Gym owner + gym
    const owner = await ensureUser(supabase, 'demo.owner@vytal.app', 'Demo Gym Owner', 'gym_owner')
    let gymId: string
    const { data: existingGym } = await supabase.from('gyms').select('id').eq('owner_id', owner.userId).maybeSingle()
    if (existingGym) {
      gymId = existingGym.id
    } else {
      const { data: g, error: gErr } = await supabase.from('gyms').insert({ name: 'Vytal Demo Gym', owner_id: owner.userId, owner_email: 'demo.owner@vytal.app', status: 'active' }).select('id').single()
      if (gErr || !g) throw new Error('create gym failed: ' + gErr?.message)
      gymId = g.id
    }
    await supabase.from('profiles').update({ role: 'gym_owner', name: 'Demo Gym Owner', gym_id: gymId, onboarding_complete: true }).eq('id', owner.profileId)

    // 3) Member (pre-populated)
    const member = await ensureUser(supabase, 'demo.member@vytal.app', 'Demo Member', 'member')
    await supabase.from('profiles').update({
      role: 'member', name: 'Demo Member', gym_id: gymId,
      age: 28, gender: 'male', primary_goal: 'muscle_gain', training_experience: 'intermediate',
      days_available: 4, dietary_preference: 'non_vegetarian', sport: 'Basketball',
      target_goal: 'Increase vertical jump', goal_timeframe: 'in 12 weeks',
      available_equipment: ['Dumbbells', 'Barbell & plates', 'Bench'], allergens: ['Peanuts'],
      onboarding_complete: true,
    }).eq('id', member.profileId)

    const { count: inbodyCount } = await supabase.from('inbody_reports').select('*', { count: 'exact', head: true }).eq('member_id', member.profileId)
    if (!inbodyCount) {
      await supabase.from('inbody_reports').insert({
        member_id: member.profileId, image_url: 'https://placehold.co/600x800/0b0b0b/3B82F6?text=Demo+InBody',
        weight_kg: 78, smm_kg: 34.5, body_fat_percentage: 18.2, bmi: 24.1, bmr_kcal: 1720, visceral_fat: 8, inbody_score: 79,
      })
    }
    const { count: planCount } = await supabase.from('plans').select('*', { count: 'exact', head: true }).eq('member_id', member.profileId)
    if (!planCount) {
      await supabase.from('plans').insert({
        member_id: member.profileId, trainer_assessment: DEMO_ASSESSMENT,
        workout_plan: DEMO_WORKOUT, nutrition_plan: DEMO_NUTRITION, generated_at: new Date().toISOString(),
      })
    }

    return NextResponse.json({
      success: true,
      password: DEMO_PASSWORD,
      accounts: [
        { role: 'super_admin', email: 'demo.admin@vytal.app', dashboard: '/admin' },
        { role: 'gym_owner', email: 'demo.owner@vytal.app', dashboard: '/gym-dashboard' },
        { role: 'member', email: 'demo.member@vytal.app', dashboard: '/member-dashboard' },
      ],
    })
  } catch (err) {
    await logError('seed-demo', err, { severity: 'warning' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Seed failed' }, { status: 500 })
  }
}
