import { describe, it, expect } from 'vitest'
import { createStreamRequestGuard } from '@/lib/vyra/stream'

// Phase 3B Part 13/16/20 — both chat widgets (VyraOverlay.tsx, AIChat.tsx)
// use this guard to ensure a stream from a superseded (aborted, or simply
// outraced by a newer send) request can never append into a newer assistant
// message. Pure and framework-free, so the invariant is provable without any
// real network/AbortController/React plumbing.
describe('createStreamRequestGuard — Phase 3B', () => {
  it('the first request id is current immediately after starting', () => {
    const guard = createStreamRequestGuard()
    const id1 = guard.startNew()
    expect(guard.isCurrent(id1)).toBe(true)
  })

  it('starting a new request invalidates the previous one', () => {
    const guard = createStreamRequestGuard()
    const id1 = guard.startNew()
    const id2 = guard.startNew()
    expect(guard.isCurrent(id1)).toBe(false)
    expect(guard.isCurrent(id2)).toBe(true)
  })

  it('an id from several requests ago stays permanently stale — a late-arriving stream can never re-attach', () => {
    const guard = createStreamRequestGuard()
    const id1 = guard.startNew()
    guard.startNew()
    guard.startNew()
    expect(guard.isCurrent(id1)).toBe(false)
  })

  it('ids are unique and monotonically increasing per guard instance', () => {
    const guard = createStreamRequestGuard()
    const ids = [guard.startNew(), guard.startNew(), guard.startNew()]
    expect(new Set(ids).size).toBe(3)
    expect(ids[0]).toBeLessThan(ids[1])
    expect(ids[1]).toBeLessThan(ids[2])
  })

  it('two independent guard instances (two widget instances) never interfere with each other', () => {
    const guardA = createStreamRequestGuard()
    const guardB = createStreamRequestGuard()
    const idA = guardA.startNew()
    const idB = guardB.startNew()
    expect(guardA.isCurrent(idA)).toBe(true)
    expect(guardB.isCurrent(idB)).toBe(true)
    // Same numeric id, different guard — never cross-checked against the
    // wrong widget's counter.
    guardA.startNew()
    expect(guardB.isCurrent(idB)).toBe(true)
  })
})
