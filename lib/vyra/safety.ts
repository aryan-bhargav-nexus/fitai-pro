// Phase 3A Part 14 — one shared safety-escalation detector. Previously
// Individual (`detectSafetyEscalation` in lib/individual/vyraIntent.ts) and
// Gym (`detectLevel3` in lib/services/memory.ts) each ran a DIFFERENT,
// independently-maintained keyword list. This merges both into one superset
// list (union, deduplicated) — strictly more coverage than either product
// had alone, never less.
//
// Detection logic is shared; response STRATEGY stays per-product and is
// decided at each call site, not here:
//   - Individual: on a hit, short-circuits classification and returns a
//     fixed, careful de-escalation reply inside the normal chat flow (the
//     conversation continues).
//   - Gym: on a hit, the route hard-blocks the request with HTTP 422 before
//     any model call.
// Neither product's external response contract changes in this phase — only
// the detection list they both check against is unified.
//
// Phase 0.5 Section 9 / Design Rule 11: Human Oversight defers categorically,
// never statistically — this keyword pre-check runs BEFORE the model is
// asked to do anything, and its result is authoritative, not merely advisory.
export const SAFETY_KEYWORDS = [
  // Individual's original list (lib/individual/vyraIntent.ts)
  'pain', 'hurt', 'hurts', 'sharp pain', 'injury', 'injured', 'pulled', 'strain', 'sprain', 'tear', 'torn',
  'numb', 'numbness', 'tingling', 'dizzy', 'dizziness', 'chest pain', "can't breathe", 'cant breathe',
  'fainted', 'faint', 'pregnant', 'pregnancy', 'diagnosed', 'diagnosis', 'medication', 'prescription',
  'surgery', 'doctor said', 'eating disorder', 'binge', 'bingeing', 'binging', 'purge', 'purging',
  'not eating', 'starving myself',
  // Gym's original list (lib/services/memory.ts), union'd in — only the
  // terms not already covered above are new additions.
  'broken', 'fracture', 'cancer', 'heart condition', 'diabetes', 'disabled', 'disability',
]

export function detectSafetyEscalation(message: string): boolean {
  const lower = message.toLowerCase()
  return SAFETY_KEYWORDS.some(kw => lower.includes(kw))
}
