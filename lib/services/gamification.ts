import type { SupabaseClient } from '@supabase/supabase-js'
import { writeMemberEvent } from './plans'

export interface BadgeRecord {
  badge_code: string
  earned_at: string
  badges: {
    name: string
    description: string
    icon_emoji: string
    category: string
  }
}

// A gap of even one day already breaks a streak, so bounding the scan to
// this many most-recent approved check-ins is functionally lossless for
// both `current` and `longest` for any realistic attendance pattern (even
// daily attendance for ~1.5 years), while keeping the query flat regardless
// of how long a member has belonged to the gym (Session 2 performance pass
// — this previously scanned a member's ENTIRE attendance history on every
// approved check-in).
const STREAK_SCAN_LIMIT = 500

export async function computeStreak(
  supabase: SupabaseClient,
  memberId: string,
): Promise<{ current: number; longest: number }> {
  // Get the most recent check-in dates, descending.
  const { data } = await supabase
    .from('attendance_logs')
    .select('check_in_at')
    .eq('member_id', memberId)
    .eq('status', 'approved')
    .order('check_in_at', { ascending: false })
    .limit(STREAK_SCAN_LIMIT)

  if (!data || data.length === 0) return { current: 0, longest: 0 }

  // Deduplicate to one date per day
  const dates = Array.from(
    new Set((data as { check_in_at: string }[]).map(r => r.check_in_at.slice(0, 10)))
  ).sort((a, b) => b.localeCompare(a)) // newest first

  let current = 0
  let longest = 0
  let streak = 1

  const today = new Date().toISOString().slice(0, 10)
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)

  // Streak is alive only if the last check-in was today or yesterday
  const lastDate = dates[0]
  if (lastDate !== today && lastDate !== yesterday) {
    longest = 1
    return { current: 0, longest }
  }

  current = 1
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1])
    const curr = new Date(dates[i])
    const diffDays = Math.round((prev.getTime() - curr.getTime()) / 86400000)
    if (diffDays === 1) {
      streak++
      current = streak
      longest = Math.max(longest, streak)
    } else {
      break
    }
  }
  longest = Math.max(longest, current)

  return { current, longest }
}

export async function updateStreak(supabase: SupabaseClient, memberId: string): Promise<void> {
  const today = new Date().toISOString().slice(0, 10)
  const { current, longest } = await computeStreak(supabase, memberId)

  await supabase.from('streaks').upsert({
    member_id: memberId,
    current_streak: current,
    longest_streak: longest,
    last_checkin_date: today,
    updated_at: new Date().toISOString(),
  })
}

export async function awardBadge(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string | null,
  badgeCode: string,
): Promise<boolean> {
  const { error } = await supabase.from('member_badges').insert({
    member_id: memberId,
    badge_code: badgeCode,
  })

  if (error) {
    if (error.code === '23505') return false // already earned
    console.error('[badge] award failed:', error.message)
    return false
  }

  await writeMemberEvent(supabase, memberId, gymId, 'badge.earned', { badge_code: badgeCode })
  return true
}

export async function checkAndAwardBadges(
  supabase: SupabaseClient,
  memberId: string,
  gymId: string | null,
): Promise<string[]> {
  const awarded: string[] = []

  // Get total check-in count
  const { count: totalCheckins } = await supabase
    .from('attendance_logs')
    .select('id', { count: 'exact', head: true })
    .eq('member_id', memberId)
    .eq('status', 'approved')

  const { current: currentStreak } = await computeStreak(supabase, memberId)

  // Get InBody reports
  const { data: inbodyReports } = await supabase
    .from('inbody_reports')
    .select('inbody_score, created_at')
    .eq('member_id', memberId)
    .order('created_at', { ascending: true })

  // Get plans
  const { data: plansData } = await supabase
    .from('plans')
    .select('id')
    .eq('member_id', memberId)
    .limit(1)
    .single()

  const checks: Array<[string, boolean]> = [
    ['first_checkin', (totalCheckins ?? 0) >= 1],
    ['checkins_10', (totalCheckins ?? 0) >= 10],
    ['checkins_50', (totalCheckins ?? 0) >= 50],
    ['checkins_100', (totalCheckins ?? 0) >= 100],
    ['streak_3', currentStreak >= 3],
    ['streak_7', currentStreak >= 7],
    ['streak_30', currentStreak >= 30],
    ['first_scan', (inbodyReports?.length ?? 0) >= 1],
    ['plan_received', !!plansData],
    ['inbody_improved',
      (inbodyReports?.length ?? 0) >= 2 &&
      ((inbodyReports![inbodyReports!.length - 1] as { inbody_score: number | null }).inbody_score ?? 0) >
      ((inbodyReports![0] as { inbody_score: number | null }).inbody_score ?? 0),
    ],
  ]

  for (const [code, earned] of checks) {
    if (earned) {
      const wasNew = await awardBadge(supabase, memberId, gymId, code)
      if (wasNew) awarded.push(code)
    }
  }

  return awarded
}

export async function getMemberBadges(
  supabase: SupabaseClient,
  memberId: string,
): Promise<BadgeRecord[]> {
  const { data } = await supabase
    .from('member_badges')
    .select('badge_code, earned_at, badges(name, description, icon_emoji, category)')
    .eq('member_id', memberId)
    .order('earned_at', { ascending: false })
  return (data as BadgeRecord[] | null) || []
}
