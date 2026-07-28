import type {
  VyraWorkoutProposal, VyraNutritionProposal, VyraMealProposal,
  VyraRecurringConstraintProposal, VyraRejectedProposal, VyraMemoryProposal,
} from './types'

// Phase 3B — the ONE shared VYRA streaming protocol. Deliberately isomorphic
// (no server-only imports — no lib/gemini.ts, no Supabase client) so both
// server routes and 'use client' chat widgets can import this module
// directly. NDJSON (one JSON object per line) over the existing
// ReadableStream<Uint8Array> Response pattern this codebase already used for
// Gym's pre-3B raw-text streaming — simpler to produce/parse than SSE
// framing, and survives arbitrary network chunk boundaries when parsed with
// a carry-over buffer (see parseVyraStreamChunk).
//
// Every response path (streamed conversational text, a structured proposal,
// the safety-escalation canned reply) speaks this same protocol: zero or
// more `text_delta` frames carrying the assistant's visible text, then
// optionally one `proposal` frame carrying an already-built, already-
// validated proposal as a single atomic value (never assembled from
// deltas — Phase 3A/3B Part 9: partial proposal JSON must never reach the
// client), then exactly one terminal `done` (clean) or `error` frame.

export type VyraStreamEvent =
  | { type: 'text_delta'; text: string }
  | {
      type: 'proposal'
      intent: string
      message: string
      planId: string | null
      /** Phase 3D — set only when a plan-mutation proposal is populated below; the controlled-action idempotency key. */
      actionId?: string | null
      workoutProposal?: VyraWorkoutProposal | null
      nutritionProposal?: VyraNutritionProposal | VyraRejectedProposal | null
      mealProposal?: VyraMealProposal | VyraRejectedProposal | null
      recurringConstraintProposal?: VyraRecurringConstraintProposal | VyraRejectedProposal | null
      memoryProposal?: VyraMemoryProposal | null
    }
  | { type: 'done' }
  | { type: 'error'; message: string; retryable: boolean }

export function encodeVyraStreamEvent(event: VyraStreamEvent): string {
  return JSON.stringify(event) + '\n'
}

function isVyraStreamEvent(value: unknown): value is VyraStreamEvent {
  return !!value && typeof value === 'object' && typeof (value as { type?: unknown }).type === 'string'
}

export interface VyraStreamParseResult {
  events: VyraStreamEvent[]
  /** Trailing partial line, not yet terminated by '\n' — carry into the next chunk. */
  remainder: string
}

/** Pure, chunk-boundary-safe NDJSON parser. `carry` is the previous call's
 *  `remainder`; a line that fails to parse as JSON (a truncated frame split
 *  across chunks in an unexpected place, or genuine corruption) is skipped
 *  defensively rather than corrupting the rest of the stream. */
export function parseVyraStreamChunk(carry: string, chunk: string): VyraStreamParseResult {
  const combined = carry + chunk
  const lines = combined.split('\n')
  const remainder = lines.pop() ?? ''
  const events: VyraStreamEvent[] = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const parsed = JSON.parse(trimmed)
      if (isVyraStreamEvent(parsed)) events.push(parsed)
    } catch {
      // Malformed line — skip it, keep parsing subsequent lines.
    }
  }
  return { events, remainder }
}

// ============================================================
// Server: the one shared streaming primitive (Part 6/11)
// ============================================================

/** Turns an AsyncGenerator of protocol events into a framed
 *  ReadableStream<Uint8Array> Response body. Accumulates every `text_delta`
 *  into `fullText` and invokes `onComplete(fullText)` exactly once, and ONLY
 *  on a clean (error-free) completion — a partial/failed generation is never
 *  persisted (Part 17/20/21: no partial text is ever saved as if it were a
 *  successful, complete answer). If the generator throws OR yields an
 *  `error` event itself, that error frame is forwarded to the client and no
 *  further events are read. */
export function ndjsonStreamFromEvents(
  generator: AsyncGenerator<VyraStreamEvent>,
  onComplete?: (fullText: string) => void | Promise<void>,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let fullText = ''
      let erroredOut = false
      try {
        for await (const event of generator) {
          if (event.type === 'text_delta') fullText += event.text
          controller.enqueue(encoder.encode(encodeVyraStreamEvent(event)))
          if (event.type === 'error') { erroredOut = true; break }
        }
      } catch (err) {
        erroredOut = true
        const message = err instanceof Error ? err.message : 'Something went wrong.'
        controller.enqueue(encoder.encode(encodeVyraStreamEvent({ type: 'error', message, retryable: true })))
      }
      if (!erroredOut) {
        controller.enqueue(encoder.encode(encodeVyraStreamEvent({ type: 'done' })))
        if (onComplete) await onComplete(fullText)
      }
      controller.close()
    },
  })
}

// ============================================================
// Client: the one shared stream reader (Part 12)
// ============================================================

/** One shared AsyncGenerator<VyraStreamEvent> reader over a fetch Response —
 *  replaces every ad hoc `reader.read()` + TextDecoder + buffer-splitting
 *  loop a chat widget would otherwise reimplement independently. */
export async function* readVyraStream(response: Response): AsyncGenerator<VyraStreamEvent> {
  if (!response.body) throw new Error('No response body')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let carry = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = decoder.decode(value, { stream: true })
      const result = parseVyraStreamChunk(carry, chunk)
      carry = result.remainder
      for (const event of result.events) yield event
    }
    // A well-formed stream's last write ends with '\n', leaving carry empty.
    // Flush defensively in case it doesn't — genuinely truncated content
    // still safely fails to parse and is skipped, never surfaced as text.
    if (carry.trim()) {
      const result = parseVyraStreamChunk('', carry + '\n')
      for (const event of result.events) yield event
    }
  } finally {
    reader.releaseLock()
  }
}

// ============================================================
// Client: stale-request guard (Part 13/16/20)
// ============================================================

export interface VyraStreamRequestGuard {
  /** Call when starting a new send — invalidates any in-flight request's id. */
  startNew(): number
  /** True only for the most recently started request id. */
  isCurrent(id: number): boolean
}

/** A monotonically increasing request id per widget instance. A stream from
 *  a superseded request (aborted-but-still-draining, or simply outraced by a
 *  newer send) can never append into a newer assistant message — every
 *  delta/proposal/done/error callback must check `isCurrent(id)` before
 *  mutating state. */
export function createStreamRequestGuard(): VyraStreamRequestGuard {
  let currentId = 0
  return {
    startNew() {
      currentId += 1
      return currentId
    },
    isCurrent(id: number) {
      return id === currentId
    },
  }
}
