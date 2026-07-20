import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getWalkthroughState, setWalkthroughSeen } from '@/lib/individual/walkthroughState'

// Phase 5 Part 11 — the read/write endpoint for both walkthroughs' state.
// One route for both types (pwa/product) since the shape and auth rules are
// identical; the underlying column differs (see walkthroughState.ts).
async function resolveProfileId(): Promise<string | null> {
  const userSupabase = createClient()
  const { data: { user } } = await userSupabase.auth.getUser()
  if (!user) return null
  const supabase = createServiceClient()
  const { data: profile } = await supabase.from('profiles').select('id, audience').eq('user_id', user.id).eq('audience', 'individual').single()
  if (!profile || profile.audience !== 'individual') return null
  return profile.id
}

export async function GET() {
  const profileId = await resolveProfileId()
  if (!profileId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const supabase = createServiceClient()
  const state = await getWalkthroughState(supabase, profileId)
  return NextResponse.json(state)
}

const BODY = z.object({
  type: z.enum(['pwa', 'product']),
  seen: z.boolean(),
})

export async function POST(req: NextRequest) {
  const profileId = await resolveProfileId()
  if (!profileId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = BODY.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  const supabase = createServiceClient()
  const result = await setWalkthroughSeen(supabase, profileId, parsed.data.type, parsed.data.seen)
  // Always 200: a failed DB write here (e.g. the migration isn't applied
  // yet) must never surface as an error to the client — the walkthrough
  // still dismisses via the caller's localStorage fallback either way.
  return NextResponse.json({ ok: result.ok })
}
