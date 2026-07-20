import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { logError } from '@/lib/error-logger'
import { createDurableMemory, listMemory, deleteMemory } from '@/lib/individual/vyraMemory'
import { resolveVyraAccess, vyraAccessDeniedResponse } from '@/lib/individual/vyraAccess'

// VYRA memory review/confirm/delete (Phase 4 Part 9 & 14). GET lists what's
// remembered; POST creates a durable memory ONLY after the person has
// explicitly confirmed a proposal VYRA already showed them (the request
// body IS that confirmation — there is no other path that calls
// createDurableMemory); DELETE lets the person remove anything, any time.
//
// Phase 7 Part 2/3: GET and DELETE stay gated on audience alone (data
// ownership rights are preserved regardless of entitlement — a person whose
// trial/subscription has lapsed can still view and delete their own stored
// memory, per Part 3's "export/delete their data where supported"). Only
// POST (creating a NEW durable memory — an active-service write, and the
// one path a determined client could call directly to bypass /api/vyra/chat's
// own gate) requires current entitlement.

async function resolveProfile(userSupabase: ReturnType<typeof createClient>, service: ReturnType<typeof createServiceClient>) {
  const { data: { user } } = await userSupabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await service.from('profiles').select('id, audience').eq('user_id', user.id).eq('audience', 'individual').single()
  if (!profile || profile.audience !== 'individual') return null
  return profile
}

export async function GET() {
  try {
    const userSupabase = createClient()
    const service = createServiceClient()
    const profile = await resolveProfile(userSupabase, service)
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const memory = await listMemory(service, profile.id)
    return NextResponse.json({ memory })
  } catch (err) {
    await logError('vyra-memory:get', err, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

const CREATE_SCHEMA = z.object({
  memoryType: z.string().min(1).max(60),
  memoryKey: z.string().min(1).max(120),
  memoryValue: z.string().min(1).max(500),
  structuredValue: z.record(z.unknown()).nullable().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()
    const access = await resolveVyraAccess(service, user.id)
    if (!access.allowed) {
      const { body, status } = vyraAccessDeniedResponse(access)
      return NextResponse.json(body, { status })
    }
    const profile = access.profile!

    if (!(await checkRateLimit(`vyra-memory-write:${profile.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const parsed = CREATE_SCHEMA.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid memory payload.' }, { status: 400 })

    const result = await createDurableMemory(service, {
      memberId: profile.id, memoryType: parsed.data.memoryType, memoryKey: parsed.data.memoryKey,
      memoryValue: parsed.data.memoryValue, structuredValue: parsed.data.structuredValue,
    })
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('vyra-memory:post', err, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const service = createServiceClient()
    const profile = await resolveProfile(userSupabase, service)
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const memoryId = req.nextUrl.searchParams.get('id')
    if (!memoryId) return NextResponse.json({ error: 'id is required' }, { status: 400 })

    const result = await deleteMemory(service, profile.id, memoryId)
    if (!result.ok) return NextResponse.json({ error: 'Could not delete.' }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('vyra-memory:delete', err, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
