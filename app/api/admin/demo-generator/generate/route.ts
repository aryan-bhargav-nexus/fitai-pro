import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requireSuperAdmin } from '@/lib/admin/requireSuperAdmin'
import { logError } from '@/lib/error-logger'
import { generateMemberBatch } from '@/lib/demo/generator/orchestrator'
import { MEMBER_CATEGORIES, type MemberCategory } from '@/lib/demo/generator/populationModel'

// Developer/Admin only (Demo Gym Generator). Generates ONE batch of members
// per call — the brief's own batching strategy ("batch 10-20, commit,
// continue, display progress, support cancellation") is implemented
// client-side: the UI calls this route repeatedly with increasing
// startIndex until it has generated the requested total, updating its
// progress bar after each response and stopping early if the developer
// cancels. This keeps each individual request well inside Vercel's
// maxDuration and means a cancelled/interrupted run has already committed
// every batch completed so far — nothing is lost or rolled back.
export const maxDuration = 300

// Hard per-call cap, independent of whatever batchSize the client asks
// for — defends the route itself against a misbehaving/compromised client
// requesting one giant batch that would blow past maxDuration or spike
// Gemini concurrency, regardless of what the UI's own slider allows.
const MAX_BATCH_SIZE = 25

export async function POST(req: NextRequest) {
  const caller = await requireSuperAdmin()
  if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json().catch(() => null) as {
    gymId?: string
    seed?: string
    startIndex?: number
    count?: number
    historyDays?: number
    useAI?: boolean
    scansPerMemberMax?: number
    forceCategory?: string
    emailDomain?: string
  } | null

  if (!body?.gymId || !body.seed || typeof body.startIndex !== 'number' || typeof body.count !== 'number') {
    return NextResponse.json({ error: 'gymId, seed, startIndex and count are required' }, { status: 400 })
  }
  if (body.count < 1 || body.count > MAX_BATCH_SIZE) {
    return NextResponse.json({ error: `count must be between 1 and ${MAX_BATCH_SIZE} — call this route repeatedly for larger populations` }, { status: 400 })
  }
  const historyDays = body.historyDays === 60 || body.historyDays === 90 ? body.historyDays : 30
  const forceCategory = body.forceCategory && (MEMBER_CATEGORIES as readonly string[]).includes(body.forceCategory)
    ? (body.forceCategory as MemberCategory)
    : undefined

  const supabase = createServiceClient()

  const { data: gym, error: gymErr } = await supabase.from('gyms').select('id').eq('id', body.gymId).maybeSingle()
  if (gymErr || !gym) return NextResponse.json({ error: 'Target gym not found' }, { status: 404 })

  try {
    const result = await generateMemberBatch(supabase, body.seed, body.startIndex, body.count, {
      gymId: body.gymId,
      historyDays: historyDays as 30 | 60 | 90,
      emailDomain: body.emailDomain?.trim() || 'demo-gen.vytal.test',
      useAI: body.useAI === true,
      scansPerMemberMax: Math.min(5, Math.max(1, body.scansPerMemberMax ?? 3)),
      forceCategory,
    })
    return NextResponse.json(result)
  } catch (err) {
    await logError('demo-generator:generate-batch', err, { severity: 'error', context: { gymId: body.gymId, startIndex: body.startIndex, count: body.count } })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Batch generation failed' }, { status: 500 })
  }
}
