import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import EmptyState from '@/components/individual-app/EmptyState'
import BcaReminderBanner, { type BcaReminderKind } from '@/components/individual-app/BcaReminderBanner'
import { getScanEntitlement } from '@/lib/services/scanEntitlement'
import { getRegenerationEntitlement } from '@/lib/individual/entitlements'
import { detectRecoveryAdaptationTrigger } from '@/lib/individual/checkinPatterns'
import { VYRA_NAME } from '@/lib/individual/vyra'
import VyraTrigger from '@/components/individual-app/VyraTrigger'
import CheckinPrompt from '@/components/individual-app/CheckinPrompt'
import AdaptationProposalBanner from '@/components/individual-app/AdaptationProposalBanner'
import RegeneratePlanSheet from '@/components/individual-app/RegeneratePlanSheet'
import ResumeWorkoutBanner from '@/components/workout/ResumeWorkoutBanner'
import SectionHeader from '@/components/ui/SectionHeader'
import { getActiveWorkout } from '@/lib/services/workout'

interface WorkoutPlanShape { plan_name?: string; overview?: string; days?: unknown[] }
// Accepts either the legacy Gym-shared shape (`daily_calories`) or Phase 3's
// Individual schema (`daily_calories_target`) — Home just wants a number to
// show, and doesn't need to know which format produced it.
interface NutritionPlanShape { overview?: string; daily_calories?: number; daily_calories_target?: number }

function safeParse<T>(raw: string | null | undefined): T | null {
  if (!raw) return null
  try { return JSON.parse(raw) as T } catch { return null }
}

const BCA_REMINDER_THRESHOLD_DAYS = 30

