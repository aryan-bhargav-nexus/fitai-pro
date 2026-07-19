import type { SupabaseClient } from '@supabase/supabase-js'
import { CHECKIN_QUESTIONS, type CheckinDomain, type CheckinQuestion } from './checkinQuestions'
import { CHECKIN_MIN_INTERVAL_HOURS, CHECKIN_DOMAIN_COOLDOWN_DAYS } from './checkinConfig'

// Vytal Individual — deterministic check-in eligibility (Phase 4, Part 16).
// Never more than one unsolicited prompt per CHECKIN_MIN_INTERVAL_HOURS, and
// never the same domain twice within CHECKIN_DOMAIN_COOLDOWN_DAYS. Domain
// selection among what's eligible is contextual, not random — it prefers
// whichever eligible domain has gone longest without being asked, with a
// fixed priority order breaking ties and choosing the very first question a
// new user ever sees (Phase 4 Part 15: "do NOT literally choose random
// questions with no intelligence").
const DOMAIN_PRIORITY: CheckinDomain[] = [
  'recovery', 'training_adherence', 'session_difficulty', 'nutrition_adherence',
  'sleep', 'fatigue', 'enjoyment', 'schedule', 'equipment',
]

export async function selectNextCheckinQuestion(supabase: SupabaseClient, memberId: string): Promise<CheckinQuestion | null> {
  const { data: recent } = await supabase
    .from('individual_checkins')
    .select('domain, created_at')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(50)

  if (recent && recent.length > 0) {
    const mostRecentAt = new Date(recent[0].created_at).getTime()
    const hoursSince = (Date.now() - mostRecentAt) / 3_600_000
    if (hoursSince < CHECKIN_MIN_INTERVAL_HOURS) return null
  }

  const lastAskedByDomain = new Map<CheckinDomain, number>()
  for (const row of recent || []) {
    const domain = row.domain as CheckinDomain
    const at = new Date(row.created_at).getTime()
    if (!lastAskedByDomain.has(domain) || lastAskedByDomain.get(domain)! < at) {
      lastAskedByDomain.set(domain, at)
    }
  }

  const cooldownMs = CHECKIN_DOMAIN_COOLDOWN_DAYS * 86_400_000
  const now = Date.now()
  const eligible = DOMAIN_PRIORITY.filter(domain => {
    const lastAsked = lastAskedByDomain.get(domain)
    return !lastAsked || (now - lastAsked) > cooldownMs
  })
  if (eligible.length === 0) return null

  eligible.sort((a, b) => (lastAskedByDomain.get(a) ?? 0) - (lastAskedByDomain.get(b) ?? 0))
  return CHECKIN_QUESTIONS[eligible[0]]
}
