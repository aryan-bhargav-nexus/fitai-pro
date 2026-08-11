import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { canAccessMemberRow, getVisibleMemberIds } from '@/lib/services/permissions'
import { captureServerEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

// Plan fields an AI adaptation is allowed to change. Anything else
// (id, member_id, is_current, generated_at, ...) must never be reachable
// through this workflow.
const ALLOWED_PLAN_FIELDS = new Set(['trainer_assessment', 'workout_plan', 'nutrition_plan'])

function disallowedPlanFields(changes: Record<string, unknown>): string[] {
  return Object.keys(changes).filter(k => !ALLOWED_PLAN_FIELDS.has(k))
}

// GET — list pending adaptation requests for gym staff
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer', 'super_admin'].includes(profile.role as string)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const url = new URL(req.url)
  const status = url.searchParams.get('status') || 'pending'
  const gymId = profile.role === 'super_admin'
    ? url.searchParams.get('gymId')
    : (profile.gym_id as string)

  const query = supabase
    .from('ai_adaptation_requests')
    .select(`
      id, member_id, adaptation_level, proposal_text, proposed_changes, status,
      created_at, reviewed_at,
      profiles!ai_adaptation_requests_member_id_fkey(id, name),
      plans(id)
    `)
    .eq('status', status)
    .order('created_at', { ascending: false })

  if (gymId) query.eq('gym_id', gymId)

  // Trainer Assignment: a trainer only sees requests for members they can
  // actually see (assigned + general).
  const visibleMemberIds = await getVisibleMemberIds(supabase, profile as any)
  if (visibleMemberIds !== 'all') {
    if (visibleMemberIds.length === 0) return NextResponse.json({ requests: [] })
    query.in('member_id', visibleMemberIds)
  }

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ requests: data || [] })
}

// PATCH — approve or reject an adaptation request
export async function PATCH(req: NextRequest) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer', 'super_admin'].includes(profile.role as string)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const { requestId, action } = body as { requestId: string; action: 'approve' | 'reject' }

  if (!requestId || !['approve', 'reject'].includes(action)) {
    return NextResponse.json({ error: 'requestId and action (approve|reject) required' }, { status: 400 })
  }

  // Cross-gym protection
  const { data: adaptRequest } = await supabase
    .from('ai_adaptation_requests')
    .select('id, gym_id, status, plan_id, proposed_changes, member_id')
    .eq('id', requestId)
    .single()

  if (!adaptRequest) return NextResponse.json({ error: 'Request not found' }, { status: 404 })

  if (profile.role !== 'super_admin') {
    if (adaptRequest.gym_id !== profile.gym_id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    // Trainer Assignment: a trainer may only review a request for a member
    // they can actually see (assigned or general) — never another
    // trainer's assigned member. Deliberately assignment-only here (not a
    // full canAccessMemberRow gym re-check): gym drift itself is
    // independently re-verified below, during the approve-apply step,
    // with its own dedicated 409 diagnostic — duplicating that check here
    // would just shadow it with a less specific error.
    if (profile.role === 'trainer') {
      const { data: memberRow } = await supabase
        .from('profiles')
        .select('assigned_trainer_id')
        .eq('id', adaptRequest.member_id)
        .maybeSingle()
      if (memberRow?.assigned_trainer_id != null && memberRow.assigned_trainer_id !== profile.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }
  }

  if (adaptRequest.status !== 'pending') {
    return NextResponse.json({ error: 'Request is no longer pending' }, { status: 409 })
  }

  const newStatus = action === 'approve' ? 'approved' : 'rejected'
  const updatePayload: Record<string, unknown> = {
    status: newStatus,
    reviewed_by: profile.id,
    reviewed_at: new Date().toISOString(),
  }

  // If approving, apply the proposed_changes to the plan — but never trust
  // the stored adaptation row alone. Independently re-fetch the plan and the
  // member and confirm plan -> member -> gym all still agree with the
  // request before writing anything.
  if (action === 'approve' && adaptRequest.plan_id && adaptRequest.proposed_changes) {
    const { data: planRow } = await supabase
      .from('plans')
      .select('id, member_id')
      .eq('id', adaptRequest.plan_id)
      .single()

    const { data: memberRow } = await supabase
      .from('profiles')
      .select('id, gym_id')
      .eq('id', adaptRequest.member_id)
      .single()

    if (!planRow || !memberRow) {
      return NextResponse.json({ error: 'Adaptation target no longer exists' }, { status: 409 })
    }
    if (planRow.member_id !== adaptRequest.member_id) {
      return NextResponse.json({ error: 'Plan no longer belongs to the adaptation member' }, { status: 409 })
    }
    if (memberRow.gym_id !== adaptRequest.gym_id) {
      return NextResponse.json({ error: 'Member gym no longer matches the adaptation request' }, { status: 409 })
    }

    const rawChanges = adaptRequest.proposed_changes as Record<string, unknown>
    const unknownKeys = disallowedPlanFields(rawChanges)
    if (unknownKeys.length > 0) {
      return NextResponse.json(
        { error: `proposed_changes contains disallowed field(s): ${unknownKeys.join(', ')}` },
        { status: 400 },
      )
    }

    await supabase.from('plans').update(rawChanges).eq('id', adaptRequest.plan_id)
    updatePayload.applied_at = new Date().toISOString()
    updatePayload.status = 'applied'
  }

  const { error: updateError } = await supabase
    .from('ai_adaptation_requests')
    .update(updatePayload)
    .eq('id', requestId)

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })

  await captureServerEvent({
    event: action === 'approve' ? POSTHOG_EVENTS.PlanApproved : POSTHOG_EVENTS.PlanRejected,
    distinctId: user.id,
    properties: { gym_id: adaptRequest.gym_id, plan_id: adaptRequest.plan_id, reviewer_role: profile.role },
  })

  return NextResponse.json({ success: true, status: updatePayload.status })
}

