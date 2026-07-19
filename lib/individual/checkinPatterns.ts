import type { SupabaseClient } from '@supabase/supabase-js'
import { PATTERN_WINDOW_SIZE, PATTERN_POOR_THRESHOLD, PATTERN_MIN_POOR_COUNT } from './checkinConfig'
import type { CheckinDomain } from './checkinQuestions'

// Vytal Individual — conservative pattern detection (Phase 4, Part 18).
// ONE SIGNAL → acknowledge (handled elsewhere, in conversation). REPEATED
// SIGNAL → this function observes whether a real pattern exists. MEANINGFUL
// PATTERN → the caller (Home, or VYRA) proposes adaptation; nothing here
// mutates a plan. A single poor check-in is never treated as a pattern —
// PATTERN_MIN_POOR_COUNT of the last PATTERN_WINDOW_SIZE must be poor.

export interface PatternResult {
  domain: CheckinDomain
  detected: boolean
  poorCount: number
  windowSize: number
}

export async function detectPattern(supabase: SupabaseClient, memberId: string, domain: CheckinDomain): Promise<PatternResult> {
  const { data } = await supabase
    .from('individual_checkins')
    .select('normalized_score, created_at')
    .eq('member_id', memberId)
    .eq('domain', domain)
    .order('created_at', { ascending: false })
    .limit(PATTERN_WINDOW_SIZE)

  const rows = data || []
  const poorCount = rows.filter(r => typeof r.normalized_score === 'number' && r.normalized_score <= PATTERN_POOR_THRESHOLD).length

  return {
    domain,
    detected: rows.length >= PATTERN_WINDOW_SIZE && poorCount >= PATTERN_MIN_POOR_COUNT,
    poorCount,
    windowSize: rows.length,
  }
}

/** Checked on Home load — recovery is the domain with the clearest, safest link to a training adaptation (Phase 4 Part 19's own example). */
export async function detectRecoveryAdaptationTrigger(supabase: SupabaseClient, memberId: string): Promise<PatternResult> {
  return detectPattern(supabase, memberId, 'recovery')
}
