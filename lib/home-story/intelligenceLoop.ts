// Website Phase 6 — the typed, single source of truth for the Vytal
// Intelligence Loop's 7 stages, shared by both the desktop Great Zoom Out
// (GreatZoomOutSection.tsx) and the mobile progressive reveal, so the two
// very different visual compositions can never drift into inconsistent
// wording or ordering.
//
// Every stage name/description below was checked against the real,
// deployed architecture during Phase 6's capability audit (see the Phase 6
// report's Sections 3-10) before being written:
//   - Member Data          -> profiles / inbody_reports / plans / weekly_checkins (source-of-truth tables)
//   - Structured Context    -> member_state (lib/services/memberState.ts) — a DERIVED, rebuildable cache
//   - Personalization       -> lib/services/plans.ts plan generation, reading member_state
//   - New Member Events     -> lib/events/types.ts's MemberEventType union (attendance, check-ins, etc.)
//   - Pattern Detection     -> lib/signals/rules/* reading recent weekly_checkins/attendance
//   - Trainer Intelligence  -> lib/intelligence/* (prioritization, evidence, recommended actions)
//   - Human Action          -> trainer_signal_actions (Acknowledge/Actioned/Dismiss), itself recorded
//                              as a member event (intelligence.*) but — confirmed by reading
//                              computeStatePatch's switch statement — NOT one of the event types
//                              that updates member_state. The loop therefore does NOT close
//                              "Human Action -> Structured Context" directly; see LOOP_CLOSURE_LABEL.
export interface LoopStage {
  id: string
  index: number
  label: string
  description: string
}

export const INTELLIGENCE_LOOP_STAGES: LoopStage[] = [
  { id: 'member-data', index: 0, label: 'Member Data', description: 'Profile, body composition, plans and check-ins.' },
  { id: 'context', index: 1, label: 'Structured Context', description: 'Vytal organizes member information into structured, evolving context.' },
  { id: 'personalization', index: 2, label: 'Personalization', description: 'Plans and recommendations are built around that context.' },
  { id: 'events', index: 3, label: 'New Member Events', description: 'Attendance, check-ins and new activity continue arriving.' },
  { id: 'patterns', index: 4, label: 'Pattern Detection', description: 'Vytal looks for meaningful patterns across accumulated context.' },
  { id: 'intelligence', index: 5, label: 'Trainer Intelligence', description: 'Meaningful patterns become explainable, prioritized signals.' },
  { id: 'action', index: 6, label: 'Human Action', description: 'Your team reviews the evidence and decides what to do.' },
]

// The loop closes back into New Member Events (id: 'events'), not directly
// from Human Action into Structured Context — per the accuracy finding
// above, a workflow action is recorded but does not itself alter member
// context. What continues the cycle is the member's own ongoing activity.
export const LOOP_CLOSURE_TARGET_ID = 'events'
export const LOOP_CLOSURE_LABEL = 'New member activity keeps the process going.'
