import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { safeErrorResponse } from '@/lib/api/safeError'

// Owner-only: assign a member to a trainer, or unassign them back to
// "general" (trainerId: null). Backend-only for this milestone — no
// assignment-dropdown UI ships yet; this route is what a future UI will call.
//
// gym_owner only (not trainer): matches create-member/create-trainer/
// delete-member, which all reserve account/roster-shaping actions for the
// owner. Writes via the service-role client, so
// guard_profile_privileged_columns() (supabase/trainer-assignment.sql) allows
// the assigned_trainer_id change; validate_member_trainer_assignment()
// re-checks role/gym referential integrity at the DB level regardless.
export async function POST(req: NextRequest) {
  try {
    const { memberId, trainerId } = (await req.json().catch(() => ({}))) as {
      memberId?: string
      trainerId?: string | null
    }

    if (!memberId) {
      return NextResponse.json({ error: 'memberId is required' }, { status: 400 })
    }

    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!(await checkRateLimit(`assign-trainer:${requestingUser.id}`, 120, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const supabase = createServiceClient()

    const { data: requesterProfile } = await supabase
      .from('profiles')
      .select('id, role, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()

    if (!requesterProfile || requesterProfile.role !== 'gym_owner') {
      return NextResponse.json({ error: 'Only gym owners can assign trainers' }, { status: 403 })
    }

    const { data: member } = await supabase
      .from('profiles')
      .select('id, role, gym_id')
      .eq('id', memberId)
      .single()

    if (!member || member.role !== 'member' || member.gym_id !== requesterProfile.gym_id) {
      return NextResponse.json({ error: 'Member not found in your gym' }, { status: 404 })
    }

    const newTrainerId = trainerId ?? null

    if (newTrainerId) {
      const { data: trainer } = await supabase
        .from('profiles')
        .select('id, role, gym_id')
        .eq('id', newTrainerId)
        .single()

      if (!trainer || trainer.role !== 'trainer' || trainer.gym_id !== requesterProfile.gym_id) {
        return NextResponse.json({ error: 'Trainer not found in your gym' }, { status: 404 })
      }
    }

    const { data: updated, error } = await supabase
      .from('profiles')
      .update({ assigned_trainer_id: newTrainerId })
      .eq('id', memberId)
      .select('id, assigned_trainer_id')
      .single()

    if (error) {
      return safeErrorResponse('assign-trainer:update', error, "Couldn't update this member's trainer assignment. Please try again.")
    }

    return NextResponse.json({ success: true, memberId: updated.id, assignedTrainerId: updated.assigned_trainer_id })
  } catch (err) {
    return safeErrorResponse('assign-trainer', err, "Couldn't update this member's trainer assignment. Please try again.")
  }
}
