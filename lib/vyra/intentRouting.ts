// Phase 3B Part 7/8 — the routing decision between "stream a conversational
// answer" and "build a structured proposal the existing mutation pipeline
// already handles." Pure and product-agnostic: only Individual ever calls
// this (Gym never classifies intent at all — it has no mutation capability
// to route toward, so it always takes the streamed-conversation path by
// construction, never by checking this function).
//
// Gemini's JSON mode cannot be safely streamed — partial JSON is
// unparseable, and a proposal must never reach the client as partial JSON
// (Part 9). So anything that MIGHT produce a proposal, a durable-memory
// write, or a fixed "I can't do that" explanation stays on the existing
// single-shot classification path (`interpretVyraMessage`, unchanged);
// everything else streams.

export type VyraResponseMode = 'stream' | 'structured'

const STRUCTURED_INTENTS = new Set([
  'workout_modification',
  'nutrition_modification',
  'durable_preference',
  'unsupported',
  'safety_escalation',
])

export function resolveResponseMode(intent: string): VyraResponseMode {
  return STRUCTURED_INTENTS.has(intent) ? 'structured' : 'stream'
}