// Home — "What matters today?" (Phase 0.3, Section 4). Phase 2 keeps this
// honest rather than exhaustive: real Profile/plan/BCA data that already
// exists, a session-scoped BCA reminder (Part 7/8), and links onward — no
// fabricated Home Intelligence prioritization, which is Phase 3/4 work.
export default async function IndividualHomePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Phase 1B: profile + current plan + latest BCA in ONE PostgREST round
  // trip instead of profile, then a separate Promise.all(plan, BCA) — same
  // data, same shape, fewer round trips. Semantics proven empirically
  // against the real backend before this change (not assumed):
  //   - `.eq('plans.is_current', true)` WITHOUT `!inner` returns exactly the
  //     current plan when one exists, excludes every historical plan, and —
  //     critically — still returns the parent profiles row with `plans: []`
  //     (not a dropped row) when no current plan exists. `!inner` would
  //     have made the whole query return null for that case, which would
  //     have silently broken the "plan is being put together" empty state.
  //   - `.order(...).limit(1, {referencedTable:'inbody_reports'})` returns
  //     exactly the latest report per profile, proven per-parent (not a
  //     global cap) in the Phase 1A gym-dashboard work and re-confirmed here
  //     in combination with the plans filter on the same query.
  //   - `.single()` (same strictness this query always used) is unaffected
  //     by either embedded array being empty — only the top-level profiles
  //     row count matters to it.
  const { data: profile } = await supabase
    .from('profiles')
    .select(`
      id, name, primary_goal, target_goal, role, plan_tier, subscription_status, trial_started_at, trial_ends_at, current_period_start, complimentary_expires_at,
      plans(id, generated_at, workout_plan, nutrition_plan),
      inbody_reports(created_at, body_fat_percentage, smm_kg, weight_kg)
    `)
    .eq('user_id', user!.id)
    .eq('audience', 'individual')
    .eq('plans.is_current', true)
    .order('created_at', { referencedTable: 'inbody_reports', ascending: false })
    .limit(1, { referencedTable: 'inbody_reports' })
    .single()

  const plan = profile?.plans?.[0] ?? null
  const latestBca = profile?.inbody_reports?.[0] ?? null

  let reminderKind: BcaReminderKind | null = null
  if (!latestBca) {
    reminderKind = 'never'
  } else {
    const daysSince = (Date.now() - new Date(latestBca.created_at).getTime()) / 86_400_000
    if (daysSince >= BCA_REMINDER_THRESHOLD_DAYS) reminderKind = 'due'
  }
  // Independent reads (different tables, neither's result gates or feeds the
  // other — both conditions below are already known at this point) — run
  // concurrently instead of one after another. Phase 2: regeneration
  // entitlement added to the same batch, using the profile fields already
  // selected above (role/plan_tier/subscription_status/trial_*) — no new
  // round trip beyond this one COUNT query, and only fetched when there's a
  // plan to regenerate at all.
  const [entitlement, adaptationPattern, regenEntitlement, activeWorkout] = await Promise.all([
    reminderKind && profile ? getScanEntitlement(supabase, profile) : Promise.resolve(null),
    profile ? detectRecoveryAdaptationTrigger(supabase, profile.id) : Promise.resolve(null),
    // day_5/6_reminder_sent_at aren't selected above (Home has no reason to
    // read them) — getRegenerationEntitlement doesn't use them either, so
    // they're passed as null rather than widening the Phase 1B query.
    plan && profile ? getRegenerationEntitlement(supabase, { ...profile, day_5_reminder_sent_at: null, day_6_reminder_sent_at: null }) : Promise.resolve(null),
    // "Resume workout" must be the most prominent thing on Home when a
    // session is in progress — folded into this same batch (not a separate
    // round trip after it) so surfacing it costs nothing extra.
    getActiveWorkout(supabase, user!.id, 'individual'),
  ])

  const firstName = (profile?.name || '').split(' ')[0] || 'there'
  const workout = safeParse<WorkoutPlanShape>(plan?.workout_plan)
  const nutrition = safeParse<NutritionPlanShape>(plan?.nutrition_plan)
  const inProgressSession = activeWorkout.ok ? activeWorkout.data?.session ?? null : null

  return (
    <div className="max-w-3xl" data-tour="home-overview">
      <SectionHeader title={`Welcome back, ${firstName}.`} description="Here’s what’s here for you today." />

      {/* An active session is the single most important thing to act on
          right now (Part G) — it outranks even the VYRA trigger. */}
      {inProgressSession && <ResumeWorkoutBanner dayLabel={inProgressSession.source_day_label} context="individual" />}

      <div className="mb-6">
        <VyraTrigger variant="prominent" label={`Ask ${VYRA_NAME}`} />
      </div>

      {/* Today's plan is the primary content — it now renders before the
          secondary notification stack below, so it's never pushed below the
          fold by however many of those happen to apply this visit. */}
      {plan && (
        <div className="flex justify-end mb-2">
          <RegeneratePlanSheet remaining={regenEntitlement?.remaining ?? null} cap={regenEntitlement?.cap ?? null} />
        </div>
      )}

      {plan ? (
        <div className="grid sm:grid-cols-2 gap-4">
          <Link
            href="/individual/app/training"
            className="rounded-2xl p-6 block transition-colors"
            style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
          >
            <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: INDIVIDUAL_COLORS.blue }}>Training</div>
            <p className="text-white/70 text-sm leading-relaxed">
              {workout?.plan_name || (workout?.days?.length ? `${workout.days.length}-day plan ready` : 'Your current plan is ready')}
            </p>
            {workout?.overview && <p className="text-white/35 text-xs mt-2 line-clamp-2">{workout.overview}</p>}
          </Link>
          <Link
            href="/individual/app/nutrition"
            className="rounded-2xl p-6 block transition-colors"
            style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
          >
            <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: INDIVIDUAL_COLORS.emerald }}>Nutrition</div>
            <p className="text-white/70 text-sm leading-relaxed">
              {(() => {
                const cal = nutrition?.daily_calories_target ?? nutrition?.daily_calories
                return cal ? `${cal.toLocaleString('en-IN')} kcal target` : 'See what to eat today, and why.'
              })()}
            </p>
            {nutrition?.overview && <p className="text-white/35 text-xs mt-2 line-clamp-2">{nutrition.overview}</p>}
          </Link>
        </div>
      ) : (
        <EmptyState
          title="Your plan is being put together"
          description="We couldn't find a current plan yet. If you just finished onboarding, this can take a moment — refresh shortly, or head back to onboarding if it hasn't started."
          action={{ label: 'Go to onboarding', href: '/individual/onboarding' }}
        />
      )}

      {latestBca && (
        <Link
          href="/individual/app/progress"
          className="mt-4 rounded-2xl p-5 flex items-center justify-between block transition-colors"
          style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: INDIVIDUAL_COLORS.textFaint }}>Latest body composition</div>
            <p className="text-white/70 text-sm">
              {[
                latestBca.body_fat_percentage != null ? `${latestBca.body_fat_percentage}% body fat` : null,
                latestBca.smm_kg != null ? `${latestBca.smm_kg}kg muscle mass` : null,
              ].filter(Boolean).join(' · ') || 'Scan on file'}
            </p>
          </div>
          <span className="text-white/30 text-xs">View progress →</span>
        </Link>
      )}

      {/* Secondary — reminders/proposals/check-ins. Deliberately below the
          plan content above, not stacked in front of it (Part G/F: today's
          plan should never have to compete with up to three banners for the
          first thing a returning member sees). */}
      <div className="mt-6">
        {adaptationPattern?.detected && <AdaptationProposalBanner />}
        <CheckinPrompt />
        {reminderKind && <BcaReminderBanner kind={reminderKind} remaining={entitlement?.remaining ?? null} />}
      </div>

      {(profile?.target_goal || profile?.primary_goal) && (
        <p className="mt-8 text-xs text-white/30">
          Working toward: <span className="text-white/60">{profile.target_goal || profile.primary_goal}</span>
        </p>
      )}
    </div>
  )
}
