import type { SupabaseClient } from '@supabase/supabase-js'
import { getAttendanceStats } from './attendance'
import { getOrComputeScore } from './score'
import { firstNameOnly } from '@/lib/privacy/minimize'

// Level 3 blocked keywords — AI refuses to make plan changes when these appear
export const BLOCKED_KEYWORDS = [
  'injury', 'injured', 'pain', 'broken', 'fracture', 'sprain', 'surgery',
  'medication', 'prescription', 'pregnant', 'pregnancy', 'cancer',
  'heart condition', 'diabetes', 'disabled', 'disability',
]

export function detectLevel3(message: string): boolean {
  const lower = message.toLowerCase()
  return BLOCKED_KEYWORDS.some(kw => lower.includes(kw))
}

export async function buildMemberContext(
  supabase: SupabaseClient,
  profileId: string,
): Promise<string> {
  const [profileRes, inbodyRes, plansRes, attendanceStats, score, snapshotRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', profileId).single(),
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).single(),
    supabase.from('plans').select('trainer_assessment, workout_plan, nutrition_plan').eq('member_id', profileId).eq('is_current', true).maybeSingle(),
    getAttendanceStats(supabase, profileId),
    getOrComputeScore(supabase, profileId).catch(() => null),
    supabase.from('vytal_memory_snapshots').select('snapshot_text, generated_at').eq('member_id', profileId).order('generated_at', { ascending: false }).limit(1).single(),
  ])

  const profile = profileRes.data
  const inbody = inbodyRes.data
  const plans = plansRes.data
  const snapshot = snapshotRes.data

  const allergens = [
    ...(Array.isArray(profile?.allergens) ? profile.allergens : []),
    ...(profile?.other_allergens ? [profile.other_allergens] : []),
  ]

  return `
MEMBER PROFILE:
- Name: ${firstNameOnly(profile?.name)} | Age: ${profile?.age || '?'} | Gender: ${profile?.gender || '?'}
- Goal: ${profile?.primary_goal || '?'} | Experience: ${profile?.training_experience || '?'} | Days/week: ${profile?.days_available || '?'}
- Diet: ${profile?.dietary_preference || 'not specified'} | Allergens: ${allergens.length ? allergens.join(', ') : 'none'}
- Injuries: ${profile?.injury_history || 'None'} | Medical: ${profile?.medical_considerations || 'None'}
- Sport: ${profile?.sport || 'N/A'} | Target: ${profile?.target_goal || 'N/A'}

BODY COMPOSITION DATA:
- Weight: ${inbody?.weight_kg || '?'} kg | Body Fat: ${inbody?.body_fat_percentage || '?'}%
- Muscle Mass: ${inbody?.smm_kg || '?'} kg | BMI: ${inbody?.bmi || '?'}
- BMR: ${inbody?.bmr_kcal || '?'} kcal | Visceral Fat: ${inbody?.visceral_fat || '?'}
- BCA Score: ${inbody?.inbody_score || '?'} | Scan date: ${inbody?.created_at ? new Date(inbody.created_at).toLocaleDateString('en-GB') : '?'}

ATTENDANCE (last 30 days):
- Check-ins: ${attendanceStats.totalCheckins} | Recent dates: ${attendanceStats.checkinDates.slice(0, 7).join(', ') || 'none'}

VYTAL SCORE: ${score?.total ?? '?'}/100 (Attendance: ${score?.attendance ?? '?'}, Progress: ${score?.progress ?? '?'})

CURRENT PLANS (summary):
Assessment: ${plans?.trainer_assessment?.substring(0, 600) || 'Not generated yet'}
Workout: ${plans?.workout_plan?.substring(0, 400) || 'Not generated yet'}
Nutrition: ${plans?.nutrition_plan?.substring(0, 400) || 'Not generated yet'}
${snapshot ? `\nVYTAL MEMORY SNAPSHOT (${new Date(snapshot.generated_at as string).toLocaleDateString('en-GB')}):\n${(snapshot.snapshot_text as string).substring(0, 500)}` : ''}
`.trim()
}

export async function generateMemorySnapshot(
  supabase: SupabaseClient,
  profileId: string,
  snapshotText: string,
): Promise<void> {
  await supabase.from('vytal_memory_snapshots').insert({
    member_id: profileId,
    snapshot_text: snapshotText,
    generated_at: new Date().toISOString(),
  })
}
