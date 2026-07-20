import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getMyProfileContexts, setLastUsedContext } from '@/lib/identity/multiProduct'
import { productContextForAudience } from '@/lib/product-context'

// Vytal — Phase 6.6 Part 9/10/11. Records which product context a person
// picked (for direct routing on their next login) — but this route is
// NEVER itself an authorization decision. It only ever accepts a
// `profileId` that shows up in the caller's OWN server-resolved context
// list (getMyProfileContexts, scoped to auth.uid()) — a manipulated
// profileId belonging to someone else, or a context this identity doesn't
// actually own, is rejected before anything is written (Phase 6.6 Part 10:
// "never trust ?context=gym as authorization").
export async function POST(req: NextRequest) {
  const userSupabase = createClient()
  const { data: { user } } = await userSupabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const profileId = body?.profileId
  if (!profileId || typeof profileId !== 'string') {
    return NextResponse.json({ error: 'profileId is required' }, { status: 400 })
  }

  const supabase = createServiceClient()
  const contexts = await getMyProfileContexts(supabase)
  const match = contexts.find(c => c.id === profileId)
  if (!match) {
    return NextResponse.json({ error: 'That context does not belong to your account.' }, { status: 403 })
  }

  await setLastUsedContext(supabase, user.id, productContextForAudience(match.audience))
  return NextResponse.json({ success: true })
}
