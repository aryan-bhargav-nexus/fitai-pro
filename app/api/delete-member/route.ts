import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { safeErrorResponse } from '@/lib/api/safeError'
import { checkRateLimit } from '@/lib/rate-limit'
import { captureServerEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

export async function POST(req: NextRequest) {
  try {
    const { profileId } = await req.json()
    if (!profileId) {
      return NextResponse.json({ error: 'profileId is required' }, { status: 400 })
    }

    // Authenticate — prefer an explicit Bearer token from the browser client
    // (freshly refreshed) so a momentarily-stale cookie can't cause a 401.
    const authHeader = req.headers.get('authorization') || ''
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : null
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = bearer
      ? await userSupabase.auth.getUser(bearer)
      : await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Throttle deletions: 60/user/hour.
    if (!(await checkRateLimit(`delete-member:${requestingUser.id}`, 60, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const supabase = createServiceClient()

    const { data: requester } = await supabase
      .from('profiles')
      .select('role, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()

    if (!requester || !['gym_owner', 'super_admin'].includes(requester.role)) {
      return NextResponse.json({ error: 'Only gym owners and admins can remove members' }, { status: 403 })
    }

    const { data: member } = await supabase
      .from('profiles')
      .select('id, user_id, gym_id, role')
      .eq('id', profileId)
      .single()

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    const isSuperAdmin = requester.role === 'super_admin'

    // Never allow deleting a super admin through this route.
    if (member.role === 'super_admin') {
      return NextResponse.json({ error: 'Cannot delete a super admin account' }, { status: 403 })
    }
    // Only a super admin may remove a gym owner (which cascades their gym).
    if (member.role === 'gym_owner' && !isSuperAdmin) {
      return NextResponse.json({ error: 'Only a super admin can remove a gym owner' }, { status: 403 })
    }
    // A gym owner may only remove trainers/members of their own gym — applies
    // to every remaining target role (trainer, member), not just 'member'.
    if (!isSuperAdmin && member.gym_id !== requester.gym_id) {
      return NextResponse.json({ error: 'You can only remove accounts in your own gym' }, { status: 403 })
    }

    // Helper: wipe a single account's dependent data + profile + auth user.
    // Returns the count of BCA source files that could not be removed from
    // Storage, so the caller can surface a real warning rather than a bare
    // "success" if cleanup was materially incomplete.
    const purgeAccount = async (id: string, userId: string | null): Promise<{ storageFailures: number; authDeleteFailed: boolean }> => {
      // Storage cleanup runs BEFORE the relational inbody_reports rows are
      // deleted, deliberately: the row is what tells us which Storage paths
      // exist, so reading it first (and only deleting the row after) means a
      // failed/retried call always still has something to read the paths
      // from, rather than the reference being gone the moment the row is.
      const { data: reports } = await supabase.from('inbody_reports').select('image_url').eq('member_id', id)
      const paths = (reports || [])
        .map(r => r.image_url as string)
        // Belt-and-suspenders: the member_id filter above already guarantees
        // these rows (and therefore these paths) belong only to this member —
        // this just rejects anything malformed rather than passing it to Storage.
        .filter(p => typeof p === 'string' && p.startsWith('inbody/'))

      let storageFailures = 0
      if (paths.length > 0) {
        const { error: storageError } = await supabase.storage.from('inbody-images').remove(paths)
        if (storageError) {
          storageFailures = paths.length
          await logError('delete-member:storage', storageError.message, {
            severity: 'warning',
            context: { memberId: id, fileCount: paths.length },
          })
        }
      }

      // These three are best-effort dependent-row cleanup: if one fails we log
      // it and continue, since re-running this purge later is idempotent
      // (deleting already-deleted rows is a no-op) — but the profile delete
      // below is not best-effort, because a member with dependent rows gone
      // but a profile still present would look "half deleted" to the rest of
      // the app, so its failure aborts the whole request instead of silently
      // returning success.
      const { error: chatError } = await supabase.from('chat_messages').delete().eq('member_id', id)
      if (chatError) {
        await logError('delete-member:chat_messages', chatError.message, { severity: 'warning', context: { memberId: id } })
      }
      const { error: plansError } = await supabase.from('plans').delete().eq('member_id', id)
      if (plansError) {
        await logError('delete-member:plans', plansError.message, { severity: 'warning', context: { memberId: id } })
      }
      const { error: reportsError } = await supabase.from('inbody_reports').delete().eq('member_id', id)
      if (reportsError) {
        await logError('delete-member:inbody_reports', reportsError.message, { severity: 'warning', context: { memberId: id } })
      }

      const { error: profileError } = await supabase.from('profiles').delete().eq('id', id)
      if (profileError) {
        await logError('delete-member:profile', profileError.message, { severity: 'critical', context: { memberId: id } })
        throw new Error(`Failed to delete profile ${id}: ${profileError.message}`)
      }

      let authDeleteFailed = false
      if (userId) {
        const { error: authError } = await supabase.auth.admin.deleteUser(userId)
        if (authError) {
          authDeleteFailed = true
          await logError('delete-member:auth-user', authError.message, {
            severity: 'critical',
            context: { memberId: id, userId },
          })
        }
      }

      return { storageFailures, authDeleteFailed }
    }

    let totalStorageFailures = 0
    let anyAuthDeleteFailed = false

    // Removing a gym owner also removes their gym and every member in it,
    // otherwise those members would be orphaned with no owner.
    if (member.role === 'gym_owner' && member.gym_id) {
      const { data: gymMembers } = await supabase
        .from('profiles')
        .select('id, user_id')
        .eq('gym_id', member.gym_id)
        .neq('id', profileId)
      for (const gm of gymMembers || []) {
        const result = await purgeAccount(gm.id, gm.user_id)
        totalStorageFailures += result.storageFailures
        anyAuthDeleteFailed = anyAuthDeleteFailed || result.authDeleteFailed
      }
      const { error: gymError } = await supabase.from('gyms').delete().eq('id', member.gym_id)
      if (gymError) {
        await logError('delete-member:gym', gymError.message, { severity: 'critical', context: { gymId: member.gym_id } })
      }
    }

    // Finally remove the target account itself.
    const targetResult = await purgeAccount(member.id, member.user_id)
    totalStorageFailures += targetResult.storageFailures
    anyAuthDeleteFailed = anyAuthDeleteFailed || targetResult.authDeleteFailed

    if (member.role === 'member') {
      await captureServerEvent({
        event: POSTHOG_EVENTS.MemberArchived,
        distinctId: requestingUser.id,
        properties: { gym_id: member.gym_id, member_id: member.id },
      })
    }

    const warnings: string[] = []
    if (totalStorageFailures > 0) {
      warnings.push(`${totalStorageFailures} uploaded file(s) could not be removed from storage and may need manual cleanup.`)
    }
    if (anyAuthDeleteFailed) {
      warnings.push('The account was removed but its login could not be revoked and may need manual cleanup in Supabase Auth.')
    }

    return NextResponse.json({
      success: true,
      // Explicit rather than a silent bare "success" — don't claim deletion
      // succeeded cleanly if storage/auth cleanup materially failed. Already
      // logged via error_logs either way.
      storageWarning: warnings.length > 0 ? warnings.join(' ') : undefined,
    })
  } catch (err) {
    return safeErrorResponse('delete-member', err, "Couldn't remove this account. Please try again.")
  }
}
