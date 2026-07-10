import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { createPlanVersion, writeMemberEvent } from '@/lib/services/plans'
import type { PlanChangeSource } from '@/lib/services/plans'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const planId = params.id
    const body = await req.json()
    const { trainer_assessment, workout_plan, nutrition_plan, change_reason } = body

    if (trainer_assessment === undefined && workout_plan === undefined && nutrition_plan === undefined) {
      return NextResponse.json({ error: 'At least one plan field is required' }, { status: 400 })
    }

    const supabase = createServiceClient()

    const { data: requesterProfile } = await supabase
      .from('profiles')
      .select('id, role, gym_id')
      .eq('user_id', requestingUser.id)
      .single()

    if (!requesterProfile || !['gym_owner', 'trainer', 'super_admin'].includes(requesterProfile.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { data: currentPlan } = await supabase
      .from('plans')
      .select('id, member_id, trainer_assessment, workout_plan, nutrition_plan')
      .eq('id', planId)
      .single()

    if (!currentPlan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
    }

    const { data: memberProfile } = await supabase
      .from('profiles')
      .select('gym_id')
      .eq('id', currentPlan.member_id)
      .single()

    if (!memberProfile) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    if (requesterProfile.role !== 'super_admin' && memberProfile.gym_id !== requesterProfile.gym_id) {
      return NextResponse.json({ error: 'Cannot edit plans for members in another gym' }, { status: 403 })
    }

    const updatedAssessment = trainer_assessment !== undefined ? trainer_assessment : currentPlan.trainer_assessment
    const updatedWorkout = workout_plan !== undefined ? workout_plan : currentPlan.workout_plan
    const updatedNutrition = nutrition_plan !== undefined ? nutrition_plan : currentPlan.nutrition_plan

    const changeSource: PlanChangeSource =
      requesterProfile.role === 'super_admin' ? 'super_admin'
      : requesterProfile.role === 'gym_owner' ? 'gym_owner'
      : 'trainer'

    await createPlanVersion(
      supabase,
      planId,
      currentPlan.member_id,
      {
        trainer_assessment: updatedAssessment,
        workout_plan: updatedWorkout,
        nutrition_plan: updatedNutrition,
      },
      changeSource,
      requesterProfile.id,
      change_reason ?? null,
    )

    const { data: updated, error: updateError } = await supabase
      .from('plans')
      .update({
        trainer_assessment: updatedAssessment,
        workout_plan: updatedWorkout,
        nutrition_plan: updatedNutrition,
      })
      .eq('id', planId)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json({ error: 'Failed to update plan: ' + updateError.message }, { status: 500 })
    }

    await writeMemberEvent(supabase, currentPlan.member_id, memberProfile.gym_id, 'plan.edited', {
      plan_id: planId,
      edited_by: requesterProfile.id,
      change_source: changeSource,
      change_reason: change_reason ?? null,
    })

    return NextResponse.json({ success: true, plan: updated })
  } catch (err) {
    console.error('[plans/edit]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 },
    )
  }
}
