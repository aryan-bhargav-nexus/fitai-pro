// Vytal — Phase 6.6 Part 5/7/22: a pure, testable mirror of the
// same-email-collision decision app/api/create-member/route.ts actually
// makes. Not a refactor of that route (deliberately) — exists purely so the
// decision logic can be unit tested without a database.

export interface ExistingProfileRow {
  id: string
  user_id: string
  gym_id: string | null
  audience: string
}

export type LinkingDecision =
  | { action: 'create_new_identity' } // no existing account for this email at all
  | { action: 'already_member'; profileId: string } // already has a row for THIS gym
  | { action: 'link_existing_identity'; userId: string } // link a new row to their existing auth identity

export function decideMemberCreation(existingRows: ExistingProfileRow[], targetGymId: string): LinkingDecision {
  if (existingRows.length === 0) return { action: 'create_new_identity' }

  const alreadyThisGym = existingRows.find(r => r.gym_id === targetGymId)
  if (alreadyThisGym) return { action: 'already_member', profileId: alreadyThisGym.id }

  return { action: 'link_existing_identity', userId: existingRows[0].user_id }
}
