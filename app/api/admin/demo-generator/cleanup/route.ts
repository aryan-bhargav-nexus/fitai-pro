import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requireSuperAdmin } from '@/lib/admin/requireSuperAdmin'
import { logError } from '@/lib/error-logger'

// Developer/Admin only — the "Delete Demo Data" tool. The ONLY thing this
// route ever trusts is profiles.is_demo = true: every query below filters
// on it, and nothing here ever deletes a profile, or a gym, that doesn't
// carry that flag. This is the sole safety boundary the brief's "never
// delete genuine customer data" requirement rests on — see
// supabase/demo-gym-generator.sql's column comments.
//
// Deleting a member is a single call: auth.admin.deleteUser(user_id).
// profiles.user_id -> auth.users(id) is ON DELETE CASCADE (schema.sql), and
// every demo-relevant child table (plans, inbody_reports, attendance_logs,
// weekly_checkins, workout_sessions/exercises/sets, member_state,
// member_signals/evidence, member_memories/evidence, vytal_score_cache,
// plan_versions, chat_messages, streaks, ...) cascades from profiles(id) —
// confirmed by grepping every `references public.profiles(id)` in
// supabase/*.sql. One delete call removes the whole tree; nothing here
// re-implements that cascade by hand.
export const maxDuration = 120
const BATCH_SIZE = 25

export async function POST(req: NextRequest) {
  const caller = await requireSuperAdmin()
  if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json().catch(() => null) as { scope?: 'gym' | 'all'; gymId?: string; offset?: number } | null
  if (!body?.scope || (body.scope === 'gym' && !body.gymId)) {
    return NextResponse.json({ error: 'scope is required (\'gym\' with gymId, or \'all\')' }, { status: 400 })
  }
  const offset = typeof body.offset === 'number' && body.offset >= 0 ? body.offset : 0

  const supabase = createServiceClient()

  let query = supabase.from('profiles').select('id, user_id', { count: 'exact' }).eq('is_demo', true)
  if (body.scope === 'gym') query = query.eq('gym_id', body.gymId!)
  const { data: members, error, count } = await query.order('id', { ascending: true }).range(offset, offset + BATCH_SIZE - 1)

  if (error) {
    await logError('demo-generator:cleanup', error.message, { severity: 'warning', context: { scope: body.scope, gymId: body.gymId } })
    return NextResponse.json({ error: 'Could not load demo members' }, { status: 500 })
  }

  const errors: { profileId: string; error: string }[] = []
  for (const member of members ?? []) {
    const { error: deleteErr } = await supabase.auth.admin.deleteUser(member.user_id)
    if (deleteErr) errors.push({ profileId: member.id, error: deleteErr.message })
  }

  const total = count ?? 0
  // Every deleted member shrinks `total` for the NEXT page (deleted rows
  // never reappear), so the offset stays at 0 rather than advancing — this
  // is what makes repeated calls converge to "no demo members left" instead
  // of skipping past members that shifted down after earlier deletions.
  const remaining = total - (members?.length ?? 0)
  const done = remaining <= 0

  let gymsRemoved: string[] = []
  if (done) {
    gymsRemoved = await sweepEmptyDemoGyms(supabase, body.scope === 'gym' ? body.gymId : undefined)
  }

  return NextResponse.json({
    processed: members?.length ?? 0,
    remainingEstimate: Math.max(0, remaining),
    done,
    errors,
    gymsRemoved,
  })
}

/** Removes any is_demo gym (optionally scoped to one gymId) that now has
 *  zero remaining profiles of ANY kind — including its own owner, who is
 *  itself always an is_demo profile the generator created (see
 *  app/api/admin/demo-generator/gyms/route.ts). Never touches a gym that
 *  still has even one real member or staff account. */
async function sweepEmptyDemoGyms(supabase: ReturnType<typeof createServiceClient>, onlyGymId?: string): Promise<string[]> {
  let query = supabase.from('gyms').select('id, owner_id').eq('is_demo', true)
  if (onlyGymId) query = query.eq('id', onlyGymId)
  const { data: demoGyms } = await query

  const removed: string[] = []
  for (const gym of demoGyms ?? []) {
    const { count: remainingProfiles } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('gym_id', gym.id)
    if ((remainingProfiles ?? 0) > 0) continue

    await supabase.from('gyms').delete().eq('id', gym.id)
    if (gym.owner_id) await supabase.auth.admin.deleteUser(gym.owner_id).catch(() => undefined)
    removed.push(gym.id)
  }
  return removed
}
