import type { SupabaseClient } from '@supabase/supabase-js'

export type PlanChangeSource =
  | 'ai_generation'
  | 'gym_owner'
  | 'trainer'
  | 'super_admin'
  | 'ai_recommendation'

export async function getNextVersionNumber(supabase: SupabaseClient, planId: string): Promise<number> {
  const { data } = await supabase
    .from('plan_versions')
    .select('version_number')
    .eq('plan_id', planId)
    .order('version_number', { ascending: false })
    .limit(1)
    .single()
  return ((data as { version_number: number } | null)?.version_number ?? 0) + 1
}

export async function createPlanVersion(
  supabase: SupabaseClient,
  planId: string,
  memberId: string,
  content: { trainer_assessment?: string | null; workout_plan?: string | null; nutrition_plan?: string | null },
  source: PlanChangeSource,
  createdById?: string | null,
  changeReason?: string | null,
): Promise<void> {
  const versionNumber = await getNextVersionNumber(supabase, planId)
  const { error } = await supabase.from('plan_versions').insert({
    plan_id: planId,
    member_id: memberId,
    version_number: versionNumber,
    trainer_assessment: content.trainer_assessment ?? null,
    workout_plan: content.workout_plan ?? null,
    nutrition_plan: content.nutrition_plan ?? null,
    change_source: source,
    change_reason: changeReason ?? null,
    created_by: createdById ?? null,
  })
  if (error) {
    // Non-fatal: versioning failure must never block the plan save itself
    console.error('[plan-version] insert failed:', error.message)
  }
}

export async function writeMemberEvent(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string | null,
  eventType: string,
  eventData?: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase.from('member_events').insert({
    member_id: memberId,
    gym_id: gymId ?? null,
    event_type: eventType,
    event_data: eventData ?? null,
  })
  if (error) {
    console.error('[member-event] insert failed:', error.message)
  }
}
