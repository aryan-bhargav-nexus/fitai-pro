import { describe, it, expect } from 'vitest'
import { resolveContextParam } from '@/app/api/workouts/_lib'

// Phase 2E Part 3 — the one place a request-supplied context value is ever
// read. Pure and easy to get subtly wrong (e.g. accepting any truthy
// string), so it gets a direct test even though it's route-layer glue, not
// a service function.
describe('resolveContextParam — closed allowlist, safe default', () => {
  it('accepts "gym"', () => {
    expect(resolveContextParam('gym')).toBe('gym')
  })

  it('accepts "individual"', () => {
    expect(resolveContextParam('individual')).toBe('individual')
  })

  it('defaults to "individual" when missing (backward compatibility for every existing Individual call site)', () => {
    expect(resolveContextParam(undefined)).toBe('individual')
    expect(resolveContextParam(null)).toBe('individual')
  })

  it('defaults to "individual" for any unrecognized value — never trusts an arbitrary string as a context', () => {
    expect(resolveContextParam('trainer')).toBe('individual')
    expect(resolveContextParam('academy')).toBe('individual')
    expect(resolveContextParam('GYM')).toBe('individual')
    expect(resolveContextParam(123)).toBe('individual')
    expect(resolveContextParam({ malicious: true })).toBe('individual')
  })
})
