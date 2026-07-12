import { normalizeMemoryValue } from '../normalize'
import { SIGNAL_TYPE_TO_MEMORY_DEFINITION } from '../registry'
import type { MemoryCandidate } from '../types'

export interface ActiveSignalForMemory {
  id: string
  member_id: string
  gym_id: string | null
  signal_type: string
  severity: string
  last_detected_at: string
}

// Only ACTIVE signals are ever passed in by the caller. Phase 3 signals
// already require >=2 corroborating observations before becoming active
// (STREAK_MIN_POOR_COUNT / equivalent), so "sufficient evidence" (Part 14)
// is inherited for free — no separate threshold is reinvented here.
export function generateSignalMemoryCandidates(signals: ActiveSignalForMemory[]): MemoryCandidate[] {
  const candidates: MemoryCandidate[] = []
  for (const signal of signals) {
    const def = SIGNAL_TYPE_TO_MEMORY_DEFINITION[signal.signal_type]
    if (!def) continue // not one of the 6 signal types mapped into Memory

    const { value, normalizedValue } = normalizeMemoryValue(def, def.memoryKey)
    candidates.push({
      memberId: signal.member_id,
      gymId: signal.gym_id,
      memoryType: def.memoryType,
      memoryKey: def.memoryKey,
      value,
      normalizedValue,
      sourceType: 'member_signal',
      sourceId: signal.id,
      evidenceType: 'active_signal',
      observedValue: signal.severity,
      observedAt: signal.last_detected_at,
    })
  }
  return candidates
}
