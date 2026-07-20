// Vytal for Personal Trainers — Phase 6.5 Part 6: a pure, testable mirror of
// the capacity-enforcement formula that actually runs in
// app/api/create-member/route.ts (lines ~50-68). Deliberately NOT a
// refactor of that route — it is shared, live Gym/Academy/Trainer
// infrastructure, and Phase 6.5 explicitly forbids touching Gym internal
// architecture. This file exists purely so the real formula can be unit
// tested (10 allows, 11 rejects, etc.) without executing the route itself,
// the same "read-only mirror" pattern lib/services/scanEntitlement.ts
// already uses for a different enforcement point.
//
// Current real behavior (confirmed by reading create-member/route.ts): cap
// is `gyms.member_cap`, usage is a COUNT of every `profiles` row with
// `role = 'member'` under that `gym_id` — there is no "active"/"inactive"
// distinction anywhere in the schema today, so a client only ever stops
// counting toward capacity if their profile row is deleted entirely (via
// /api/delete-member). "Only active clients count toward capacity" is the
// PREFERRED policy per the Phase 6.5 brief, but implementing it would mean
// adding a status column to the shared `profiles` table and changing the
// shared create-member/delete-member routes — out of scope here as exactly
// the kind of Gym-architecture change this phase prohibits. Flagged as a
// recommendation in the Phase 6.5 report instead of implemented.
export interface CapacityCheckResult {
  allowed: boolean
  used: number
  cap: number | null
  message?: string
}

export function checkTrainerCapacity(used: number, cap: number | null, unitWord: string = 'clients'): CapacityCheckResult {
  if (cap == null) return { allowed: true, used, cap: null }
  if (used >= cap) {
    return {
      allowed: false,
      used,
      cap,
      message: `You've reached your plan limit of ${cap} ${unitWord}. Upgrade your plan to add more.`,
    }
  }
  return { allowed: true, used, cap }
}
