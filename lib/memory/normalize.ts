import type { MemoryKeyDefinition } from './registry'

// Deterministic, category-specific normalization (Part 17). No AI semantic
// normalization — casing/whitespace/array-order equivalence only.

export interface NormalizedMemoryValue {
  value: string
  normalizedValue: string
}

export function normalizeMemoryValue(def: MemoryKeyDefinition, rawValue: string | string[]): NormalizedMemoryValue {
  if (def.sourceType === 'profile') {
    if (def.memoryKey === 'training_availability') {
      const n = String(rawValue).trim()
      return { value: `${n} days per week`, normalizedValue: n }
    }
    if (def.memoryKey === 'equipment_availability') {
      const arr = Array.isArray(rawValue) ? rawValue : [rawValue]
      const cleaned = arr.map(s => s.trim()).filter(Boolean)
      const normalized = [...cleaned].map(s => s.toLowerCase()).sort().join(',')
      return { value: cleaned.join(', '), normalizedValue: normalized }
    }
    const v = String(rawValue).trim()
    return { value: v, normalizedValue: v.toLowerCase().replace(/[\s_-]+/g, ' ').trim() }
  }

  // Pattern memories: a constant, canonical label per key — there is only
  // ever one meaningful "value" for a given pattern key, so normalization
  // is already trivial/stable. The registry's description is the durable
  // knowledge statement itself.
  return { value: def.description, normalizedValue: def.memoryKey }
}
