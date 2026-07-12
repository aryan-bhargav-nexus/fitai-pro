# Vytal Memory — Mandatory Privacy Contract

This is not an implementation of Vytal Memory. It's the set of rules any future Memory implementation (Phase 3) **must** satisfy before it ships, agreed as part of Phase 2.5B. If a design for Memory can't meet one of these, that's a stop-and-reconsider signal, not a rule to quietly drop.

Written to be short enough to actually check a PR against.

## Rules

1. **Every memory has provenance.** A `source_event_id` (referencing `member_events.id`) or equivalent traceable origin is mandatory on every memory row — no memory may exist that can't be traced back to *why* it was created.
2. **Member-scoped.** Every memory belongs to exactly one `member_id`. No memory may be computed or displayed in a way that mixes data across members.
3. **Gym-scoped where appropriate.** A memory formed in the context of one gym relationship should carry that scoping — see rule 4.
4. **No cross-gym transfer by default.** If a member moves from Gym A to Gym B, memories formed at Gym A do not automatically apply or become visible at Gym B. Any exception requires an explicit, separate design decision — not an accident of a shared `member_id`.
5. **Category, not free text alone.** Every memory has a structured `category` (e.g. `preference`, `constraint`, `training_pattern`) — not just an unstructured sentence. Free-text `content` may exist alongside the category, not instead of it.
6. **Confidence.** Every memory carries a confidence signal. Low-confidence memories must be presentable/filterable as such — never shown with the same authority as a directly-stated fact.
7. **Expiry / reconfirmation.** No memory is permanent by default. Every memory has an `expires_at` or an equivalent "needs reconfirmation by" mechanism. A memory that's never revisited must not silently keep influencing behavior indefinitely.
8. **Member visibility.** A member must be able to see the memories held about them — this is a direct requirement of the Member Rights architecture (`member_data_requests`, the JSON export), not an optional nice-to-have.
9. **Member dispute/deletion.** A member must be able to dispute or delete an individual memory about themselves — not just their account as a whole.
10. **Trainers do not get unrestricted raw Memory access by default.** See the Trainer Intelligence contract note below — trainers get derived, actionable insights, not a raw memory feed.
11. **Sensitive disclosures require special handling.** A memory derived from a chat message or event that touches injury/medical/mental-health content must not be silently persisted as a plain "fact" with the same handling as a workout preference. At minimum: higher scrutiny before persistence, and no automatic surfacing to staff without the same care the existing chat medical-keyword blocklist already treats such content with.
12. **Memory is never authoritative for profile/BCA/plans/attendance/check-ins.** Those systems remain the source of truth for their own domains (see `docs/architecture/events-and-state.md`). Memory may *reference* them; it may never override or be read as if it were them.
13. **Memory must be rebuildable or traceable to source data.** Given rule 1 (provenance), a memory should be reconstructible or at least fully explainable from `member_events` and the domain tables it references — not an opaque AI output with no path back to its origin.
14. **Memory is not product analytics.** Memory exists to personalize one member's experience. It must not be silently aggregated or repurposed into cross-member analytics or product-improvement data — that would be a new processing purpose requiring its own decision (see the founder decision in the Phase 2.5A audit: Vytal does not currently use identifiable member data for independent product analytics).

## What Phase 1/2/2.5B already provide for this

- `member_events` — the event log every future memory's provenance (rule 1) will reference.
- `member_state` — proves the "derived, rebuildable, never-authoritative cache" pattern (rule 12/13) already works in this codebase; Memory should follow the same shape, not invent a new one.
- `policy_acceptances` / `member_data_requests` — the rights infrastructure rules 8–9 plug into directly.
- The existing chat medical-keyword blocklist (`lib/services/memory.ts::detectLevel3`) — the precedent rule 11 extends.
