import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { extractInBodyFromImage } from '@/lib/gemini'
import { logError } from '@/lib/error-logger'

export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { imageUrl, memberId } = await req.json()

    if (!imageUrl || !memberId) {
      return NextResponse.json({ error: 'imageUrl and memberId are required' }, { status: 400 })
    }

    if (requestingUser.id !== memberId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) {
      return NextResponse.json({ error: 'Failed to fetch image from storage' }, { status: 400 })
    }

    const imageBuffer = await imageResponse.arrayBuffer()
    const imageBase64 = Buffer.from(imageBuffer).toString('base64')
    const contentType = imageResponse.headers.get('content-type') || 'image/jpeg'

    // Attempt AI extraction — fall back to nulls so the flow never blocks the client
    let metrics: Record<string, number | null> = {
      weight_kg: null, smm_kg: null, body_fat_percentage: null,
      bmi: null, bmr_kcal: null, visceral_fat: null, inbody_score: null,
    }
    try {
      metrics = await extractInBodyFromImage(imageBase64, contentType)
    } catch (aiErr) {
      await logError('extract-inbody:gemini', aiErr, { severity: 'warning', context: { memberId } })
    }

    const supabase = createServiceClient()

    // DB foreign keys reference profiles.id, so resolve it from the auth user id
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', memberId)
      .single()
    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profile not found for this member' }, { status: 404 })
    }

    const { data, error } = await supabase
      .from('inbody_reports')
      .insert({
        member_id: profile.id,
        image_url: imageUrl,
        weight_kg: metrics.weight_kg,
        smm_kg: metrics.smm_kg,
        body_fat_percentage: metrics.body_fat_percentage,
        bmi: metrics.bmi,
        bmr_kcal: metrics.bmr_kcal,
        visceral_fat: metrics.visceral_fat,
        inbody_score: metrics.inbody_score,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: 'Failed to save InBody data: ' + error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, inbody: data })
  } catch (err) {
    await logError('extract-inbody', err, { severity: 'error' })
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
