// Website Phase 8 — typed configuration for the Trust / objection-
// resolution experience. Centralized so every trust claim can be reviewed
// against the Phase 8 capability audit in one place (see the Phase 8
// report's Sections 3-21). Every objection below maps to a real,
// currently-deployed behavior:
//   - Human Control    -> lib/services/trainerIntelligence.ts (Acknowledge/
//                         Actioned/Dismiss are the only ways a signal's
//                         workflow status changes; no automatic
//                         intervention or plan modification exists there)
//   - Explainability    -> lib/intelligence/prioritization.ts's
//                         formatSignalEvidence() + SIGNAL_TYPE_LABELS +
//                         RECOMMENDED_ACTIONS — every signal carries a
//                         reason, an evidence sentence and a recommended
//                         action, never a bare black-box alert
//   - AI Boundaries      -> lib/vyra/safety.ts's detectSafetyEscalation()/
//                         SAFETY_KEYWORDS (Phase 3A: shared with Individual
//                         VYRA, a superset of the original Level-3 list) +
//                         app/api/chat/route.ts (blocks injury/medication/
//                         pregnancy/medical-condition keywords before the
//                         model ever sees them) and lib/gemini.ts's
//                         streamModelText (Phase 3B — no function-calling/
//                         tool architecture — the AI Coach cannot edit plans,
//                         per lib/vyra/capabilities.ts's Gym capability table)
//   - Member Data        -> app/api/member/export/route.ts (instant,
//                         self-service, session-resolved JSON export) +
//                         lib/services/dataRequests.ts (formal access/
//                         correction/deletion/consent-withdrawal requests)

export type ObjectionId = 'human-control' | 'explainability' | 'ai-boundaries' | 'member-data'

export interface TrustObjection {
  id: ObjectionId
  question: string
  shortAnswer: string
}

export const TRUST_OBJECTIONS: TrustObjection[] = [
  {
    id: 'human-control',
    // Deliberately rephrased from "Will Vytal replace my trainers?" —
    // Narrative Reorder Pass: that objection is now resolved early, by
    // TrainerPositioningSection, well before the visitor reaches this
    // section. This tab now goes one level deeper — the mechanism, not the
    // positioning — using Arjun's own real evidence (introduced by now)
    // rather than repeating the early section's generic preview.
    question: 'How exactly does Vytal keep humans in control?',
    shortAnswer: 'Every signal ends in a human decision — never automatically. Here is exactly how that works, using the same example you saw earlier.',
  },
  {
    id: 'explainability',
    question: 'How do I know why something was flagged?',
    shortAnswer: 'Every signal shows a reason, the evidence behind it, and a recommended action — never a bare alert.',
  },
  {
    id: 'ai-boundaries',
    question: 'Does the AI act on its own, or handle medical questions?',
    shortAnswer: 'The AI Coach can’t edit plans, and medical or injury topics are blocked before they reach the model.',
  },
  {
    id: 'member-data',
    question: 'What happens to member data?',
    shortAnswer: 'Members can export their own data instantly, or submit a formal access, correction, deletion or consent-withdrawal request.',
  },
]

// Honest Demonstration — a deliberately small closing statement, not a 5th
// tab (Part 8: "do not create an exhaustive FAQ"). Confirmed accurate: the
// site's Demo Member system (DemoMemberBadge, DEMO_LABEL) has been present
// since Website Phase 3 on every fictional-data surface.
export const HONEST_DEMONSTRATION_STATEMENT =
  'Every demo you’ve seen on this site is clearly labeled. What you’ve seen is real product behavior — not fabricated proof.'
