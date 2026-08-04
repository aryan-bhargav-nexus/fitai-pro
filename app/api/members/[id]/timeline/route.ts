import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchCallerProfile, assertCanAccessMember } from '@/lib/services/permissions'
import { EVENT_REGISTRY } from '@/lib/events/registry'
import type { MemberEventType } from '@/lib/events/types'
import { safeErrorResponse } from '@/lib/api/safeError'

const MAX_TIMELINE_ROWS = 100

// Vytal OS Milestone 9 (§9) — Member Workspace Timeline. `member_events` is
// a real, actively-populated audit table (per-event emitMemberEvent() call
// sites across plans/attendance/checkins/signals) that today only has one
// read path (lib/services/dataExport.ts's GDPR export). This is that
// table's first UI-facing read path: no schema change, no new write path,
// just a scoped read + the event registry's own static `description` text
// reused as the timeline's human-readable summary (no per-event-type UI
// copy duplicated here).
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const caller = await fetchCallerProfile(supabase, user.id)
  if (!caller || !['gym_owner', 'trainer', 'super_admin'].includes(caller.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const canAccess = await assertCanAccessMember(supabase, caller, params.id)
  if (!canAccess) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { data, error } = await supabase
      .from('member_events')
      .select('id, event_type, occurred_at, actor_type')
      .eq('member_id', params.id)
      .order('occurred_at', { ascending: false })
      .limit(MAX_TIMELINE_ROWS)

    if (error) throw error

    const events = (data || []).map(row => {
      const def = EVENT_REGISTRY[row.event_type as MemberEventType]
      return {
        id: row.id,
        eventType: row.event_type,
        domain: def?.domain ?? 'lifecycle',
        description: def?.description ?? row.event_type,
        occurredAt: row.occurred_at,
        actorType: row.actor_type,
      }
    })

    return NextResponse.json({ events })
  } catch (err) {
    return safeErrorResponse('members:timeline', err, 'Failed to load timeline', { memberId: params.id })
  }
}