// POST — create a new adaptation request (from AI chat)
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role as string)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const { memberId, planId, adaptationLevel, proposalText, proposedChanges } = body as {
    memberId: string
    planId: string
    adaptationLevel: 1 | 2
    proposalText: string
    proposedChanges?: Record<string, unknown>
  }

  if (!memberId || !planId || !adaptationLevel || !proposalText) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  if (proposedChanges) {
    if (typeof proposedChanges !== 'object' || Array.isArray(proposedChanges)) {
      return NextResponse.json({ error: 'proposedChanges must be an object' }, { status: 400 })
    }
    const unknownKeys = disallowedPlanFields(proposedChanges)
    if (unknownKeys.length > 0) {
      return NextResponse.json(
        { error: `proposedChanges contains disallowed field(s): ${unknownKeys.join(', ')}` },
        { status: 400 },
      )
    }
  }

  // Target member must exist and be visible to the requester — never trust
  // memberId's gym in isolation from the requester's identity. Trainer
  // Assignment: a trainer may only raise an adaptation request for a member
  // they can actually see (assigned or general).
  const { data: memberProfile } = await supabase
    .from('profiles')
    .select('id, gym_id, role, assigned_trainer_id')
    .eq('id', memberId)
    .single()

  if (!memberProfile) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }
  if (!canAccessMemberRow(profile as any, memberProfile as any)) {
    return NextResponse.json({ error: 'Member does not belong to your gym' }, { status: 403 })
  }

  // Target plan must exist and belong to that same member.
  const { data: planRow } = await supabase
    .from('plans')
    .select('id, member_id')
    .eq('id', planId)
    .single()

  if (!planRow) {
    return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
  }
  if (planRow.member_id !== memberId) {
    return NextResponse.json({ error: 'Plan does not belong to the specified member' }, { status: 403 })
  }

  const { error } = await supabase.from('ai_adaptation_requests').insert({
    member_id: memberId,
    gym_id: profile.gym_id,
    plan_id: planId,
    adaptation_level: adaptationLevel,
    proposal_text: proposalText,
    proposed_changes: proposedChanges ?? null,
    status: 'pending',
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await captureServerEvent({
    event: POSTHOG_EVENTS.PlanSubmittedForReview,
    distinctId: user.id,
    properties: { gym_id: profile.gym_id, plan_id: planId, member_id: memberId },
  })

  return NextResponse.json({ success: true })
}
