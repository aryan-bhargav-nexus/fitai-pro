import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AdminClient from './AdminClient'

const FLAG_THRESHOLD = 5 // 5+ generations on one member account = flagged for review

export default async function AdminPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || profile.role !== 'super_admin') redirect('/login')

  // gyms.owner_id references auth.users(id), NOT public.profiles — there is
  // no direct foreign key PostgREST can embed a `profiles!gyms_owner_id_fkey`
  // join through (that hint names gyms' constraint to auth.users, a table
  // PostgREST doesn't expose, so it can never resolve to profiles rows).
  // This used to return data anyway on a stale schema cache; a schema-cache
  // reload (triggered by any DDL, e.g. an unrelated `alter table`) makes
  // PostgREST re-validate the hint against the real catalog and correctly
  // reject it (PGRST200), which silently emptied this whole page's gym
  // list. Fixed by two flat queries + an in-memory merge — the same
  // no-embedded-join pattern already used elsewhere in this codebase for
  // relationships PostgREST can't traverse directly — rather than relying
  // on a hint that never matched a real constraint.
  const gymsRes = await supabase.from('gyms').select('*').order('created_at', { ascending: false })
  const gymsRaw = gymsRes.data || []
  const ownerIds = Array.from(new Set(gymsRaw.map(g => g.owner_id).filter(Boolean)))
  const ownerProfilesRes = ownerIds.length
    ? await supabase.from('profiles').select('user_id, name, email').in('user_id', ownerIds)
    : { data: [] as { user_id: string; name: string; email: string }[] }
  const ownerByUserId = new Map((ownerProfilesRes.data || []).map(p => [p.user_id, { name: p.name, email: p.email }]))
  const gyms = gymsRaw.map(g => ({ ...g, profiles: ownerByUserId.get(g.owner_id) || null }))

  const [allMembersRes, promptsRes, recentPlansRes, planCountRes, inbodyCountRes, errorsRes] =
    await Promise.all([
      supabase.from('profiles').select('*, gyms(name)').neq('role', 'super_admin').order('created_at', { ascending: false }),
      supabase.from('ai_prompts').select('*').order('created_at', { ascending: true }),
      // Full plan content for the Plans tab (most recent first)
      supabase.from('plans')
        .select('id, member_id, generated_at, trainer_assessment, workout_plan, nutrition_plan, profiles(name, email, gyms(name))')
        .order('generated_at', { ascending: false })
        .limit(200),
      // Lightweight rows for counting generations per member
      supabase.from('plans').select('member_id, generated_at').limit(10000),
      supabase.from('inbody_reports').select('member_id, created_at').limit(10000),
      supabase.from('error_logs').select('*').order('created_at', { ascending: false }).limit(150),
    ])

  const members = allMembersRes.data || []
  const planRows = planCountRes.data || []
  const inbodyRows = inbodyCountRes.data || []

  // Count generations + scans per member account
  const planCount: Record<string, number> = {}
  const lastGen: Record<string, string> = {}
  for (const p of planRows) {
    planCount[p.member_id] = (planCount[p.member_id] || 0) + 1
    if (!lastGen[p.member_id] || p.generated_at > lastGen[p.member_id]) lastGen[p.member_id] = p.generated_at
  }
  const inbodyCount: Record<string, number> = {}
  for (const r of inbodyRows) inbodyCount[r.member_id] = (inbodyCount[r.member_id] || 0) + 1

  // Build per-account activity, flag reuse
  const activity = members
    .filter((m: any) => m.role === 'member')
    .map((m: any) => {
      const plans = planCount[m.id] || 0
      const scans = inbodyCount[m.id] || 0
      return {
        member_id: m.id,
        name: m.name,
        email: m.email,
        gymName: (m.gyms as any)?.name || '—',
        planCount: plans,
        inbodyCount: scans,
        lastGeneratedAt: lastGen[m.id] || null,
        flagged: plans >= FLAG_THRESHOLD || scans >= FLAG_THRESHOLD,
      }
    })
    .sort((a, b) => Math.max(b.planCount, b.inbodyCount) - Math.max(a.planCount, a.inbodyCount))

  return (
    <AdminClient
      gyms={gyms}
      members={members}
      prompts={promptsRes.data || []}
      plans={(recentPlansRes.data as any) || []}
      activity={activity}
      errors={(errorsRes.data as any) || []}
      totalGenerations={planRows.length}
      flagThreshold={FLAG_THRESHOLD}
      myOnboardingComplete={!!profile.onboarding_complete}
    />
  )
}
