import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getTrainerIntelligenceFeed } from '@/lib/services/trainerIntelligence'
import { safeErrorResponse } from '@/lib/api/safeError'
import type { FeedFilters } from '@/lib/intelligence/types'
import type { PriorityLevel } from '@/lib/intelligence/config'
import { isKnownSignalType } from '@/lib/signals/types'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

const PRIORITY_LEVELS: PriorityLevel[] = ['urgent', 'high', 'medium', 'low', 'positive']
const WORKFLOW_STATUSES = ['unreviewed', 'acknowledged', 'actioned', 'dismissed'] as const

// Server-side aggregated, gym-scoped, role-authorized. gym_id is always
// resolved from the caller's own profile — never accepted from the client.
export async function GET(req: NextRequest) {
  try {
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

    if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) {
      return NextResponse.json({ error: 'Only gym staff can view the intelligence feed' }, { status: 403 })
    }
    if (!profile.gym_id) {
      return NextResponse.json({ attention: [], positive: [], summary: { needsAttention: 0, highPriority: 0, unreviewed: 0, positiveProgress: 0 }, total: 0 })
    }

    const url = new URL(req.url)
    const priority = url.searchParams.get('priority')
    const signalType = url.searchParams.get('signalType')
    const workflowStatus = url.searchParams.get('workflowStatus')
    const search = url.searchParams.get('search')
    const limitParam = url.searchParams.get('limit')
    const offsetParam = url.searchParams.get('offset')

    const filters: FeedFilters = {}
    if (priority && (PRIORITY_LEVELS as string[]).includes(priority)) filters.priority = priority as PriorityLevel
    if (signalType && isKnownSignalType(signalType)) filters.signalType = signalType
    if (workflowStatus && (WORKFLOW_STATUSES as readonly string[]).includes(workflowStatus)) {
      filters.workflowStatus = workflowStatus as FeedFilters['workflowStatus']
    }
    if (search) filters.search = search
    if (limitParam) {
      const n = Number(limitParam)
      if (Number.isFinite(n) && n > 0 && n <= 200) filters.limit = n
    }
    if (offsetParam) {
      const n = Number(offsetParam)
      if (Number.isFinite(n) && n >= 0) filters.offset = n
    }

    const feed = await getTrainerIntelligenceFeed(supabase, profile.gym_id, profile as { id: string; role: 'gym_owner' | 'trainer'; gym_id: string }, filters)
    return NextResponse.json(feed)
  } catch (err) {
    return safeErrorResponse('intelligence:feed', err, "Couldn't load the intelligence feed. Please try again.")
  }
}
