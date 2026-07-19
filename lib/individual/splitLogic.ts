// Vytal Individual — deterministic Split A/B block logic (Phase 3, Part 5).
//
// Explicitly NOT computed by the AI on every page load — this is plain,
// testable application logic derived from the plan's `generated_at`
// timestamp (already the activation moment: it's set the instant a plan is
// created/regenerated, and reusing it means no new DB column is needed).
//
// Weeks 1–2 → Split A. Weeks 3–4 → Split B. Week 5+ → the block is complete;
// V1 does NOT silently loop the same plan forever (that would quietly go
// stale) and does NOT auto-regenerate (that would spend a scan credit
// without the user's explicit action) — it surfaces a clear "block complete,
// generate your next one" state instead (Phase 3 Part 5).

export type ActiveBlock = 'A' | 'B' | 'complete'

export interface BlockStatus {
  block: ActiveBlock
  /** 1-indexed training week since activation. Continues climbing past 4 once the block is complete. */
  weekNumber: number
  daysSinceActivation: number
  label: string
}

export function getActiveBlock(activationDate: string | Date, now: Date = new Date()): BlockStatus {
  const start = new Date(activationDate)
  const daysSinceActivation = Math.max(0, Math.floor((now.getTime() - start.getTime()) / 86_400_000))
  const weekNumber = Math.floor(daysSinceActivation / 7) + 1

  if (weekNumber <= 2) {
    return { block: 'A', weekNumber, daysSinceActivation, label: 'Current block: Split A — Weeks 1–2' }
  }
  if (weekNumber <= 4) {
    return { block: 'B', weekNumber, daysSinceActivation, label: 'Current block: Split B — Weeks 3–4' }
  }
  return { block: 'complete', weekNumber, daysSinceActivation, label: 'Training block complete' }
}
