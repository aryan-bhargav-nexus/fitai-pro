import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { canAccessMemberRow } from '@/lib/services/permissions'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const planId = params.id
    const supabase = createServiceClient()

    const { data: plan } = await supabase
      .from('plans')
      .select('id, member_id')
      .eq('id', planId)
      .single()

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
    }

    const { data: requesterProfile } = await supabase
      .from('profiles')
      .select('id, role, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()

    if (!requesterProfile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    const { data: memberProfile } = await supabase
      .from('profiles')
      .select('id, gym_id, role, assigned_trainer_id')
      .eq('id', plan.member_id)
      .single()

    const isOwn = requesterProfile.id === plan.member_id
    const isStaff =
      ['gym_owner', 'trainer'].includes(requesterProfile.role) &&
      !!memberProfile &&
      canAccessMemberRow(requesterProfile as any, memberProfile as any)
    const isAdmin = requesterProfile.role === 'super_admin'

    if (!isOwn && !isStaff && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data: versions, error: versionsError } = await supabase
      .from('plan_versions')
      .select('id, plan_id, version_number, change_source, change_reason, created_by, created_at')
      .eq('plan_id', planId)
      .order('version_number', { ascending: false })

    if (versionsError) {
      return NextResponse.json({ error: versionsError.message }, { status: 500 })
    }

    const creatorIds = Array.from(
      new Set(
        (versions || [])
          .map((v: { created_by: string | null }) => v.created_by)
          .filter((id): id is string => id !== null),
      ),
    )

    let creators: Record<string, string> = {}
    if (creatorIds.length > 0) {
      const { data: creatorProfiles } = await supabase
        .from('profiles')
        .select('id, name')
        .in('id', creatorIds)
      creators = Object.fromEntries(
        (creatorProfiles || []).map((p: { id: string; name: string }) => [p.id, p.name]),
      )
    }

    const enriched = (versions || []).map((v: {
      id: string
      plan_id: string
      version_number: number
      change_source: string
      change_reason: string | null
      created_by: string | null
      created_at: string
    }) => ({
      ...v,
      creator_name: v.created_by ? (creators[v.created_by] ?? 'Unknown') : null,
    }))

    return NextResponse.json({ versions: enriched })
  } catch (err) {
    console.error('[plans/history]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 },
    )
  }
}
