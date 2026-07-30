import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { createServiceClient } from '@/lib/supabase/server'
import { requireSuperAdmin } from '@/lib/admin/requireSuperAdmin'
import { logError } from '@/lib/error-logger'

// Developer/Admin only (Demo Gym Generator). Lists gyms for the "target
// gym" picker — every existing gym is selectable (a developer may
// deliberately want to populate a real, existing gym for a live sales
// demo), demo-created gyms are simply surfaced first for convenience. The
// actual safety boundary this whole feature relies on is NOT which gym a
// member belongs to — it's profiles.is_demo on the member row itself,
// checked by the cleanup route. See supabase/demo-gym-generator.sql.
export async function GET() {
  const caller = await requireSuperAdmin()
  if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = createServiceClient()

  // gyms.owner_id references auth.users(id), not public.profiles — there is
  // no direct foreign key `profiles!gyms_owner_id_fkey` can embed through
  // (that names gyms' constraint to auth.users, a table PostgREST doesn't
  // expose). Two flat queries + an in-memory merge, same fix and same
  // reasoning as app/admin/page.tsx's identical gyms query.
  const { data, error } = await supabase
    .from('gyms')
    .select('id, name, type, is_demo, created_at, owner_id')
    .order('is_demo', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    await logError('demo-generator:list-gyms', error.message, { severity: 'warning' })
    return NextResponse.json({ error: 'Could not load gyms' }, { status: 500 })
  }

  const gymsRaw = data ?? []
  const ownerIds = Array.from(new Set(gymsRaw.map(g => g.owner_id).filter(Boolean)))
  const { data: ownerProfiles } = ownerIds.length
    ? await supabase.from('profiles').select('user_id, name, email').in('user_id', ownerIds)
    : { data: [] as { user_id: string; name: string; email: string }[] }
  const ownerByUserId = new Map((ownerProfiles || []).map(p => [p.user_id, { name: p.name, email: p.email }]))
  const gyms = gymsRaw.map(({ owner_id, ...g }) => ({ ...g, profiles: ownerByUserId.get(owner_id) || null }))

  const { count: demoMemberCountAll } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('is_demo', true)

  return NextResponse.json({ gyms, totalDemoMembers: demoMemberCountAll ?? 0 })
}

export async function POST(req: NextRequest) {
  const caller = await requireSuperAdmin()
  if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json().catch(() => null) as { name?: string; type?: string } | null
  const name = body?.name?.trim()
  if (!name) return NextResponse.json({ error: 'name is required' }, { status: 400 })
  const type = body?.type === 'academy' || body?.type === 'trainer' ? body.type : 'gym'

  const supabase = createServiceClient()

  // The generator's own gym needs an owner_id (gyms.owner_id references
  // auth.users, not nullable) — creates a dedicated, clearly-labelled owner
  // account rather than reusing the calling super_admin's own identity, so
  // this synthetic gym's owner can be cleaned up/reassigned independently.
  const ownerEmail = `demo-gen-owner-${Date.now()}@demo-gen.vytal.test`
  const { data: ownerUser, error: ownerErr } = await supabase.auth.admin.createUser({
    email: ownerEmail,
    password: randomBytes(24).toString('hex'),
    email_confirm: true,
    user_metadata: { name: `${name} (Owner)`, role: 'gym_owner', source: 'demo-generator' },
  })
  if (ownerErr || !ownerUser.user) {
    await logError('demo-generator:create-gym-owner', ownerErr?.message || 'no user returned', { severity: 'error' })
    return NextResponse.json({ error: 'Could not create gym owner account' }, { status: 500 })
  }

  const { data: gym, error: gymErr } = await supabase
    .from('gyms')
    .insert({ name, owner_id: ownerUser.user.id, owner_email: ownerEmail, type, status: 'active', is_demo: true })
    .select('id, name, type, is_demo, created_at')
    .single()
  if (gymErr || !gym) {
    await logError('demo-generator:create-gym', gymErr?.message || 'no gym returned', { severity: 'error' })
    return NextResponse.json({ error: 'Could not create gym' }, { status: 500 })
  }

  const { data: ownerProfile } = await supabase.from('profiles').select('id').eq('user_id', ownerUser.user.id).eq('is_primary', true).maybeSingle()
  if (ownerProfile) {
    await supabase.from('profiles').update({
      role: 'gym_owner', name: `${name} (Owner)`, gym_id: gym.id, audience: 'gym', onboarding_complete: true, is_demo: true,
    }).eq('id', ownerProfile.id)
  }

  return NextResponse.json({ gym })
}
