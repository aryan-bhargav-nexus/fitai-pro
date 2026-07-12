import type { SupabaseClient } from '@supabase/supabase-js'
import { logError } from '@/lib/error-logger'

/**
 * Assembles a JSON export of everything Vytal holds that belongs to one
 * member. Always called with a server-resolved memberId — never a
 * client-supplied one. Every query below is explicitly filtered to that one
 * member; nothing here can return another member's or another gym's data.
 *
 * Deliberately excluded (per the Phase 2.5A/B scope): billing_events (raw
 * third-party webhook payloads, not meaningfully "the member's data" in
 * export form), error_logs (internal operational data), auth credentials,
 * and any other member's or gym's rows.
 *
 * vytal_memory_snapshots is included for forward-compatibility with future
 * Vytal Memory — the table exists today but nothing currently writes to it,
 * so this section will be an empty array until that ships.
 */
export async function exportMemberData(supabase: SupabaseClient, memberId: string) {
  const [
    profile, inbodyReports, plans, planVersions, attendanceLogs,
    weeklyCheckins, weeklyCheckinResponses, chatMessages, adaptationRequests,
    memberEvents, memberState, vytalScore, streaks, badges,
    policyAcceptances, dataRequests, memorySnapshots,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', memberId).maybeSingle(),
    supabase.from('inbody_reports').select('*').eq('member_id', memberId).order('created_at', { ascending: false }),
    supabase.from('plans').select('*').eq('member_id', memberId).order('generated_at', { ascending: false }),
    supabase.from('plan_versions').select('*').eq('member_id', memberId).order('created_at', { ascending: false }),
    supabase.from('attendance_logs').select('*').eq('member_id', memberId).order('check_in_at', { ascending: false }),
    supabase.from('weekly_checkins').select('*').eq('member_id', memberId).order('started_at', { ascending: false }),
    supabase.from('weekly_checkin_responses').select('*').eq('member_id', memberId).order('created_at', { ascending: false }),
    supabase.from('chat_messages').select('*').eq('member_id', memberId).order('created_at', { ascending: false }),
    supabase.from('ai_adaptation_requests').select('*').eq('member_id', memberId).order('created_at', { ascending: false }),
    supabase.from('member_events').select('*').eq('member_id', memberId).order('occurred_at', { ascending: false }),
    supabase.from('member_state').select('*').eq('member_id', memberId).maybeSingle(),
    supabase.from('vytal_score_cache').select('*').eq('member_id', memberId).maybeSingle(),
    supabase.from('streaks').select('*').eq('member_id', memberId).maybeSingle(),
    supabase.from('member_badges').select('badge_code, earned_at, badges(name, description)').eq('member_id', memberId),
    supabase.from('policy_acceptances').select('*').eq('member_id', memberId).order('accepted_at', { ascending: false }),
    supabase.from('member_data_requests').select('*').eq('member_id', memberId).order('submitted_at', { ascending: false }),
    supabase.from('vytal_memory_snapshots').select('*').eq('member_id', memberId).order('generated_at', { ascending: false }),
  ])

  return {
    exported_at: new Date().toISOString(),
    scope: "Everything Vytal holds that is directly about this member, excluding internal operational logs and raw third-party billing payloads.",
    profile: profile.data ?? null,
    body_composition_reports: inbodyReports.data ?? [],
    plans: plans.data ?? [],
    plan_versions: planVersions.data ?? [],
    attendance: attendanceLogs.data ?? [],
    weekly_checkins: weeklyCheckins.data ?? [],
    weekly_checkin_followup_responses: weeklyCheckinResponses.data ?? [],
    ai_assistant_conversation: chatMessages.data ?? [],
    ai_adaptation_requests: adaptationRequests.data ?? [],
    member_events: memberEvents.data ?? [],
    current_state_snapshot: memberState.data ?? null,
    vytal_score: vytalScore.data ?? null,
    streak: streaks.data ?? null,
    badges: badges.data ?? [],
    policy_acceptances: policyAcceptances.data ?? [],
    data_requests: dataRequests.data ?? [],
    memory_snapshots: memorySnapshots.data ?? [],
  }
}

export async function exportMemberDataSafely(supabase: SupabaseClient, memberId: string) {
  try {
    return { ok: true as const, data: await exportMemberData(supabase, memberId) }
  } catch (err) {
    await logError('data-export', err, { severity: 'error', context: { memberId } })
    return { ok: false as const, error: err instanceof Error ? err.message : 'Export failed' }
  }
}
