# Product Analytics (PostHog) — Phase 5

Vytal's product analytics runs on PostHog. This is instrumentation only —
event names, properties, and identification. It does not touch UI, layout,
or business logic.

## Architecture

- **`lib/services/analytics.ts`** — the single server-side entry point.
  `captureServerEvent()`, `identifyServer()`, `captureErrorEvent()`,
  `flushAnalytics()`. Never throws; no-ops if `POSTHOG_API_KEY` is unset.
- **`lib/analytics/client.ts`** — the client-side equivalent:
  `trackLogin()`, `trackLogoutAndRedirect()`, `trackSettingsUpdated()`,
  `identifyUser()`. No-ops if `NEXT_PUBLIC_POSTHOG_KEY` is unset.
- **`components/analytics/PostHogProvider.tsx`** — mounts `posthog-js` once,
  in the root layout (`app/layout.tsx`). `capture_pageview: false` —
  page views are sent manually (see below) instead of the SDK's automatic
  capture, so naming/properties stay controlled and navigations aren't
  double-counted.
- **`components/analytics/PageViewTracker.tsx`** — also mounted once in the
  root layout. Fires exactly one `$pageview` per route change, plus a
  feature-specific event (see "Feature usage" below) when the route matches
  a known feature area.
- **`lib/analytics/routeClassifier.ts`** — the single source of truth for
  "which feature area / audience does this pathname belong to." Used by
  `PageViewTracker` so no individual page needs its own tracking call.
- **`lib/events/posthogRegistry.ts`** — the closed vocabulary: every event
  name (`POSTHOG_EVENTS`), the property allowlist (`sanitizeProps`), and the
  feature-area list. Adding a new event or property is a change here, not a
  new ad-hoc string at a call site.

No PostHog calls are made directly from route handlers or components —
everything goes through one of the two shared modules above.

## Identification

Distinct id is always the Supabase `auth.users.id` (an opaque UUID, never
PII). Identification happens at the two canonical login entry points
(`app/login/page.tsx`, `app/individual/login/page.tsx`) right after
`signInWithPassword` succeeds, using the resolved profile context:

```
identifyUser(user.id, { gym_id, audience, role, environment })
```

`posthog-js` persists the identified distinct id across the browser session,
so this only needs to run once per login — not on every page load.

Group analytics: server-side events pass `groups: { gym: gym_id }` where a
gym is known, so gym-level rollups work in PostHog without sending any gym
properties beyond the id itself.

## Core events

Event names live in `lib/events/posthogRegistry.ts` → `POSTHOG_EVENTS`
(Title Case, exact strings PostHog will show). Representative call sites:

| Event | Where it fires |
|---|---|
| Demo Booked | `app/api/book-demo/route.ts` |
| Gym Created | `app/api/create-gym/route.ts` |
| Trainer Created | `app/api/create-trainer/route.ts` |
| Member Created | `app/api/create-member/route.ts` |
| Member Archived | `app/api/delete-member/route.ts` |
| BCA Uploaded | `app/api/upload-inbody/route.ts` |
| BCA Processing Started / Completed | `app/api/extract-inbody/route.ts` |
| Workout / Nutrition / Assessment Generated | `app/api/generate-plans/route.ts` |
| Plan Submitted For Review | `app/api/adaptation/route.ts` (POST) |
| Plan Approved / Rejected | `app/api/adaptation/route.ts` (PATCH) |
| Workout Completed | `app/api/workouts/[sessionId]/complete/route.ts` |
| Attendance Checked In | `app/api/attendance/review/route.ts` |
| Progress / Nutrition / Workout Viewed | `PageViewTracker` (route-classified) |
| Settings Updated | Settings client components (`app/profile/*SettingsClient.tsx`, `app/admin/settings/AdminSettingsClient.tsx`) |
| Profile Updated | `app/api/complete-profile/route.ts` |
| Login / Logout | Login pages / `lib/analytics/client.ts` (every sign-out call site) |
| Subscription Started / Renewed / Cancelled | `app/api/razorpay/webhook/route.ts` |

Note: "Plan Submitted For Review / Approved / Rejected" maps to the
`ai_adaptation_requests` workflow (`app/api/adaptation/route.ts`), which is
the real review/approve/reject mechanism in the codebase — there is no
separate `review_status` field on `plans`.

## Feature usage

`lib/analytics/routeClassifier.ts` → `classifyFeatureArea()` maps a pathname
to one of: `vyra`, `plan_review`, `attention`, `member_timeline`,
`attendance`, `nutrition`, `workout`, `progress`, `admin`. `PageViewTracker`
fires `Feature Viewed` with a `feature` property for every area except
nutrition/workout/progress, which get their own named Section 3 events
instead (avoids double-counting the same page view under two event names).

## Error events

`captureErrorEvent(category, distinctId, source)` in
`lib/services/analytics.ts`, categories: `ai_failure`, `upload_failure`,
`generation_failure`, `api_failure`, `validation_failure`, `timeout`. Wired
into existing catch blocks — `extract-inbody` (AI failure), `upload-inbody`
(upload failure), `generate-plans` (generation failure on regeneration
abort), and `lib/api/safeError.ts`'s `safeErrorResponse()` (api_failure,
opt-in via an optional `distinctId`, since most of its ~15 call sites don't
have a resolved user to attribute the failure to).

## Funnels

Configured in the PostHog UI, not in code. Event names line up end-to-end
for:

```
$pageview (marketing) → Demo Booked → Gym Created → Member Created →
BCA Uploaded → Workout/Nutrition/Assessment Generated → Plan Approved →
(repeated Login / Feature Viewed / *Viewed events → Daily Usage)
```

## Privacy

`ANALYTICS_PROPERTY_ALLOWLIST` in `lib/events/posthogRegistry.ts` is the
mechanical guardrail: `sanitizeProps()` strips any property key not on the
list before it reaches PostHog, client or server side. Only ids, enums,
booleans, counts, and durations are allowed — never names, emails, phone
numbers, body measurements, meal contents, or workout contents. Distinct id
is always the Supabase auth UUID.

## Performance

`posthog-js` initializes lazily in a `useEffect` (not render-blocking).
Server-side `posthog-node` batches events (`flushAt: 1` for immediate send
without blocking the response — no local batching to lose on a serverless
freeze) and `flushAnalytics()` is called explicitly at the end of the
Razorpay webhook handler, since a short-lived serverless invocation can be
frozen/terminated before an async send completes.

## Environment variables

```
NEXT_PUBLIC_POSTHOG_KEY=       # client + server capture
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
POSTHOG_API_KEY=               # server-side capture (posthog-node)
```

All three are optional — every piece of this instrumentation no-ops cleanly
when unset (local dev / CI default).
