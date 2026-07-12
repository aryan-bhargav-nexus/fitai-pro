import { normalizeMemoryValue } from '../normalize'
import { PROFILE_FIELD_TO_MEMORY_DEFINITION } from '../registry'
import type { MemoryCandidate } from '../types'

export interface ProfileForMemory {
  id: string
  gym_id: string | null
  primary_goal: string | null
  days_available: number | null
  available_equipment: string[] | null
  dietary_preference: string | null
}

// Deliberately narrow: only the 4 stable, non-sensitive profile fields
// approved in the Phase 5A registry. Never injury_history, medical_
// considerations, allergens, or any other field — see Part 38 (sensitive
// data minimization) in the final report.
export function generateProfileMemoryCandidates(profile: ProfileForMemory, now: Date = new Date()): MemoryCandidate[] {
  const candidates: MemoryCandidate[] = []
  const observedAt = now.toISOString()
  const fields = profile as unknown as Record<string, unknown>

  for (const [field, def] of Object.entries(PROFILE_FIELD_TO_MEMORY_DEFINITION)) {
    const raw = fields[field]
    if (raw == null) continue
    if (Array.isArray(raw) && raw.length === 0) continue

    const { value, normalizedValue } = normalizeMemoryValue(def, raw as string | string[])
    candidates.push({
      memberId: profile.id,
      gymId: profile.gym_id,
      memoryType: def.memoryType,
      memoryKey: def.memoryKey,
      value,
      normalizedValue,
      sourceType: 'profile',
      sourceId: profile.id,
      evidenceType: 'profile_field_value',
      observedValue: Array.isArray(raw) ? raw.join(', ') : String(raw),
      observedAt,
    })
  }
  return candidates
}
