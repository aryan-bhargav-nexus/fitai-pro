import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { generateTrainerAssessment, generateWorkoutPlan, generateNutritionPlan } from '@/lib/gemini'
import {
  generateIndividualWorkoutPlan, generateIndividualNutritionPlan, generateIndividualPlanRationale,
  type IndividualProfileForAI,
} from '@/lib/individual/generation'
import { generateGymWorkoutPlan, type GymProfileForAI } from '@/lib/gym/generation'
import { safeParseGymNutritionPlan, gymNutritionFoodTexts } from '@/lib/gym/planSchema'
import { findAllergenViolations, findAllergenViolationsInFoodTexts } from '@/lib/individual/safetyCheck'
import { getExcludedEquipmentTags, getRecurringDietaryConstraints } from '@/lib/individual/vyraMemory'
import { sendPlanReadyEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'
import { safeErrorResponse } from '@/lib/api/safeError'
import { getPlan } from '@/lib/billing/plans'
import { checkRateLimit } from '@/lib/rate-limit'
import { createPlanVersion } from '@/lib/services/plans'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'
import { evaluateMemberSignals } from '@/lib/services/signals'
import { firstNameOnly } from '@/lib/privacy/minimize'
import { getBcaEntitlement, getRegenerationEntitlement, recordBcaAnalysis, recordPlanRegeneration } from '@/lib/individual/entitlements'
import { validateRegenerationRequest, regenerationTargets, type RegenerationType } from '@/lib/individual/regeneration'
import { captureServerEvent, captureErrorEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

// Free preview: a 3-day workout taster; nutrition + assessment stay locked.
const FREE_ASSESSMENT = `## Your free preview
This is a 3-day taster of your personalised workout. Subscribe to unlock your full weekly programme, your personalised nutrition plan, and your complete fitness assessment.`
const FREE_NUTRITION_LOCKED = JSON.stringify({ locked: true })

// Allow up to 5 minutes on Vercel (3 sequential AI calls). Needs Fluid Compute enabled.
export const maxDuration = 300

const FALLBACK_ASSESSMENT = `## Fitness Status Overview
Your personalised assessment is being prepared by your trainer. Please check back shortly.

## Primary Focus Areas
Based on your goals, your trainer will tailor a programme specifically for you.

## Next Steps
Your workout and nutrition plans are ready below. Your trainer will review your body composition data and update this assessment soon.`

const FALLBACK_WORKOUT = JSON.stringify({
  plan_name: 'Your Personalised Plan',
  overview: 'Your full workout plan is being generated. Please refresh your dashboard in a few minutes.',
  days: [],
  weekly_notes: 'Your trainer will review and personalise this plan based on your BCA results.',
  progression: 'Progressive overload will be applied week by week.',
})

const FALLBACK_NUTRITION = JSON.stringify({
  daily_calories: null,
  protein_g: null,
  carbs_g: null,
  fats_g: null,
  overview: 'Your personalised nutrition plan is being prepared. Please refresh your dashboard shortly.',
  meal_plan: [],
  foods_to_eat: [],
  foods_to_avoid: [],
  hydration: 'Aim for 2–3 litres of water per day.',
  supplements: [],
  notes: 'Your trainer will review your body composition data and finalise your nutrition targets.',
})

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Backstop throttle on top of the per-plan scan caps: 10/user/hour.
    if (!(await checkRateLimit(`generate-plans:${requestingUser.id}`, 10, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many plan generations. Please try again later.' }, { status: 429 })
    }

    const { memberId, source, audience: requestedAudience, regenerationType: rawRegenerationType, changeRequest: rawChangeRequest } = await req.json()
    if (!memberId) {
      return NextResponse.json({ error: 'memberId is required' }, { status: 400 })
    }
    // A profile-driven refresh reuses the existing scan data, so it must NOT consume
    // a scan credit or be blocked by scan caps. The 10/hour backstop still applies.
    const isProfileUpdate = source === 'profile_update'
    // Phase 2 — manual regeneration (training/nutrition/both + optional
    // change request). `source: 'regeneration'` already existed and is
    // already metered (NextBlockButton's "next block" flow); this just adds
    // the partial-regeneration and change-request contract to it.
    const isRegeneration = source === 'regeneration'

    if (requestingUser.id !== memberId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Validated before any DB/AI work. regenerationType omitted defaults to
    // 'both' — required so the existing NextBlockButton call (which has
    // never sent this field) keeps regenerating both halves exactly as
    // before (backward compatibility, Part 13).
    let regenerationType: RegenerationType = 'both'
    let changeRequest: string | null = null
    if (isRegeneration) {
      const validated = validateRegenerationRequest({ regenerationType: rawRegenerationType, changeRequest: rawChangeRequest })
      if (!validated.ok) {
        return NextResponse.json({ error: validated.error }, { status: 400 })
      }
      regenerationType = validated.regenerationType
      changeRequest = validated.changeRequest
    }

    const supabase = createServiceClient()

    // Resolve the member's profile first — DB foreign keys reference profiles.id.
    // Phase 6.6: this route is shared across every product (Gym/Academy/
    // Trainer/Individual), and one auth identity may now own more than one
    // profiles row. Every EXISTING caller omits `audience`, which resolves
    // to the primary row exactly as this query always has (zero behavior
    // change for 100% of current traffic); the Individual-context call
    // sites (onboarding, BCA upload, next-block) now explicitly pass
    // `audience: 'individual'` so a dual-context person's Individual
    // generation always targets their real Individual profile row, never
    // whichever row happens to be primary for them.
    const profileQuery = supabase.from('profiles').select('*').eq('user_id', memberId)
    const profileRes = requestedAudience
      ? await profileQuery.eq('audience', requestedAudience).single()
      : await profileQuery.eq('is_primary', true).single()

    if (profileRes.error || !profileRes.data) {
      return NextResponse.json({ error: 'Member profile not found' }, { status: 404 })
    }

    const profile = profileRes.data
    const profileId = profile.id

    // Age gate (DPDP: no processing of under-18s' data). Server-side backstop so
    // the client age check can't be bypassed by calling the API directly.
    const ageVal = typeof profile.age === 'number' ? profile.age : parseInt(profile.age)
    if (Number.isNaN(ageVal) || ageVal < 18) {
      return NextResponse.json(
        { error: 'Vytal is only available to users aged 18 and over. Please add a valid age to your profile.', underage: true },
        { status: 403 },
      )
    }

    // Rate guard: block rapid repeat generations so the AI cost can't be spammed.
    // Filters on is_current (not ordering) so this is unambiguous even if a
    // member somehow has multiple plans rows (see supabase/phase5-events-state.sql).
    // Select list extended (Phase 2) to also serve as the single source-plan
    // read manual regeneration needs — the current plan's raw content, not
    // history — so this stays the only round trip to `plans` before generation.
    const { data: lastPlan } = await supabase
      .from('plans')
      .select('id, generated_at, workout_plan, nutrition_plan, trainer_assessment')
      .eq('member_id', profileId)
      .eq('is_current', true)
      .maybeSingle()
    if (lastPlan?.generated_at && Date.now() - new Date(lastPlan.generated_at).getTime() < 60_000) {
      return NextResponse.json({ error: 'Please wait a minute before regenerating your plans.' }, { status: 429 })
    }

    // A profile update can only adapt an EXISTING plan — it can't create the first one
    // (that path runs through onboarding + a real scan, which enforces the caps).
    if (isProfileUpdate && !lastPlan) {
      return NextResponse.json({ error: 'Generate your plan first — then profile changes will adapt it.' }, { status: 400 })
    }
    // A manual regeneration always needs a source plan to preserve the
    // untouched half from (Part 3/4) — never generate a partial replacement
    // with nothing to preserve against.
    if (isRegeneration && !lastPlan) {
      return NextResponse.json({ error: 'You don\'t have a current plan to regenerate yet.' }, { status: 400 })
    }

    // Super admins (the founder's own account) get full, uncapped plans.
    const isAdmin = profile.role === 'super_admin'
    // Phase 3: paid Individual accounts get the richer Split A/B Training
    // Intelligence pipeline (lib/individual/generation.ts). Free-tier
    // Individual and every Gym-audience profile are untouched below — see
    // the isFree branch, which still serves the original 3-day taster this
    // product already promises free-tier users.
    const isIndividual = profile.audience === 'individual'

    // Scan caps by tier. Free = 1 lifetime scan; paid individuals = N per calendar month.
    const memberTier: string | null = profile.plan_tier || null
    const isFree = !isAdmin && memberTier === 'free'
    const paidPlan = getPlan(memberTier)

    // Phase 6 Part 3 — a paid Individual subscriber's non-first generation
    // is metered as one of two SEPARATE entitlements (BCA analysis vs
    // user-triggered regeneration), never a shared/combined cap. The very
    // first plan (lastPlan is null — onboarding, or a BCA taken before any
    // plan exists) is never metered by either: `source` is only trusted
    // once lastPlan already exists, so a client cannot bypass metering by
    // simply claiming `source: 'onboarding'` on a later call.
    let entitlementSource: 'bca' | 'regeneration' | null = null
    if (!isAdmin && !isFree && isIndividual && !isProfileUpdate && lastPlan) {
      if (source === 'bca') {
        const entitlement = await getBcaEntitlement(supabase, profile)
        if ((entitlement.remaining ?? 0) <= 0) {
          return NextResponse.json({
            error: `You've used all ${entitlement.cap} BCA analyses on your ${paidPlan?.label ?? 'current'} plan this month. They refresh next billing cycle, or upgrade for more.`,
            needsUpgrade: true,
          }, { status: 403 })
        }
        entitlementSource = 'bca'
      } else if (source === 'regeneration') {
        const entitlement = await getRegenerationEntitlement(supabase, profile)
        if ((entitlement.remaining ?? 0) <= 0) {
          return NextResponse.json({
            error: `You've used all ${entitlement.cap} plan regenerations on your ${paidPlan?.label ?? 'current'} plan this month. They refresh next billing cycle, or upgrade for more.`,
            needsUpgrade: true,
          }, { status: 403 })
        }
        entitlementSource = 'regeneration'
      } else {
        return NextResponse.json({ error: 'Unrecognized generation request.' }, { status: 400 })
      }
    } else if (!isProfileUpdate) {
      // Unchanged: free-tier (any audience) 1-lifetime-scan cap, and any
      // non-Individual paid audience (Gym/Academy/Trainer-staff), which has
      // never used scansPerMonth and remains uncapped here exactly as before.
      const scanCap: number | null = isAdmin ? null : (isFree ? 1 : (paidPlan as { scansPerMonth?: number } | undefined)?.scansPerMonth ?? null)
      if (scanCap != null) {
        const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0)
        const q = supabase.from('scan_events').select('*', { count: 'exact', head: true }).eq('member_id', profileId)
        const { count: usedScans } = isFree ? await q : await q.gte('created_at', monthStart.toISOString())
        if ((usedScans || 0) >= scanCap) {
          const msg = isFree
            ? 'Your free preview has been used. Subscribe to unlock your full plan and monthly scans.'
            : `You've used all ${scanCap} plan scans on your ${paidPlan?.label} plan this month. They refresh next month, or upgrade for more.`
          return NextResponse.json({ error: msg, needsUpgrade: true }, { status: 403 })
        }
      }
    }

    // Phase 2, Part 8 — a short in-flight lock closes the double-click / two-
    // tab / rapid-retry window before any Gemini call, tighter than the
    // general 10/hour backstop above. Reuses the same rate_limits-table
    // primitive as every other limiter in this codebase (lib/rate-limit.ts)
    // rather than new locking infrastructure. This narrows but does not
    // perfectly eliminate the race — checkRateLimit's own check-then-insert
    // is not atomic, so two truly simultaneous requests could theoretically
    // both pass (see Phase 2 report). The DB's plans_one_current_per_member
    // unique index is what actually guarantees only one plan ever ends up
    // current, regardless of this lock's outcome.
    if (isRegeneration && !(await checkRateLimit(`regen-lock:${profileId}`, 1, 30_000))) {
      return NextResponse.json({ error: 'A regeneration is already underway or was requested recently. Please wait a moment and try again.' }, { status: 429 })
    }

    const [inbodyRes, promptsRes, gymRes] = await Promise.all([
      supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).single(),
      supabase.from('ai_prompts').select('*'),
      // Phase 6.6: scoped by profiles.id (the exact row already resolved
      // above), not user_id — avoids re-introducing the same
      // multi-row-per-user_id ambiguity a second time in this same request.
      // gyms.owner_id references auth.users(id), not profiles — there's no
      // direct FK `profiles!gyms_owner_id_fkey` could ever embed through, so
      // this only requests owner_id here; the owner's email is looked up
      // separately below once we have it.
      supabase.from('profiles').select('*, gyms(name, owner_id)').eq('id', profileId).single(),
    ])
    // inbody may be null if extraction failed — that's fine
    const inbody = inbodyRes.data || {}
    const prompts = promptsRes.data || []

    const getPrompt = (name: string) => prompts.find((p: any) => p.name === name)?.system_prompt

    const allergensCombined = [
      ...(Array.isArray(profile.allergens) ? profile.allergens : []),
      ...(profile.other_allergens ? [profile.other_allergens] : []),
    ]
    // Map the paid tier to a plan-depth level the AI can act on.
    // Super admins get the deepest ('elite') plans.
    const tierLevel =
      isAdmin ? 'elite'
      : profile.plan_tier === 'individual_elite' ? 'elite'
      : profile.plan_tier === 'individual_pro' ? 'pro'
      : profile.plan_tier === 'individual_solo' ? 'starter'
      : 'standard'
    const profileForAI = {
      // First name only, not the full legal name — Gemini doesn't need the
      // member's complete identity to personalise a plan, and this reduces
      // what's sent to a third-party AI processor without losing tone.
      name: firstNameOnly(profile.name),
      age: profile.age,
      gender: profile.gender,
      primary_goal: profile.primary_goal,
      training_experience: profile.training_experience,
      days_available: profile.days_available,
      dietary_preference: profile.dietary_preference || 'not specified',
      sport: profile.sport || 'none specified',
      target_goal: profile.target_goal || 'none specified',
      goal_timeframe: profile.goal_timeframe || 'none specified',
      available_equipment:
        Array.isArray(profile.available_equipment) && profile.available_equipment.length
          ? profile.available_equipment
          : 'standard gym assumed',
      allergens: allergensCombined.length ? allergensCombined : 'none reported',
      audience: profile.audience || 'gym',
      plan_tier: tierLevel,
      position: profile.position || 'not specified',
      team: profile.team_name || 'not specified',
      competition_date: profile.competition_date || 'not specified',
      injury_history: profile.injury_history || 'None reported',
      medical_considerations: profile.medical_considerations || 'None reported',
      diet_budget: typeof profile.diet_budget === 'number' ? profile.diet_budget : 3000,
      supplements_ok: profile.supplements_ok === true,
    }

    // Phase 2E.1 — the canonical-catalog subset of profileForAI needed for
    // Gym workout generation. Built unconditionally (cheap object literal);
    // consumed by both the free-tier taster and the full paid/onboarding/
    // regeneration path below (Phase 2E.1.1 Part 1 — every new Gym workout
    // plan uses this, no free/preview exception). Nutrition/assessment
    // generation for Gym remains untouched (Part 12).
    const gymProfileForAI: GymProfileForAI = {
      name: profileForAI.name,
      age: profileForAI.age,
      gender: profileForAI.gender,
      primary_goal: profileForAI.primary_goal,
      training_experience: profileForAI.training_experience,
      days_available: profileForAI.days_available,
      available_equipment: profileForAI.available_equipment,
      sport: profileForAI.sport,
      position: profileForAI.position,
      team: profileForAI.team,
      competition_date: profileForAI.competition_date,
      injury_history: profileForAI.injury_history,
      medical_considerations: profileForAI.medical_considerations,
      plan_tier: tierLevel,
    }

    const inbodyForAI = {
      weight_kg: inbody.weight_kg,
      skeletal_muscle_mass_kg: inbody.smm_kg,
      body_fat_percentage: inbody.body_fat_percentage,
      bmi: inbody.bmi,
      basal_metabolic_rate_kcal: inbody.bmr_kcal,
      visceral_fat_level: inbody.visceral_fat,
      inbody_score: inbody.inbody_score,
    }

    // Each AI call has its own fallback — one failure never blocks the others
    let assessment = FALLBACK_ASSESSMENT
    let workout = FALLBACK_WORKOUT
    let nutrition = FALLBACK_NUTRITION

    if (isFree) {
      // Free preview: generate ONLY a 3-day workout taster. The rest is
      // locked. Individual free tier is unchanged — still the pre-Phase-3
      // free-text taster (out of scope per Phase 2E.1.1 Part 1; the new
      // Split A/B Training Intelligence pipeline below remains paid-tier
      // only). Gym (and Academy/Trainer) free tier, however, now goes
      // through the SAME canonical gym_v1 generator as paid Gym plans
      // (Phase 2E.1.1 Part 1) — the "it's just a preview" exception that
      // used to let a free-tier Gym plan through the old free-text
      // generateWorkoutPlan no longer exists. Every new Gym workout plan,
      // free or paid, now carries gym_v1 + real exercise_id values, with no
      // remaining path around that.
      if (isIndividual) {
        try {
          workout = await generateWorkoutPlan({ ...profileForAI, preview: true }, inbodyForAI, 'Free 3-day workout preview.', getPrompt('workout_plan'))
        } catch (e) { await logError('generate-plans:workout', e, { severity: 'warning', memberId: profileId }) }
      } else {
        try {
          const plan = await generateGymWorkoutPlan({ ...gymProfileForAI, preview: true })
          workout = JSON.stringify(plan)
        } catch (e) { await logError('generate-plans:gym-workout-preview', e, { severity: 'warning', memberId: profileId }) }
      }
      assessment = FREE_ASSESSMENT
      nutrition = FREE_NUTRITION_LOCKED
    } else if (isIndividual) {
      // Phase 3 — Vytal Individual Training & Nutrition Intelligence:
      // equipment-constrained exercise selection, Split A/B 4-week block,
      // schema-validated output. See lib/individual/generation.ts and
      // lib/individual/planSchema.ts. Falls back to the same
      // FALLBACK_WORKOUT/FALLBACK_NUTRITION shape as every other path on
      // failure — never silently stores malformed AI output as the active
      // plan (Phase 3 Part 6).
      // Phase 4 Part 9/10: durable VYRA-confirmed equipment and dietary
      // constraints must be consumed by generation, not just the one-time
      // mutation that created them. Non-fatal — a lookup failure just means
      // this generation runs without the extra constraint, same as before
      // Phase 4 existed, never a hard failure of plan generation itself.
      const [excludedEquipmentTags, recurringDietaryConstraints] = await Promise.all([
        getExcludedEquipmentTags(supabase, profileId).catch(() => []),
        getRecurringDietaryConstraints(supabase, profileId).catch(() => []),
      ])

      const individualProfileForAI: IndividualProfileForAI = {
        name: profileForAI.name,
        age: profile.age,
        gender: profile.gender,
        primary_goal: profile.primary_goal,
        target_goal: profile.target_goal || 'none specified',
        goal_timeframe: profile.goal_timeframe || 'none specified',
        training_experience: profile.training_experience,
        days_available: profile.days_available,
        session_duration_minutes: typeof profile.session_duration_minutes === 'number' ? profile.session_duration_minutes : 45,
        available_equipment: Array.isArray(profile.available_equipment) && profile.available_equipment.length ? profile.available_equipment : 'standard gym assumed',
        injury_history: profile.injury_history || 'None reported',
        medical_considerations: profile.medical_considerations || 'None reported',
        dietary_preference: profile.dietary_preference || 'not specified',
        allergens: allergensCombined.length ? allergensCombined : 'none reported',
        diet_budget: typeof profile.diet_budget === 'number' ? profile.diet_budget : 3000,
        supplements_ok: profile.supplements_ok === true,
        height_cm: typeof profile.height_cm === 'number' ? profile.height_cm : null,
        weight_kg: typeof profile.weight_kg === 'number' ? profile.weight_kg : null,
        body_type: profile.body_type || null,
        plan_tier: tierLevel,
        excluded_equipment_tags: excludedEquipmentTags,
        recurring_dietary_constraints: recurringDietaryConstraints,
        user_requested_change: changeRequest ?? undefined,
      }

      if (isRegeneration) {
        // Phase 2 — partial regeneration. Unlike onboarding/BCA/profile-update
        // below, a manual regeneration must NEVER proceed to create_current_plan
        // with fallback placeholder text standing in for a failed AI call — that
        // would silently replace a person's real, working plan with "being
        // prepared" copy and mark it current (Part 7's "if generation fails,
        // old plan remains current"). So this branch aborts before persistence
        // on any failure, rather than degrading gracefully per field.
        const targets = regenerationTargets(regenerationType)
        let generationFailed = false

        if (targets.wantsAssessment) {
          try {
            assessment = await generateIndividualPlanRationale(individualProfileForAI)
          } catch (e) {
            await logError('generate-plans:individual-rationale', e, { severity: 'warning', memberId: profileId })
            generationFailed = true
          }
        } else {
          // Not regenerated this round — rationale describes the combined
          // plan but is never displayed in the Individual UI or read by VYRA
          // (audited directly), so it's preserved exactly rather than
          // re-generated for a partial change. lastPlan is guaranteed
          // non-null here (checked above).
          assessment = lastPlan!.trainer_assessment
        }

        if (!generationFailed && targets.wantsTraining) {
          try {
            const plan = await generateIndividualWorkoutPlan(individualProfileForAI)
            workout = JSON.stringify(plan)
          } catch (e) {
            await logError('generate-plans:individual-workout', e, { severity: 'warning', memberId: profileId })
            generationFailed = true
          }
        } else if (!targets.wantsTraining) {
          // Preserve the untouched half EXACTLY — the existing raw persisted
          // text, passed straight through with no parse/reserialize (Part 4).
          workout = lastPlan!.workout_plan
        }

        if (!generationFailed && targets.wantsNutrition) {
          try {
            const plan = await generateIndividualNutritionPlan(individualProfileForAI)
            nutrition = JSON.stringify(plan)
            if (allergensCombined.length) {
              const violations = findAllergenViolations(plan, allergensCombined)
              if (violations.length) {
                await logError('generate-plans:individual-allergen-check', `Possible allergen violation(s): ${JSON.stringify(violations)}`, { severity: 'error', memberId: profileId })
              }
            }
          } catch (e) {
            await logError('generate-plans:individual-nutrition', e, { severity: 'warning', memberId: profileId })
            generationFailed = true
          }
        } else if (!targets.wantsNutrition) {
          nutrition = lastPlan!.nutrition_plan
        }

        if (generationFailed) {
          return NextResponse.json({ error: "Couldn't regenerate your plan. Your existing plan is unchanged." }, { status: 502 })
        }
      } else {
        // Onboarding / BCA / profile-update: same per-field graceful-
        // degradation behavior as before (each call independently falls back
        // to its own FALLBACK_* constant and logs a warning on failure —
        // none of the three depends on either of the others' output or
        // outcome), now run concurrently instead of one after another. This
        // is the single biggest generation-latency win available (3
        // sequential large-prompt Gemini calls -> the slowest of the 3, not
        // the sum) with zero change to validation, fallback content, or
        // error handling for any individual field.
        await Promise.all([
          (async () => {
            try {
              assessment = await generateIndividualPlanRationale(individualProfileForAI)
            } catch (e) { await logError('generate-plans:individual-rationale', e, { severity: 'warning', memberId: profileId }) }
          })(),
          (async () => {
            try {
              const plan = await generateIndividualWorkoutPlan(individualProfileForAI)
              workout = JSON.stringify(plan)
            } catch (e) { await logError('generate-plans:individual-workout', e, { severity: 'warning', memberId: profileId }) }
          })(),
          (async () => {
            try {
              const plan = await generateIndividualNutritionPlan(individualProfileForAI)
              nutrition = JSON.stringify(plan)
              // Deterministic allergen backstop (Phase 3 Part 9/15) — logged,
              // never blocking: the plan the person is waiting on still
              // ships, but a detected violation is a real, actionable signal
              // worth recording.
              if (allergensCombined.length) {
                const violations = findAllergenViolations(plan, allergensCombined)
                if (violations.length) {
                  await logError('generate-plans:individual-allergen-check', `Possible allergen violation(s): ${JSON.stringify(violations)}`, { severity: 'error', memberId: profileId })
                }
              }
            } catch (e) { await logError('generate-plans:individual-nutrition', e, { severity: 'warning', memberId: profileId }) }
          })(),
        ])
      }
    } else {
      // Session 2 (performance pass) — these three calls have no data
      // dependency on each other, same as the Individual branch above,
      // which already got this exact fix. Previously sequential in the Gym
      // branch despite being the primary onboarding/regeneration path for
      // the Gym-first product; now concurrent (latency = the slowest call,
      // not the sum of all three). Fallback/error handling per field is
      // unchanged — only the ordering changed.
      let gymWorkoutGenerationFailed = false
      let gymNutritionGenerationFailed = false
      await Promise.all([
        (async () => {
          try {
            assessment = await generateTrainerAssessment(profileForAI, inbodyForAI, getPrompt('trainer_assessment'))
          } catch (e) { await logError('generate-plans:assessment', e, { severity: 'warning', memberId: profileId }) }
        })(),
        (async () => {
          // Phase 2E.1 — the ONE producer of a full (non-free-preview) Gym
          // workout plan, covering onboarding, profile-triggered generation,
          // AND manual regeneration alike (all three reach this same
          // branch). Now canonical-catalog-constrained (lib/gym/generation.ts)
          // instead of the old free-text generateWorkoutPlan. On failure,
          // `workout` simply stays FALLBACK_WORKOUT (an empty-days shell —
          // never a fabricated free-text exercise, so it satisfies "no new
          // legacy plan" trivially) — deliberately NOT a fallback to the old
          // free-text generator, which would recreate the exact problem
          // this phase eliminates (Part 15).
          try {
            const plan = await generateGymWorkoutPlan(gymProfileForAI)
            workout = JSON.stringify(plan)
          } catch (e) {
            gymWorkoutGenerationFailed = true
            await logError('generate-plans:gym-workout', e, { severity: 'warning', memberId: profileId })
          }
        })(),
        (async () => {
          // Session 3 — Gym nutrition now gets the same "trust but verify"
          // treatment Individual's nutrition already has (Part 12 previously
          // left this untouched on purpose, scoped to workout identity only;
          // this closes that gap). Validated against the existing lenient
          // GYM_NUTRITION_PLAN_SCHEMA (lib/gym/planSchema.ts, already used by
          // VYRA's context builder) before being trusted, then scanned with
          // the SAME deterministic allergen backstop Individual uses
          // (lib/individual/safetyCheck.ts) — one engine, not two. Either
          // failure is treated exactly like any other generation failure
          // below: `nutrition` stays FALLBACK_NUTRITION, never the unsafe
          // or unparseable text.
          try {
            const rawNutrition = await generateNutritionPlan(profileForAI, inbodyForAI, getPrompt('nutrition_plan'))
            const parsedNutrition = safeParseGymNutritionPlan(rawNutrition)
            if (!parsedNutrition) {
              gymNutritionGenerationFailed = true
              await logError('generate-plans:gym-nutrition-parse', 'Nutrition plan failed schema validation (malformed AI output)', { severity: 'error', memberId: profileId })
              return
            }
            if (allergensCombined.length) {
              const violations = findAllergenViolationsInFoodTexts(gymNutritionFoodTexts(parsedNutrition), allergensCombined)
              if (violations.length) {
                gymNutritionGenerationFailed = true
                await logError('generate-plans:gym-nutrition-allergen-check', `Possible allergen violation(s): ${JSON.stringify(violations)}`, { severity: 'error', memberId: profileId })
                return
              }
            }
            nutrition = rawNutrition
          } catch (e) {
            gymNutritionGenerationFailed = true
            await logError('generate-plans:gym-nutrition', e, { severity: 'warning', memberId: profileId })
          }
        })(),
      ])

      // Phase 2E.1.1 Part 2 — a REGENERATION failure must never destroy the
      // member's existing usable workout by persisting the empty
      // FALLBACK_WORKOUT shell over it (create_current_plan below would
      // otherwise happily do exactly that). Mirrors the same
      // abort-before-persistence principle Individual's isRegeneration
      // branch already uses (see its `generationFailed` short-circuit
      // above). Session 3 extends this to nutrition too (schema/allergen
      // failure, not just a thrown exception) — a regeneration that comes
      // back malformed or unsafe must never replace a member's real, working
      // plan either. `lastPlan` is guaranteed non-null here: isRegeneration
      // was already rejected earlier in this route if no current plan
      // existed. An INITIAL generation failure (onboarding/profile-update,
      // no prior plan to protect) is unaffected — FALLBACK_WORKOUT/
      // FALLBACK_NUTRITION remain an acceptable, empty-but-safe first plan
      // for that case. Checked AFTER the Promise.all above (not inside
      // either IIFE) so a slow assessment call is never on the critical path
      // for this abort decision — both flags are already settled by the
      // time we get here.
      if (isRegeneration && (gymWorkoutGenerationFailed || gymNutritionGenerationFailed)) {
        await captureErrorEvent({ category: 'generation_failure', distinctId: requestingUser.id, source: 'generate-plans' })
        const failedPart = gymWorkoutGenerationFailed && gymNutritionGenerationFailed
          ? 'plan'
          : gymWorkoutGenerationFailed ? 'workout plan' : 'nutrition plan'
        return NextResponse.json({ error: `Couldn't regenerate your ${failedPart}. Your existing plan is unchanged.` }, { status: 502 })
      }
    }

    // Atomically flips the previous current plan off and inserts the new one
    // as a single Postgres function call — see create_current_plan() in
    // supabase/phase5-events-state.sql. Replaces the old .upsert({member_id})
    // call, which had no unique constraint to resolve against and was
    // silently INSERTing a new row on every single generation.
    const { data: savedPlan, error: saveError } = await supabase.rpc('create_current_plan', {
      p_member_id: profileId,
      p_trainer_assessment: assessment,
      p_workout_plan: workout,
      p_nutrition_plan: nutrition,
    })

    if (saveError || !savedPlan) {
      return safeErrorResponse(
        'generate-plans:save',
        saveError || new Error('create_current_plan returned no row'),
        "Couldn't save your plan. Please try again in a moment.",
        { severity: 'critical', memberId: profileId },
      )
    }

    // Snapshot this generation as a new plan version (non-blocking).
    const versionRef = await createPlanVersion(
      supabase,
      savedPlan.id,
      profileId,
      { trainer_assessment: assessment, workout_plan: workout, nutrition_plan: nutrition },
      isProfileUpdate ? 'ai_recommendation' : 'ai_generation',
      null,
      isProfileUpdate
        ? 'Adapted to updated profile preferences'
        : isRegeneration
          ? `Manual regeneration (${regenerationType})${changeRequest ? `: ${changeRequest}` : ''}`
          : null,
    )

    // Phase 6.6: scoped to THIS specific profile row (profileId), never a
    // bare user_id match — a dual-context person completing onboarding in
    // ONE product must never mark the OTHER product's context as onboarded
    // too (an unmodified `.eq('user_id', memberId)` here would update every
    // row this identity owns).
    await supabase.from('profiles').update({ onboarding_complete: true }).eq('id', profileId)

    // Non-fatal: event/state bookkeeping must never block the plan response
    // the member is waiting on.
    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'plan.generated',
      memberId: profileId,
      gymId: profile.gym_id,
      payload: {
        plan_id: savedPlan.id,
        plan_version_id: versionRef?.id ?? null,
        generation_source: isProfileUpdate ? 'profile_update' : 'onboarding',
      },
      actorType: 'ai',
      actorId: null,
      source: 'plan-generation',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(supabase, {
        id: emitResult.event.id,
        member_id: profileId,
        gym_id: profile.gym_id,
        event_type: 'plan.generated',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
    }

    const generationSource = isProfileUpdate ? 'profile_update' : isRegeneration ? 'regeneration' : 'onboarding'
    for (const event of [POSTHOG_EVENTS.WorkoutGenerated, POSTHOG_EVENTS.NutritionGenerated, POSTHOG_EVENTS.AssessmentGenerated]) {
      await captureServerEvent({
        event,
        distinctId: requestingUser.id,
        properties: { gym_id: profile.gym_id, plan_id: savedPlan.id, generation_source: generationSource },
      })
    }

    // Session 3, Part 4 — re-evaluate the "no usable plan" signal right after
    // every generation attempt, success or fallback: reuses the existing
    // signals/Action Centre architecture (member_signals + attention feed)
    // instead of new notification infrastructure. Idempotent and cheap
    // (reads the plan row just written); resolves itself the moment a real
    // plan replaces a fallback one, and never blocks the response.
    await evaluateMemberSignals(supabase, profileId, ['plan.generation_failed'])
      .catch(err => logError('signals:plan-generation-trigger', err, { severity: 'warning', memberId: profileId }))

    // Log consumption against the member's monthly / free allowance — but NOT
    // for a profile-driven refresh, which reuses existing data and costs no
    // credit. Recorded only AFTER the plan has actually been saved above, so
    // a failed generation never consumes anything (Phase 6 Part 3).
    if (!isProfileUpdate) {
      if (entitlementSource === 'bca') {
        await recordBcaAnalysis(supabase, profileId)
      } else if (entitlementSource === 'regeneration') {
        await recordPlanRegeneration(supabase, profileId)
      } else {
        // The very first plan (any audience) or any non-Individual/free-tier
        // generation — unchanged, existing combined scan_events ledger.
        await supabase.from('scan_events').insert({ member_id: profileId })
      }
    }

    const gymData = gymRes.data as any
    const gymName = gymData?.gyms?.name || 'Your Gym'
    const gymOwnerId = gymData?.gyms?.owner_id
    let trainerEmail: string | undefined
    if (gymOwnerId) {
      const { data: ownerProfile } = await supabase.from('profiles').select('email').eq('user_id', gymOwnerId).eq('is_primary', true).maybeSingle()
      trainerEmail = ownerProfile?.email
    }

    if (trainerEmail) {
      try {
        await sendPlanReadyEmail(profile.email, trainerEmail, profile.name, gymName, assessment, workout, nutrition)
      } catch (emailErr) {
        console.error('Email send failed (non-fatal):', emailErr)
      }
    }

    return NextResponse.json({ success: true, plans: savedPlan })
  } catch (err) {
    return safeErrorResponse('generate-plans', err, "Couldn't generate your plan right now. Please try again shortly.", { severity: 'critical' })
  }
}
