import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { trainerVisibilityOrFilter } from '@/lib/services/permissions'
import GymDashboardClient from './GymDashboardClient'

// Session 3, Part 6 — this query previously had no bound at all (every
// member row in the gym, unbounded). No real pagination UI exists on this
// dashboard yet, and truncating a gym's actual member roster would hide
// real members rather than just capping a triage list — so this is a large
// safety bound against a genuine runaway query, not a realistic limit for
// any gym at pilot scale, ordered so the most recently added members are
// never the ones dropped if it's ever hit.
const MAX_GYM_MEMBER_LIST_ROWS = 1000

export default async function GymDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // role + gym_id (of the owner row), audience (fallback below), and
  // gyms.name/type are read below or by GymDashboardClient — narrowed from
  // `*, gyms(*)`. id is needed to scope the roster query for a trainer
  // caller (Trainer Assignment — see lib/services/permissions.ts).
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id, name, audience, gyms(name, type)')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) redirect('/login')

  // id + role + gym_id (of the owner row), audience (fallback below), and
  // gyms.name/type are read below or by GymDashboardClient — name added
  // (Vytal OS Milestone 2) for GymShell's header/avatar-initial display,
  // display-only, no new query.
  //
  // Narrowed to exactly what GymDashboardClient renders (see MemberRow) —
  // was `profiles(*)` (56 columns) per member, plus full inbody_reports/
  // plans history with no ordering. inbody_reports is now ordered+limited
  // to 1 per member (proven per-parent, not global, against this Supabase
  // project — see conversation notes) so `[0]` is guaranteed to be each
  // member's actual latest report, not an arbitrary one. plans is limited
  // to 1 per member since only existence (`.length > 0`) is ever checked.
  //
  // Trainer Assignment: a trainer only sees members assigned to them, plus
  // "general" (assigned_trainer_id is null) members — never another
  // trainer's assigned members. A gym_owner is unaffected (sees the whole
  // gym roster, as before). See lib/services/permissions.ts.
  let membersQuery = supabase
    .from('profiles')
    .select(`
      id,
      name,
      email,
      primary_goal,
      training_experience,
      created_at,
      inbody_reports(inbody_score, body_fat_percentage),
      plans(id)
    `)
    .eq('gym_id', profile.gym_id)
    .eq('role', 'member')

  if (profile.role === 'trainer') {
    membersQuery = membersQuery.or(trainerVisibilityOrFilter(profile.id as string))
  }

  const { data: members } = await membersQuery
    .order('created_at', { ascending: false })
    .order('created_at', { referencedTable: 'inbody_reports', ascending: false })
    .limit(1, { referencedTable: 'inbody_reports' })
    .limit(1, { referencedTable: 'plans' })
    .limit(MAX_GYM_MEMBER_LIST_ROWS)

  // Vytal OS Milestone 5 (§8) — the gym's trainer roster, only fetched for
  // owners (only a gym_owner can call /api/assign-trainer), so bulk
  // reassignment on the Members table has real trainers to reassign to.
  let trainers: { id: string; name: string }[] = []
  if (profile.role === 'gym_owner') {
    const { data } = await supabase
      .from('profiles')
      .select('id, name')
      .eq('gym_id', profile.gym_id)
      .eq('role', 'trainer')
      .order('name', { ascending: true })
    trainers = data || []
  }

  return (
    <GymDashboardClient
      ownerProfile={profile}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
      initialMembers={members || []}
      trainers={trainers}
    />
  )
}
