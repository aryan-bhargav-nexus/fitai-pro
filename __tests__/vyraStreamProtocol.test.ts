import { describe, it, expect, vi } from 'vitest'
import {
  encodeVyraStreamEvent, parseVyraStreamChunk, ndjsonStreamFromEvents, readVyraStream,
  type VyraStreamEvent,
} from '@/lib/vyra/stream'

async function collectEvents(stream: ReadableStream<Uint8Array>): Promise<VyraStreamEvent[]> {
  const response = new Response(stream)
  const events: VyraStreamEvent[] = []
  for await (const event of readVyraStream(response)) events.push(event)
  return events
}

async function* gen(events: VyraStreamEvent[]): AsyncGenerator<VyraStreamEvent> {
  for (const e of events) yield e
}

async function* genThatThrows(events: VyraStreamEvent[], error: Error): AsyncGenerator<VyraStreamEvent> {
  for (const e of events) yield e
  throw error
}

// Phase 3B Part 4/24 — the shared NDJSON protocol: pure encode/parse tests
// first (no network, no streams), then the two primitives built on top
// (server: ndjsonStreamFromEvents, client: readVyraStream) proven together
// through a real ReadableStream/Response round trip — no model, no mocking
// beyond a hand-written AsyncGenerator standing in for a model call.

describe('parseVyraStreamChunk — pure NDJSON parser', () => {
  it('reconstructs a series of text_delta frames into the original text', () => {
    const events: VyraStreamEvent[] = [
      { type: 'text_delta', text: 'Set your feet ' },
      { type: 'text_delta', text: 'shoulder-width apart.' },
    ]
    const wire = events.map(encodeVyraStreamEvent).join('')
    const { events: parsed, remainder } = parseVyraStreamChunk('', wire)
    expect(remainder).toBe('')
    expect(parsed).toEqual(events)
    expect(parsed.map(e => (e as { text: string }).text).join('')).toBe('Set your feet shoulder-width apart.')
  })

  it('parses multiple frames delivered in a single network chunk', () => {
    const wire =
      encodeVyraStreamEvent({ type: 'text_delta', text: 'a' }) +
      encodeVyraStreamEvent({ type: 'text_delta', text: 'b' }) +
      encodeVyraStreamEvent({ type: 'done' })
    const { events } = parseVyraStreamChunk('', wire)
    expect(events).toHaveLength(3)
    expect(events[2]).toEqual({ type: 'done' })
  })

  it('parses a frame split across two network chunks', () => {
    const wire = encodeVyraStreamEvent({ type: 'text_delta', text: 'hello world' })
    const splitAt = Math.floor(wire.length / 2)
    const first = parseVyraStreamChunk('', wire.slice(0, splitAt))
    expect(first.events).toHaveLength(0)
    const second = parseVyraStreamChunk(first.remainder, wire.slice(splitAt))
    expect(second.events).toEqual([{ type: 'text_delta', text: 'hello world' }])
  })

  it('parses a frame split across three network chunks (carry accumulates correctly)', () => {
    const wire = encodeVyraStreamEvent({ type: 'text_delta', text: 'a longer piece of streamed text' })
    const third = Math.floor(wire.length / 3)
    const c1 = parseVyraStreamChunk('', wire.slice(0, third))
    const c2 = parseVyraStreamChunk(c1.remainder, wire.slice(third, third * 2))
    const c3 = parseVyraStreamChunk(c2.remainder, wire.slice(third * 2))
    expect([...c1.events, ...c2.events, ...c3.events]).toEqual([{ type: 'text_delta', text: 'a longer piece of streamed text' }])
  })

  it('skips a malformed line without corrupting frames around it', () => {
    const wire =
      encodeVyraStreamEvent({ type: 'text_delta', text: 'before' }) +
      'not valid json at all\n' +
      encodeVyraStreamEvent({ type: 'text_delta', text: 'after' })
    const { events } = parseVyraStreamChunk('', wire)
    expect(events).toEqual([{ type: 'text_delta', text: 'before' }, { type: 'text_delta', text: 'after' }])
  })

  it('ignores blank lines', () => {
    const wire = '\n\n' + encodeVyraStreamEvent({ type: 'done' }) + '\n'
    const { events } = parseVyraStreamChunk('', wire)
    expect(events).toEqual([{ type: 'done' }])
  })
})

