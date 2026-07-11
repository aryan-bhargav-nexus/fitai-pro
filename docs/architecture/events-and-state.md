# Vytal Intelligence — Phase 1: Member Events & Member State

Practical reference for developers touching this system. For the full audit and design rationale, see the Phase 1 architecture report (chat history / founder docs) — this file is deliberately short.

## Source-of-truth boundaries

| Data | Owner | Notes |
|---|---|---|
| Member identity, profile inputs, goals | `profiles` | Unchanged. |
| BCA/body-composition history | `inbody_reports` | Unchanged, append-only. |
| Current plan content | `plans` (`is_current = true`) | Exactly one current row per member, enforced by a partial unique index. |
| Plan history | `plan_versions` | Unchanged. |
| Attendance history | `attendance_logs` | Unchanged. |
| Streaks / Vytal Score | `streaks`, `vytal_score_cache` | Unchanged — **not** part of `member_state`. |
| Chronological record of meaningful actions | `member_events` | Append-only. Never read back to derive business fields — only `last_event_id`/`last_event_at` in `member_state` point at it. |
| Current derived snapshot | `member_state` | **Not authoritative.** Rebuildable from the tables above at any time. |

If you're tempted to add a field to `member_state` that isn't cheaply derivable from `profiles` / `plans.is_current` / `inbody_reports` / `attendance_logs` today, it probably belongs in a future phase, not here — see the "explicitly deferred" list in the architecture report (body/training/nutrition/recovery/intelligence state domains).

## Emitting an event

Never insert into `member_events` directly. Always go through:

```ts
import { emitMemberEvent } from '@/lib/services/events'

const result = await emitMemberEvent(supabase, {
  eventType: 'plan.generated',       // must be one of the 7 in lib/events/registry.ts
  memberId,                          // profiles.id — resolve server-side, never trust client input
  gymId,
  payload: { plan_id, plan_version_id, generation_source },
  actorType: 'ai',                   // member | trainer | owner | system | ai
  actorId: null,
  source: 'plan-generation',         // must be one of EVENT_SOURCES in the registry
})
if (result.ok && !result.duplicate) {
  await applyEventToMemberState(supabase, {
    id: result.event.id, member_id: memberId, gym_id: gymId,
    event_type: 'plan.generated', event_data: result.event.event_data, occurred_at: result.event.occurred_at,
  })
}
```

Both calls are **non-fatal by design** — a failure here must never block the primary write the member is waiting on (matches the existing `createPlanVersion` philosophy elsewhere in the codebase). Failures are always logged via `error_logs`, never silently dropped.

## Adding a new event type (Phase 2+)

1. Add a payload schema to `lib/events/types.ts` (Zod) and export its type.
2. Register it in `lib/events/registry.ts` with a domain, description, and an idempotency-key generator (or `() => null` if none is reasonable).
3. Add its state effect (if any) to `computeStatePatch()` in `lib/services/memberState.ts`.
4. Call `emitMemberEvent()` from exactly one canonical place — the service/business-logic layer, not a UI component.

No database migration is needed for a new event type — `event_type` is intentionally not a DB `CHECK` constraint.

## Idempotency

`member_events.idempotency_key` is a partial-unique-indexed column (`WHERE idempotency_key IS NOT NULL`). `emitMemberEvent()` treats a `23505` conflict on that key as success (`{ok: true, duplicate: true}`), not an error. Keys are deterministic per event type (e.g. `plan.generated:{plan_id}`, `attendance.checked_in:{attendance_log_id}`) — see `EVENT_REGISTRY` for the exact formula per type.

## State updates

`applyEventToMemberState()`:
- Self-heals: initializes a `member_state` row on the fly if one doesn't exist yet.
- Is out-of-order-safe: an event whose `occurred_at` is older than the state's current `last_event_at` is skipped entirely (state and `last_event_at` both untouched).
- Only bumps `state_version` when a field value actually changes. A "metadata-only" event (`plan.edited`) still updates `last_event_id`/`last_event_at` so freshness stays accurate, without an unnecessary version bump.
- `onboarding_stage` only ever moves forward (`created → profile_completed → bca_uploaded → bca_processed → plan_generated → active`) — a re-submitted onboarding form from an already-active member cannot regress their stage.
- Never calls Gemini or any AI model. 100% deterministic.

## Rebuilding state

```ts
import { rebuildMemberState } from '@/lib/services/memberState'
const result = await rebuildMemberState(supabase, memberId)
```

Reconstructs `member_state` entirely from `profiles`, `plans.is_current`, `inbody_reports`, and `attendance_logs` — **not** from `member_events` content (only used to stamp `last_event_id`/`last_event_at`, never to derive a field value). Deterministic, no AI calls, safe to re-run. Only defined for `role = 'member'` profiles — gym owners/trainers/admins don't have an onboarding/plan journey in this product and don't get a `member_state` row.

There is currently no gym-wide or full-system rebuild function — call `rebuildMemberState()` per member in a loop if one is ever needed; this was deliberately not built as first-class Phase 1 infrastructure.

## Current plan (`plans.is_current`)

`plans` previously had no unique constraint on `member_id`; the old `.upsert({member_id})` call had nothing to conflict against and was silently inserting a new row on every generation. `is_current boolean` + a partial unique index (`(member_id) WHERE is_current`) now make "the member's current plan" unambiguous. New generations go through the `create_current_plan()` Postgres function (flips the old current off, inserts the new one as current, in one function call = one implicit transaction) rather than the old upsert. Manual edits (`PATCH /api/plans/[id]`) still mutate the current row in place — they never touch `is_current`.

Any code reading "the member's plan" should filter `is_current = true`, not rely on `order by generated_at desc`.

## What's deliberately not here

Vytal Memory, pattern detection, the Trainer Intelligence Feed, automatic plan adaptation, weekly check-ins, and Body/Training/Nutrition/Recovery `member_state` domains are out of Phase 1 scope. See the architecture report for why and what has to exist first.
