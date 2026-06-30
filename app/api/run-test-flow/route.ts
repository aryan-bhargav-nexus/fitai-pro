import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

const TEST_JPEG_B64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AJQAB/9k='

export async function GET() {
  try {
    const supabase = createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const authUserId = user.id   // The real auth.users.id from the live session
    const service = createServiceClient()

    // Step 1: Find the profile by email (demo.member) and repair user_id if mismatched
    const { data: profiles } = await service
      .from('profiles')
      .select('id, user_id, email, onboarding_complete')
      .eq('email', 'demo.member@fitaipro.com')

    const memberId = authUserId

    if (profiles && profiles.length > 0) {
      const profile = profiles[0]
      if (profile.user_id !== authUserId) {
        // Repair: update profile.user_id to the current real auth user ID
        await service
          .from('profiles')
          .update({ user_id: authUserId })
          .eq('id', profile.id)
      }
    }

    // DEBUG: try inserting directly with authUserId to test FK
    const { error: fkTest } = await service.from('inbody_reports').insert({
      member_id: authUserId,
      image_url: 'https://test.com/test.jpg',
      weight_kg: null, smm_kg: null, body_fat_percentage: null,
      bmi: null, bmr_kcal: null, visceral_fat: null, inbody_score: null,
    })
    if (fkTest) {
      // FK failed — try with the profile's existing user_id instead
      const profileUserId = profiles?.[0]?.user_id
      const { error: fkTest2 } = await service.from('inbody_reports').insert({
        member_id: profileUserId,
        image_url: 'https://test.com/test.jpg',
        weight_kg: null, smm_kg: null, body_fat_percentage: null,
        bmi: null, bmr_kcal: null, visceral_fat: null, inbody_score: null,
      })
      return NextResponse.json({
        debug: 'FK_TEST',
        authUserIdFails: fkTest.message,
        profileUserIdWorks: !fkTest2,
        profileUserIdError: fkTest2?.message,
        profileUserId,
      })
    }
    // FK worked with authUserId — delete the test row and continue
    await service.from('inbody_reports').delete().eq('member_id', authUserId).eq('image_url', 'https://test.com/test.jpg')

    // Step 2: Update profile with onboarding data
    await service.from('profiles').update({
      primary_goal: 'fat_loss',
      training_experience: 'intermediate',
      days_available: 4,
      age: 51,
      gender: 'female',
      injury_history: null,
      medical_considerations: null,
      onboarding_complete: false,
    }).eq('user_id', memberId)

    // Step 3: Upload test image
    const imgBuffer = Buffer.from(TEST_JPEG_B64, 'base64')
    const filePath = `inbody/${memberId}-test-${Date.now()}.jpg`
    const { error: uploadErr } = await service.storage
      .from('inbody-images')
      .upload(filePath, imgBuffer, { contentType: 'image/jpeg', upsert: true })
    if (uploadErr) return NextResponse.json({ error: 'Upload failed: ' + uploadErr.message }, { status: 500 })

    const { data: { publicUrl } } = service.storage.from('inbody-images').getPublicUrl(filePath)

    // Step 4: Extract InBody (Gemini may fail — fallback kicks in)
    const extractRes = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/extract-inbody`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl: publicUrl, memberId }),
    })
    const extractData = await extractRes.json()
    if (!extractRes.ok) return NextResponse.json({ error: 'Extract failed', detail: extractData }, { status: 500 })

    // Step 5: Generate plans (Gemini may fail — fallback kicks in)
    const genRes = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/generate-plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId }),
    })
    const genData = await genRes.json()
    if (!genRes.ok) return NextResponse.json({ error: 'Generate failed', detail: genData }, { status: 500 })

    return NextResponse.json({ success: true, message: 'Pipeline complete! Redirecting to dashboard.' })
  } catch (err) {
    console.error('[run-test-flow]', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
}