describe('ndjsonStreamFromEvents — shared server streaming primitive', () => {
  it('done terminates cleanly with exactly one done frame, and onComplete fires once with the full concatenated text', async () => {
    const onComplete = vi.fn()
    const stream = ndjsonStreamFromEvents(gen([
      { type: 'text_delta', text: 'Hello ' },
      { type: 'text_delta', text: 'world.' },
    ]), onComplete)
    const events = await collectEvents(stream)
    expect(events).toEqual([
      { type: 'text_delta', text: 'Hello ' },
      { type: 'text_delta', text: 'world.' },
      { type: 'done' },
    ])
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('Hello world.')
  })

  it('provider failure BEFORE any text: a single error event, no text_delta ever sent, onComplete never called', async () => {
    const onComplete = vi.fn()
    const stream = ndjsonStreamFromEvents(genThatThrows([], new Error('model unavailable')), onComplete)
    const events = await collectEvents(stream)
    expect(events).toEqual([{ type: 'error', message: 'model unavailable', retryable: true }])
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('provider failure AFTER partial output: the deltas already sent, then one error event — never a fabricated "done", never persisted as a success', async () => {
    const onComplete = vi.fn()
    const stream = ndjsonStreamFromEvents(
      genThatThrows([{ type: 'text_delta', text: 'Partial answer' }], new Error('stream cut off')),
      onComplete,
    )
    const events = await collectEvents(stream)
    expect(events).toEqual([
      { type: 'text_delta', text: 'Partial answer' },
      { type: 'error', message: 'stream cut off', retryable: true },
    ])
    expect(events.some(e => e.type === 'done')).toBe(false)
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('a proposal is emitted exactly once, as one atomic frame, never assembled from or leaked into text deltas', async () => {
    const proposalEvent: VyraStreamEvent = {
      type: 'proposal',
      intent: 'workout_modification',
      message: 'Swapping bench press.',
      planId: 'plan-1',
      workoutProposal: {
        type: 'replace_exercise', day: 'Day 1', split: 'split_a',
        previous: { name: 'Bench Press', exercise_id: 'bench' },
        replacement: { name: 'DB Bench Press', exercise_id: 'db_bench' },
        reason: 'Equipment unavailable',
      },
    }
    const stream = ndjsonStreamFromEvents(gen([
      { type: 'text_delta', text: 'Swapping bench press.' },
      proposalEvent,
    ]))
    const events = await collectEvents(stream)
    const proposalEvents = events.filter(e => e.type === 'proposal')
    expect(proposalEvents).toHaveLength(1)
    expect(proposalEvents[0]).toEqual(proposalEvent)

    const deltaText = events.filter(e => e.type === 'text_delta').map(e => (e as { text: string }).text).join('')
    expect(deltaText).not.toContain('workout_modification')
    expect(deltaText).not.toContain('exercise_id')
    expect(deltaText).not.toContain('{')
  })
})

describe('readVyraStream — client reader, full encode -> stream -> decode round trip', () => {
  it('reconstructs the exact final text through the real Web Streams pipeline', async () => {
    const stream = ndjsonStreamFromEvents(gen([
      { type: 'text_delta', text: 'One two three ' },
      { type: 'text_delta', text: 'four five.' },
    ]))
    const events = await collectEvents(stream)
    const text = events.filter(e => e.type === 'text_delta').map(e => (e as { text: string }).text).join('')
    expect(text).toBe('One two three four five.')
    expect(events.at(-1)).toEqual({ type: 'done' })
    // Conversation history must end with exactly ONE final assistant
    // message worth of text, never a partial/partial+more/partial+more+more
    // sequence stored as separate messages (Part 20) — proven here at the
    // primitive level: exactly one done, exactly one reconstructable text.
    expect(events.filter(e => e.type === 'done')).toHaveLength(1)
  })
})
