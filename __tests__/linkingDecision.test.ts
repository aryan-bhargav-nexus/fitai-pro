import { describe, it, expect } from 'vitest'
import { decideMemberCreation, type ExistingProfileRow } from '@/lib/identity/linkingDecision'

describe('decideMemberCreation — Phase 6.6 Part 5/7/22 (Scenario B/L)', () => {
  it('Scenario L — no existing account for this email: create a brand-new identity', () => {
    expect(decideMemberCreation([], 'gym-1')).toEqual({ action: 'create_new_identity' })
  })

  it('rejects (already a member) if the existing identity already has a row for THIS gym', () => {
    const rows: ExistingProfileRow[] = [{ id: 'p1', user_id: 'u1', gym_id: 'gym-1', audience: 'gym' }]
    expect(decideMemberCreation(rows, 'gym-1')).toEqual({ action: 'already_member', profileId: 'p1' })
  })

  it('Scenario B — an existing Individual subscriber added to a DIFFERENT gym: link, never duplicate', () => {
    const rows: ExistingProfileRow[] = [{ id: 'p1', user_id: 'u1', gym_id: null, audience: 'individual' }]
    expect(decideMemberCreation(rows, 'gym-1')).toEqual({ action: 'link_existing_identity', userId: 'u1' })
  })

  it('Scenario L — an existing Gym member of gym A added to gym B: link (not a duplicate account)', () => {
    const rows: ExistingProfileRow[] = [{ id: 'p1', user_id: 'u1', gym_id: 'gym-A', audience: 'gym' }]
    expect(decideMemberCreation(rows, 'gym-B')).toEqual({ action: 'link_existing_identity', userId: 'u1' })
  })

  it('always resolves to the SAME user_id regardless of which existing row is inspected first', () => {
    const rows: ExistingProfileRow[] = [
      { id: 'p1', user_id: 'shared-uid', gym_id: null, audience: 'individual' },
      { id: 'p2', user_id: 'shared-uid', gym_id: 'gym-A', audience: 'gym' },
    ]
    const decision = decideMemberCreation(rows, 'gym-B')
    expect(decision).toMatchObject({ action: 'link_existing_identity', userId: 'shared-uid' })
  })
})
