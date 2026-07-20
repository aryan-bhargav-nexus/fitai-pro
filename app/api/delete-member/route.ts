import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { createClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'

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
    const purgeAccount = async (id: string, userId: string | null): Promise<{ storageFailures: number }> => {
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

      await supabase.from('chat_messages').delete().eq('member_id', id)
      await supabase.from('plans').delete().eq('member_id', id)
      await supabase.from('inbody_reports').delete().eq('member_id', id)
      await supabase.from('profiles').delete().eq('id', id)
      if (userId) await supabase.auth.admin.deleteUser(userId)

      return { storageFailures }
    }

    let totalStorageFailures = 0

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
      }
      await supabase.from('gyms').delete().eq('id', member.gym_id)
    }

    // Finally remove the target account itself.
    const targetResult = await purgeAccount(member.id, member.user_id)
    totalStorageFailures += targetResult.storageFailures

    return NextResponse.json({
      success: true,
      // Explicit rather than a silent bare "success" — Part 13's own
      // requirement: don't claim deletion succeeded if storage cleanup
      // materially failed. Already logged via error_logs either way.
      storageWarning: totalStorageFailures > 0
        ? `${totalStorageFailures} uploaded file(s) could not be removed from storage and may need manual cleanup.`
        : undefined,
    })
  } catch (err) {
    await logError('delete-member', err, { severity: 'error' })
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
