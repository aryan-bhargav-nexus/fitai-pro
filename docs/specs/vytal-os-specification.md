# Vytal OS — Product & Engineering Specification

**Status:** Canonical. This document is the constitution for the entire Vytal product surface — Gym (B2B), Individual (B2C), Trainer, Academy, and Admin. It supersedes ad hoc, page-level design decisions. Where this document and existing code disagree, this document wins going forward; where this document is silent, `docs/product/phase-0.1` through `phase-0.6` (Vytal Individual's existing vision/architecture series) govern for Individual-specific questions, and this document's principles govern everywhere else.

**Scope of this document:** presentation, interaction, information architecture, and the engineering conventions that produce them. This document does not specify backend logic, database schema, API contracts, or business/pricing logic — those are governed by existing code and existing docs (`lib/billing/plans.ts`, `lib/services/permissions.ts`, `supabase/`, etc.) and are treated here as fixed constraints to design around, not surfaces to redesign.

**Companion source:** this document was produced by a full audit of the repository as it exists today (branch `main`, audited 2026-08-03). Every claim about current state is grounded in a real file path. Where a recommendation changes something that exists, the existing behavior is named first, then the change, then the reason.

---

# 1. Executive Summary

## Purpose
To give every engineer, designer, and AI agent touching Vytal one unambiguous reference for how the product should look, behave, and be built — so that four product surfaces (Gym, Individual, Trainer/Academy, Admin) stop evolving as four different products wearing a shared login page, and start reading as one operating system with different rooms.

## Principles
Calm over busy. Typography over decoration. Intelligence over dashboards. One question per screen. One primary action per screen. Reuse over rebuild. Explainability over black-box confidence.

## UX Philosophy
Vytal's actual product — across every audience — is *interpretation*, not *display*. A gym owner does not want a table of forty members; they want to know who needs them today. A member does not want a JSON dump of a meal plan; they want to know what to eat next and why. Every screen in Vytal OS should be evaluated against a single test: **does this screen answer one question and offer one next action, or does it hand the user forty numbers and walk away?** The audit shows the product already understands this in its best-built areas (the Attention tab, the workout logger, VYRA) and forgets it in its weaker ones (the raw member table, the read-only nutrition plan). Vytal OS is the work of making the whole product as considered as its best fifteen percent already is.

## Behaviour
This document governs behavior in the following order of authority: (1) safety/medical/data-integrity constraints already encoded in `lib/vyra/safety.ts`, `lib/billing/`, and RLS policy — never overridden by a design decision; (2) the Core Product Principles in `docs/product/phase-0.1` for anything touching Individual; (3) the fifteen Global Product Objectives in this document; (4) page-level judgment, only where the above are silent.

## Visual Rules
One design system. Semantic tokens only (`lib/design/theme.ts` → `resolveBrandTokens`), no hardcoded hex, no hardcoded spacing, no hardcoded font stacks anywhere outside `lib/design/`. Four brand contexts (`gym`, `individual`, `trainer`, `marketing`) share one token *shape*, not one palette — a component written once should render correctly in all four by prop alone.

## Interaction Rules
Every interactive surface follows the Interaction Blueprint defined in §26 (Motion) and enforced by the existing `useReducedMotion()` convention already present in `VyraOrb.tsx`, `CommandPalette.tsx`, and `BookDemoForm.tsx` — that convention is correct and should be the law, not the exception.

## Accessibility
WCAG 2.1 AA is the floor for every net-new and refactored screen. The existing `components/ui/` primitive layer (`Modal`, `CommandPalette`, `Input`, `Select`) already clears this bar; the gap is adoption outside that layer (marketing pages, bespoke dashboard code) and two structural holes — no live regions for streamed/async content, no skip-link — both specified in §27.

## Engineering Notes
Nothing in this document requires a rewrite. Vytal already has real, production-grade shared systems: a token architecture (`lib/design/theme.ts`), a UI primitive library (`components/ui/`, 28 components), a motion convention (`lib/motion.ts`), a loading/empty/error system (`Skeleton.tsx`, `EmptyState.tsx`, per-route `loading.tsx`), and one of the most complete AI-explainability subsystems (`lib/signals/`, `lib/intelligence/`) of any product this size. The work is consolidation, gap-filling, and consistent adoption — not reconstruction.

## Anti-patterns
Do not introduce a second design system. Do not introduce a second workout logger (the codebase already has an explicit in-code comment forbidding this — respect it as precedent for every other domain). Do not build page-specific one-off styling when a `components/ui/` primitive already covers the need. Do not treat "intelligence" as a separate product surface — it is embedded, or it has failed its brief.

## Future Expansion
This document should be revisited whenever a fifth product audience is added, whenever the token architecture changes shape, or roughly every two quarters regardless — treated as a living constitution, amended deliberately (see §33), never silently drifted from.

---

# 2. Product Philosophy

## Purpose
To state, once, what Vytal *is* across all its audiences, so that every subsequent design decision in this document has a fixed point to be evaluated against.

## Principles
Vytal is an **intelligence layer over a person's fitness reality**, instantiated differently depending on whose reality it is interpreting:

- **Vytal Gym** interprets *many people's* reality for the person responsible for them (owner, trainer): "who needs me today, and why."
- **Vytal Individual** interprets *one person's* reality for themselves: "what should I do next, and why." (Full constitution: `docs/product/phase-0.1-vytal-individual-vision-and-principles.md` — read before touching Individual surfaces; this document does not repeat it, only aligns to it.)
- **Trainer/Academy** are billing-tier variants of the Gym experience today, not yet distinct products (see §4, Information Architecture, for the current-vs-target state of this).
- **Admin** exists to operate the platform, not to be a product experience — it should be efficient and dense where Gym/Individual should be calm and sparse; it is exempt from "one question per screen" but not from the shared token/component system.

## UX Philosophy
The through-line across all four surfaces is: **raw data is a cost, not a deliverable.** A table of forty members, a JSON meal plan, a chart with no caption — these are unfinished work. The product's job, everywhere, is to have already done the interpretation and to be showing the user the three things that matter, with the receipts available on demand. This is not a stylistic preference; it is the same principle `phase-0.1` calls "intelligence before information," generalized from Individual to the whole product.

## Behaviour
When a feature request describes *adding a screen that shows data*, the correct response is to ask what decision that data should drive, and design the screen around that decision instead. When a feature request describes *adding an action*, check whether the surrounding screen already has a primary action — if it does, the new action is probably secondary, contextual, or belongs somewhere else.

## Visual Rules
Masculine, calm, premium: dark-first (`--color-background` near-black), a single blue→cyan accent gradient used sparingly and with intention (status, emphasis, AI-origin content — never decoration), generous negative space, typography doing the work color would otherwise have to do. This is already the product's real visual language (`app/globals.css`, `lib/design/theme.ts`) — Vytal OS extends it, it does not replace it.

## Interaction Rules
Every AI-originated element (VYRA copy, Intelligence Feed cards, adaptation proposals) is visually distinguishable from human/system-originated content, consistently, everywhere — not through a badge that shouts "AI" but through the existing accent-gradient/glass treatment already used for VYRA, extended consistently to every other AI surface (Intelligence Feed, Plan Review) that currently uses ad hoc styling instead.

## Accessibility
Product philosophy is not exempt from accessibility: "calm and typography-first" must not become an excuse for low contrast or small touch targets. Every token pairing in `lib/design/theme.ts` must pass WCAG AA contrast in both themes; this is a testable engineering gate, not a design aspiration (see §28).

## Engineering Notes
This section is intentionally philosophical rather than prescriptive — it exists so that every other section in this document can be traced back to a reason instead of read as an arbitrary style rule.

## Anti-patterns
Do not let "premium and calm" become "empty and uninformative" — the Attention tab and the workout logger prove Vytal can be both information-dense *and* calm when the interpretation work is done up front. Do not let per-product visual identity (Gym blue/cyan vs. Individual's own palette) drift into actually-different design systems — they must remain the same system with different token values.

## Future Expansion
As Trainer and Academy mature into genuinely distinct experiences (see §4), each should get its own short "what this product is / is not" statement in this section, modeled on `phase-0.1`'s structure, before their UI diverges meaningfully from Gym's.

---

# 3. Design Philosophy

## Purpose
To translate Product Philosophy into concrete, repeatable visual and structural rules that every screen — regardless of which engineer or agent builds it — produces the same "room in the same house" feeling.

## Principles
1. **Typography is the primary design tool.** Color, borders, and shadows are secondary. The existing type scale (`lib/design/tokens.ts` — h1/h2/h3/bodyLarge/body/small/caption/mono via Syne + Inter + DM Mono) is correct and sufficient; new screens should reach for a type-scale change before reaching for a new color or a new border.
2. **One accent, used with intention.** The blue→cyan gradient means: AI-originated, primary action, or "this is the number that matters." It should never appear as pure decoration. If a screen has three accent-colored elements competing for attention, it has failed this rule.
3. **Whitespace is a feature, not a gap to fill.** Every screen redesigned under this spec should have measurably *more* negative space than its current version, not the same amount rearranged.
4. **Semantic tokens, always.** `bg-surface`, `text-fg-secondary`, `border-border` — never a raw hex, never a raw pixel value, outside `lib/design/theme.ts`, `lib/design/tokens.ts`, `lib/design/memberTokens.ts`, and `tailwind.config.ts` themselves.
5. **Radius, elevation, and motion durations are tokens, not choices.** `borderRadius.input/card/sheet/pill` and `transitionDuration.fast/standard` (already in `tailwind.config.ts`) are exhaustive — a new radius or duration value is a spec change, not a per-component decision.

## UX Philosophy
Premium does not mean maximal. The product's existing best work (VYRA's glass overlay, the workout logger's exercise-by-exercise carousel) achieves "premium" through restraint: one focal element, generous spacing around it, motion that confirms rather than decorates. Every redesigned screen should be auditable against this standard by removing elements until removing one more would lose information — that is the correct amount of visual weight for the screen.

## Behaviour
Screens should default to a single-column, vertically-rhythmic reading order on mobile, and a maximum of two content zones on desktop (a primary working area and, where genuinely necessary, a contextual sidebar/drawer) — never a dense multi-column dashboard-of-widgets layout. The current gym-owner dashboard's KPI-strip-plus-tabs pattern is the right shape; it should become the template other dense screens (member drawer, admin) converge toward, not an exception.

## Visual Rules
- **Color:** background/surface/surface-elevated/card form a 4-step dark elevation scale (already defined); accent gradient reserved per Principle 2; success/warning/danger used only for true status, never as a substitute for the accent.
- **Radius:** inputs 0.75rem, cards 1rem, sheets/drawers 1.5rem, pills 9999px — consistent across all four brand contexts.
- **Elevation:** `elevation-1/2/3` box-shadow tokens plus `accent-glow` for AI-originated or primary-action elements only.
- **Density:** Gym/Individual/Trainer default to spacious; Admin may use a denser variant of the same tokens (smaller `card` padding, `elevation-1` instead of `elevation-2`) but never different tokens.

## Interaction Rules
Hover, focus, and active states are defined once per primitive in `components/ui/` and inherited everywhere — no page should hand-roll its own hover treatment for a button, card, or input when the primitive already exists.

## Accessibility
Every token pair used for text-on-surface must be verified for 4.5:1 contrast (body text) / 3:1 (large text, 18px+/14px+bold) in both `data-theme="dark"` and `data-theme="light"`. `fg-muted` on `surface-elevated` is the highest-risk existing pairing and should be the first one audited (see §28, Engineering Notes).

## Engineering Notes
`lib/design/theme.ts`'s `resolveBrandTokens(context)` is the correct long-term single entry point; `lib/design/memberTokens.ts` and the per-product `palette.ts` files (`components/individual/palette.ts`, `components/workout/palette.ts`, `components/trainers/palette.ts`) should be treated as the *source data* `theme.ts` reads from, not as parallel systems components should import directly. New components should import from `theme.ts` only.

## Anti-patterns
Do not add a fifth brand context without a Product Philosophy justification (§2). Do not let Admin's necessary density become the default anyone copies into Gym/Individual. Do not introduce Storybook, a second component library, or a CSS-in-JS dependency — the existing Tailwind + CSS-variable + CVA approach is sufficient and already consistent.

## Future Expansion
A future token-linter (ESLint rule flagging raw hex/px values outside the token files) would make Principle 4 enforceable rather than aspirational — flagged as a concrete engineering task in §31.

---

# 4. Information Architecture

## Purpose
To define what exists at the top level of Vytal, for whom, and how the pieces relate — correcting the current state where IA is implicit in routing rather than deliberate.

## Principles
Vytal OS has exactly four top-level product experiences, one shared identity layer, and one admin layer:

1. **Gym** (`/gym-dashboard`) — owner + trainer, shared shell, permission-filtered content.
2. **Individual** (`/individual/app`) — one person, one profile, standalone.
3. **Member** (`/member-dashboard`) — a gym's member, viewing their own plan/progress inside the Gym product's data model.
4. **Admin** (`/admin`) — platform operator.

Plus: **Identity/Context** (`/choose-context`, `ProductSwitcher`) — the layer letting one human move between multiple of the above if they hold multiple roles (e.g., a trainer who is also an Individual subscriber).

## UX Philosophy
The current repository already gets the *hard* IA question right — `lib/product-context.ts`'s `resolveHomeForProfile()` is a clean, centralized, well-reasoned role→destination map, and the multi-product identity layer (`lib/identity/multiProduct.ts`) correctly treats "same human, multiple contexts" as a first-class concept rather than a hack. Vytal OS's job is to make the *visual* IA (what's in the sidebar, what's a tab vs. a page, what's a drawer vs. a route) as deliberate as the routing IA already is.

## Behaviour
- **Gym Owner/Trainer** IA should be reorganized around three top-level zones, matching what already exists as tabs in `GymDashboardClient.tsx` but promoted to first-class navigation: **Attention** (home), **Members**, **Plans** (merging the current "Plan Review" queue with plan-editing, since both are "the AI-generated-plan surface" per §15). Attendance/check-ins should be visible from Attention (already is, via `PendingCheckins`) and from a member's own record, not as a fifth top-level item.
- **Member/Individual** IA converges around five constants across both shells (already nearly true via `MemberNavigation`): **Home, Training, Nutrition, Progress**, plus **Insights** (Individual only, currently stubbed — see §16) or **VYRA entry** (Gym, via floating button, not a nav tab — correct as-is).
- **Trainer-as-distinct-audience** does not yet exist in the IA — today "trainer" is a permission filter over the Gym IA (`lib/services/permissions.ts`), not a different navigation. This document treats that as **correct for now**: do not build a separate Trainer IA until `phase-0.1`-equivalent product principles exist for Trainer, per §2's Future Expansion note.

## Visual Rules
Every top-level zone gets exactly one entry point in the shell (sidebar item on desktop, bottom-tab on mobile). No feature should require the user to already know a URL to reach it — the current Command Palette (§18) built-but-unwired is exactly the mechanism that should close this gap for the long tail (reports, settings, less-frequent flows) without bloating the primary nav.

## Interaction Rules
Moving between top-level zones is always a route change (real navigation, back-button-safe, deep-linkable); moving *within* a zone to inspect one item (a member, a report) is a drawer or a nested route depending on whether the item deserves its own URL (see §9, Member Workspace, for the specific recommendation to promote the member drawer to a routed page).

## Accessibility
IA changes must preserve deep-linkability — a screen reader user or keyboard user landing via a direct link (email, notification) must land in a fully-formed, navigable state, not a drawer that only opens from a client-side click handler. This is the concrete accessibility argument for promoting the member drawer to a route (§9).

## Engineering Notes
`lib/product-context.ts` and `middleware.ts` are correct and should not change. IA work here is about `app/gym-dashboard/GymDashboardClient.tsx`'s internal tab structure and the sidebar/nav components, not about auth or routing logic.

## Anti-patterns
Do not add a top-level nav item for every feature — Search and Command Palette exist precisely so the nav can stay at three-to-five items. Do not conflate "Plans" (AI-generated workout/nutrition plans) with "billing plans" (`lib/billing/plans.ts`) in any UI copy or route naming — the existing codebase already flags this naming collision as a real risk; Vytal OS resolves it by always saying "Training Plan" / "Nutrition Plan" / "AI Plan" in product UI and reserving bare "plan"/"subscription" for billing contexts only.

## Future Expansion
When Gym/Academy get self-serve billing (currently demo-only per `PAID_AUDIENCES`/`DEMO_AUDIENCES` in `lib/billing/plans.ts`), a Billing zone becomes a fifth top-level IA item for owners — not before.

---

# 5. Navigation System

## Purpose
To specify exactly how a user moves through Vytal at every viewport size, unifying the sidebar/bottom-bar pattern that already exists but is duplicated rather than shared cleanly.

## Principles
One navigation *model* (primary zones + contextual sub-nav + search/palette for the long tail), rendered through one shared component (`MemberNavigation.tsx` already proves this works — `variant: 'sidebar' | 'bottom'`), themed per brand context, reused by every shell.

## UX Philosophy
Navigation should never be the user's hardest decision on a screen. The existing `MemberNavigation` pattern — 4-5 icon+label items, sidebar on desktop/bottom-bar on mobile — is already correct and already the least-designed part of the product's problem. The gym-owner dashboard's internal `Tabs`-based navigation (not routed) is the piece that needs to graduate to this same model.

## Behaviour
- Desktop ≥ `md`: persistent left sidebar, icon + label, active-state indicated by accent-colored icon/text plus a left-edge accent bar (extend the existing pattern already implied by `IndividualShell.tsx`'s `md:flex md:flex-col md:w-60`).
- Mobile < `md`: fixed bottom tab bar, icon + short label, safe-area-aware (the existing `env(safe-area-inset-bottom)` pattern from `VyraFloatingButton` should be the standard for the bar itself, not just floating elements on top of it).
- Tablet: sidebar collapses to icon-only (label on hover/focus) rather than switching to bottom-bar prematurely — a genuinely new breakpoint behavior not yet in the codebase, specified here rather than left to `sm`/`md` defaults.
- **Gym Owner dashboard specifically:** promote its internal tab set (Attention/Members/Plans) to the shared sidebar nav pattern, with the existing `Tabs.tsx` component repurposed for genuine *within-page* segmentation only (e.g., filters within Members), not for top-level navigation.

## Visual Rules
Active item: accent-colored icon + label + a 2px left-edge (sidebar) or top-edge (bottom-bar) accent indicator. Inactive: `fg-secondary` icon/label. Badge/dot for unread notifications sits top-right of the relevant icon (see §19).

## Interaction Rules
Tapping the already-active nav item scrolls its content to top (standard, low-cost affordance to add). Sidebar items are real links (`<Link>`), never `onClick`-only — required for §4's deep-linkability rule and for accessibility (§ below).

## Accessibility
Nav is a `<nav aria-label="Primary">` landmark; current-page item carries `aria-current="page"`; bottom-bar icons have visible text labels (never icon-only, which the current `MemberNavigation` already gets right) and a minimum 44×44px touch target.

## Engineering Notes
`components/member/MemberNavigation.tsx` is the correct base to extend — do not fork it. `GymDashboardClient.tsx`'s tab-based internal nav should be refactored to consume it once Members/Plans/Attention become routes (see §7, §9).

## Anti-patterns
Do not create a second nav component for Trainer or Admin without first checking whether `MemberNavigation` plus a new `variant` covers it. Do not hide primary destinations behind a hamburger menu on any viewport — the five-or-fewer-item constraint exists precisely so this is never necessary.

## Future Expansion
A collapsed/pinned sidebar toggle (user preference, persisted like theme) is reasonable future work once desktop information density becomes a real complaint — not needed at current scope.

---

# 6. Application Shell

## Purpose
To specify the persistent frame — header, sidebar, content container, global overlays — every routed page renders inside, replacing today's situation where the Gym dashboard has no shell at all and Individual/Member each have their own near-duplicate.

## Principles
One shell component per product context (`GymShell`, reusing today's `GymMemberShell` pattern extended to the owner/trainer dashboard; `IndividualShell`, already correct), both composed from the same primitives (`MemberNavigation`, `ProductSwitcher`, a new `WorkspaceHeader`, `ToastProvider`, `VyraProvider`/`AIChatProvider`).

## UX Philosophy
A shell's job is to disappear. The user should feel like they're in "Vytal," not notice the chrome around whatever they're doing. The existing `IndividualShell`/`GymMemberShell` already achieve this for members; the gym-owner dashboard currently feels like a single dense page precisely because it has no shell — giving it one is the single highest-leverage structural change in this document.

## Behaviour
Every routed page (Gym owner, Trainer, Member, Individual, Admin) renders inside: a top `WorkspaceHeader` (breadcrumb/page title, global search trigger, notification bell, theme switcher, user/profile menu) + the role-appropriate `MemberNavigation` (sidebar/bottom-bar) + a consistent content container (max-width, consistent horizontal/vertical padding per §8) + global overlays mounted once at the shell level (`CommandPalette`, `VyraOverlay`/`AIChat`, `Toaster`, notification center panel).

## Visual Rules
`WorkspaceHeader` height: 64px desktop / 56px mobile, `surface` background, `border-b border-border`. Breadcrumb uses `Breadcrumb.tsx` (already exists, currently unused in-app — first real consumer). Content container: `max-w-7xl` for data-dense screens (Members, Admin), `max-w-3xl` for reading/decision screens (a single member's workspace tab, a workout session) — this two-width system is new and should be codified as `contentWidth.wide`/`contentWidth.narrow` tokens alongside the existing `lib/design/tokens.ts` `spacing.contentWidth`.

## Interaction Rules
Global overlays (Command Palette, VYRA, Notification Center) mount at the shell level exactly once and are opened via context (mirroring the existing, correct `VyraProvider` pattern) — never re-mounted per page.

## Accessibility
Shell provides the page's landmark structure: `<header>`, `<nav aria-label="Primary">`, `<main>`, and a **skip-to-content link** (currently missing everywhere — first `<a>` in the DOM, visually hidden until focused) jumping focus to `<main>`.

## Engineering Notes
Concretely: promote `app/gym-dashboard/page.tsx` to render through a new `GymShell` (composed the same way `app/individual/app/layout.tsx` composes `IndividualShell`) rather than `GymDashboardClient.tsx` owning 920 lines of both shell and content. This is a structural refactor, not a rewrite — the content logic inside `GymDashboardClient` is largely sound (per the audit) and should move, not be rebuilt.

## Anti-patterns
No page should implement its own header, its own max-width, or its own top-level navigation once this shell exists — that is the literal definition of the "no page should use its own layout" rule in the task brief. Admin is the one legitimate case for a visually denser shell variant, not a structurally different one.

## Future Expansion
A pinned/collapsible sidebar state and a "workspace switcher" (for gyms with multiple locations, not yet modeled in the data layer) are reasonable additions once the base shell ships.

---

# 7. Dashboard (Gym Owner / Trainer Home)

## Purpose
To answer, on load, with zero clicks: "what requires my attention today?" — the Attention tab's current framing, which this document endorses as the correct top-level mental model for the whole product, not just one tab.

## Principles
The dashboard is an **Action Centre**, not a report. Every element on it either surfaces something that needs a decision or confirms something is healthy — nothing is present purely as ambient data.

## UX Philosophy
`GymDashboardClient.tsx` already made the hardest correct call in the whole codebase: making "Attention" (not "Members") the landing tab. That decision should be the seed for the entire dashboard's redesign, not an isolated tab among equals. Concretely, the dashboard becomes: **Needs Attention** (the existing Intelligence Feed, `IntelligenceFeed.tsx`, promoted to the hero position it already occupies) → **Pending Actions** (existing `PendingCheckins` + the Plan Review/adaptation queue, unified into one "things waiting on you" strip) → **Business Health** (the existing KPI strip: Total Members, Plans Generated, This Month, Avg BCA Score — reframed as trend-aware, not raw counts) → **Positive Progress** (a currently-missing but data-available surface: the "positive" priority signals the Intelligence engine already computes, per `lib/intelligence/` scoring including a positive-consistency signal type, are filtered *into* the Attention feed today but deserve their own calm, separate "good news" zone rather than being buried among urgent items).

## Behaviour
On load: Needs Attention section renders first, sorted by the existing priority engine (urgent → high → medium → low), each card showing primary reason + evidence + recommended action, exactly as `IntelligenceFeed.tsx` already does — this does not change. New: a persistent "Pending Actions" strip above the fold unifies `PendingCheckins` (attendance approvals) and the adaptation/Plan Review queue (currently a separate tab) into one queue, since both are literally the same UX shape ("something is waiting for your yes/no"). Business Health KPIs move below the fold, each with a lightweight trend indicator (↑/↓ vs. prior period) computed from data already fetched for the KPI strip — no new endpoint required for the first version (see Engineering Notes).

## Visual Rules
Needs Attention cards use the existing priority-color system (`lib/design/tokens.ts` `priorityColor`) unchanged — it is already correct and well-reasoned (urgent/high/medium/low/positive). Positive Progress section uses `success` token exclusively, with a distinctly calmer, lower-contrast card treatment than Urgent/High — it should read as "no action needed, here's why that's good," not compete visually with the actionable feed above it.

## Interaction Rules
Every card in Needs Attention and Pending Actions has exactly one primary action button and a secondary "view member" / "dismiss" affordance — matching the existing acknowledge/actioned/dismiss workflow in `IntelligenceFeed.tsx`. Clicking a card's member name opens the Member Workspace (§9) at the relevant tab (e.g., a nutrition-adherence signal opens directly to the Nutrition tab) — a currently-missing deep-link behavior worth adding since the underlying data (which signal, which member) is already present in the card's props.

## Accessibility
Priority is never color-only — each card carries a text label ("Urgent", "Positive") alongside its color, which `IntelligenceFeed.tsx` already does correctly; preserve this. The Pending Actions strip is a `role="region" aria-label="Pending actions"` landmark so keyboard/screen-reader users can jump to it directly.

## Engineering Notes
No backend changes required for v1: `IntelligenceFeed`, `PendingCheckins`, and the adaptation-queue data are all already fetched by `GymDashboardClient.tsx`; this is a layout/composition change (unify two tabs' data into one page section) plus the shell promotion from §6. Trend indicators on KPIs can start as "vs. same period last month" computed client-side from data the KPI strip already has access to (member `created_at` timestamps, plan-generation timestamps) before any new analytics endpoint is justified.

## Anti-patterns
Do not add revenue/MRR/churn widgets speculatively — the audit confirms no billing-analytics data currently flows to this dashboard and gym/academy billing is still demo-only; inventing a metrics widget with no real data source violates "do not invent features." Do not turn Business Health into a generic BI dashboard — it stays four-to-six numbers, always tied to an available action ("Avg BCA Score dropping → see who" links into Members filtered by overdue reassessment, reusing the existing `bcaReassessmentOverdue` signal from `lib/signals/`).

## Future Expansion
Once gym/academy self-serve billing ships (§4), Business Health gains real revenue/churn metrics computed from the same billing state machine already built for Individual/Trainer (`lib/billing/plans.ts`).

---

# 8. Member Management

## Purpose
To let an owner or trainer find, understand, and act on their roster efficiently — currently the least-designed screen in the product relative to its importance, per the audit ("no pagination UI, no bulk actions, no CSV import, weak filtering").

## Principles
List views exist to get the user to the right individual record fast, or to act on a well-defined group — not to be read top-to-bottom. Filtering and search are first-class, not an afterthought text box.

## UX Philosophy
The current implementation (`GymDashboardClient.tsx` Members tab: flat table, substring search on name/email only, no filters, no pagination, no bulk actions, one-at-a-time member creation via modal) is functionally adequate for a small single-location gym and structurally insufficient for a multi-trainer gym at any real scale — exactly the gap this document should close, since member management directly gates how useful the Attention tab (§7) can be at scale (an owner can't triage forty flagged members if they can't also filter/segment the underlying roster).

## Behaviour
- **Search** expands from name/email substring to also match goal and assigned trainer.
- **Filters** (new): status (active/needs attention/flagged), assigned trainer, goal, plan status (has plan / no plan / plan pending review), join-date range — rendered as dismissible filter chips above the table, not a buried "advanced filters" panel.
- **Segments** (new, lightweight v1): a small set of saved filter presets seeded from existing signal types already computed by `lib/signals/` — "Needs Attention," "No Plan Yet," "Inactive 14+ Days," "New This Month" — each just a pre-applied filter, not a new data model.
- **Bulk actions** (new): row-selection checkboxes enabling bulk trainer reassignment (finally giving `POST /api/assign-trainer` — built, backend-complete, currently has zero UI call sites per the audit — its first real consumer) and bulk export.
- **Pagination**: real server-side pagination replacing the current 1000-row safety cap, using `components/ui/Pagination.tsx` (exists, unused here today) composed with `components/ui/Table.tsx`.
- **Create Member / Import**: keep the existing one-at-a-time modal flow (`+Member` → temp password display) as-is — it is correct and secure as designed — and add CSV import as an additive, optional bulk path for onboarding an existing roster, not a replacement.

## Visual Rules
Table rows use `components/ui/Table.tsx` primitives (already the correct shared primitive); status indicated via `Badge.tsx`/`Chip.tsx` (existing primitives), not custom per-cell styling. Filter chips use `Chip.tsx` with a dismiss (×) affordance.

## Interaction Rules
Clicking a row opens the Member Workspace (§9) as a routed page (`/gym-dashboard/members/[id]`), not the current drawer — see §9 for the accessibility/deep-linking rationale. Row checkboxes reveal a contextual bulk-action bar (reassign trainer, export, tag) only when ≥1 row is selected, matching standard bulk-selection UX and avoiding a permanently-visible-but-usually-disabled toolbar.

## Accessibility
Table has proper `<th scope="col">` headers (verify `Table.tsx` sets this — flagged as an engineering check, not assumed). Filter chips and bulk-action bar are keyboard-operable and announce state changes (e.g., "3 members selected") via an `aria-live="polite"` region — a new pattern for this page, consistent with the live-region gap noted in §27.

## Engineering Notes
Server-side pagination and the expanded filter set both require query changes to the roster fetch in `app/gym-dashboard/page.tsx` (currently a flat capped query) — a backend-adjacent but UI-driven change, allowed under this document's "presentation and interaction, plus UI integration" scope. Trainer visibility filtering (`lib/services/permissions.ts` — `trainerVisibilityOrFilter`, `getVisibleMemberIds`) already exists and must continue to gate every query and every bulk action described above; a trainer bulk-selecting members must never be able to select or reassign a member outside their existing visibility scope.

## Anti-patterns
Do not build a generic "advanced filter builder" — five to seven well-chosen filters plus segments cover the real need; a query-builder UI is exactly the kind of complexity this document's Product Philosophy (§2) warns against. Do not let bulk trainer-reassignment bypass the permission checks that already gate single-member reassignment.

## Future Expansion
Once member count per gym grows meaningfully, virtualized table rendering becomes worth the complexity; not justified at current scale.

---

# 9. Member Workspace

## Purpose
To make "everything about one member" feel like one continuous record, replacing today's split between a staff-facing drawer (plan-focused only) and the member's own multi-tab app (which has attendance, progress, and gamification the staff view lacks entirely).

## Principles
One member, one workspace, one URL. Every facet of that person — assessment, workout, nutrition, progress, attendance, timeline, notes — is a tab within that workspace, never a disconnected page or a separate drawer instance.

## UX Philosophy
The audit's clearest structural gap: today, opening a member from the roster gives an owner/trainer a drawer with Assessment/Workout/Nutrition/Edit/History tabs, but **no attendance calendar, no progress charts, no timeline** — data that exists and is already built for the member's *own* view (`ProgressTab.tsx`, `AttendanceHeatmap.tsx`) but is never reused for the staff view. This is precisely the "no disconnected pages, no duplicated information" failure mode the brief calls out, and it is fixable largely through reuse, not new construction — both `ProgressTab` and `AttendanceHeatmap` already accept the data shapes a staff view would need to pass in.

## Behaviour
The Member Workspace becomes a routed page (`/gym-dashboard/members/[id]`, replacing the drawer — see §8) with tabs: **Overview** (new — a summary combining the existing quick-stat grid, streak badge, and the top 1-2 active Intelligence signals for this member, so a staff member lands on "the same interpretation the Attention card already gave them," with a link back to that context if they arrived via §7's deep link), **Workout**, **Nutrition**, **Progress** (newly reused from the member app, read-only for staff), **Attendance** (newly reused `AttendanceHeatmap`, read-only), **Assessments** (existing `AssessmentTab`), **Plans** (merging today's Edit Plan + Plan History tabs — see §15), **Notes** (new — promotes the existing per-signal staff-note capability in `IntelligenceFeed` into a general running note thread for the member, since staff clearly already want to leave notes, just currently only in the context of an intelligence signal). **Communication/Timeline** remain explicitly **not built** in this version — the audit found no messaging system anywhere in the codebase, and inventing one is out of scope for a presentation-layer spec; this document flags it as Future Expansion (below) rather than inventing it now, per the brief's "never invent features that don't fit."

## Visual Rules
Tabs use `components/ui/Tabs.tsx` (the correct existing primitive, now used for genuine within-page navigation as intended per §5). Workspace header shows member name, avatar (`Avatar.tsx`), key status badges (streak, plan status), and the primary action relevant to the active tab (e.g., "Generate New Plan" on the Plans tab).

## Interaction Rules
Switching tabs updates the URL (`?tab=progress`) so a specific tab is linkable — required for §7's "open directly to the Nutrition tab" deep-link behavior. Read-only reused components (Progress, Attendance) render identically to the member-facing version but without the member's own primary actions (no "log a set" button in the staff view of Progress).

## Accessibility
Promoting drawer → route directly fixes a real accessibility gap: a drawer-only pattern is not reliably reachable via direct link, browser back/forward, or screen-reader landmark navigation the way a routed page with `<main>` is. This is the concrete justification for the structural change, not a stylistic preference.

## Engineering Notes
This is the highest-reuse section in the entire spec: `AssessmentTab`, `WorkoutTab`, `NutritionTab` are already shared between staff and member contexts via the `context: 'gym' | 'individual'` prop pattern the audit confirmed exists — `ProgressTab` and `AttendanceHeatmap` need the same treatment (accept a `readOnly`/`viewerRole` prop rather than assuming "the logged-in user is the member"). Permission checks (`assertCanAccessMember`) gate the route itself, same as today's drawer.

## Anti-patterns
Do not build a second progress-chart component or a second attendance-heatmap for the staff view — reuse per Engineering Notes. Do not build a full messaging/communication system to fill the gap noted above; that is a scope decision for product, not something this presentation-layer document should invent.

## Future Expansion
Communication (trainer-to-member messaging) and a true cross-domain Timeline (a single reverse-chronological feed of check-ins, plan changes, assessments, and notes) are real, identified gaps — recommended as the next product-scoping exercise after this spec ships, not as something to build speculatively now.

---

# 10. Workout Experience

## Purpose
To preserve and polish what the audit found to be **the single most mature, fully-built feature in the entire product** — a real tracked-session state machine with no equivalent gaps — rather than redesigning it from a blank page.

## Principles
This is the one domain where the instruction is primarily *don't break it, refine its edges*. `WorkoutLoggerScreen.tsx` already embodies every Global Product Objective in the brief: one screen, one question ("what's my next set"), one primary action, calm hierarchy, real completion states.

## UX Philosophy
The existing exercise-by-exercise carousel, wall-clock-anchored `RestTimer`, modality-aware `SetRow`, and the four-state session model (pending/completed/skipped/abandoned) are the reference implementation the rest of the product's "workflow" screens (Nutrition, Progress interactivity) should be measured against. The one real UX gap the audit surfaces: `WorkoutTab.tsx`'s plan-display view has its own local, non-persisted "mark day complete" checkbox that is disconnected from the real tracked-session data below it — a source of user confusion (two different "complete" states on the same screen) that should be resolved, not two independent features left standing.

## Behaviour
Remove the local-only "mark complete" checkbox from the plan-display view entirely; instead, each day's card reflects real session status (not started / in progress / completed / abandoned) sourced from the same data `WorkoutHistoryList` already reads, with "Start Workout" as the single action when a day hasn't been started and "View Summary" when it has. The legacy-plan blocked-state banner (shown when a plan predates the tracked-session format) is correct UX (explicit, honest, no silent guessing) and should be preserved verbatim, restyled only to match §3's visual system.

## Visual Rules
Keep `components/workout/palette.ts`'s existing modality-aware coloring; apply §3's typography-first principle to `WorkoutSummaryView` specifically — the summary screen is a natural home for a stronger visual "win" moment (see §17, Success States) that the current implementation under-invests in relative to how much work the logger does to earn it.

## Interaction Rules
`RestTimer`'s wall-clock anchoring (already correct — survives backgrounded tabs) and skip-with-reason flow are preserved unchanged. Add haptic-equivalent visual/motion feedback (a brief scale+glow per §26) on set-save and exercise-complete, consistent with the Interaction Blueprint's "confirm, don't decorate" motion principle.

## Accessibility
Timer countdowns must be exposed to assistive tech via an `aria-live="polite"` region announcing at meaningful intervals (not every second — that would be disruptive), not purely visual as today. Set-logging inputs need explicit `<label>`s (verify against `SetRow.tsx`) matching the modality (load/reps/duration).

## Engineering Notes
No new logger, ever — the existing in-code comment forbidding a second workout logger is the correct precedent for every other domain in this document. Changes here are: (1) delete the disconnected local-only completion checkbox in `WorkoutTab.tsx`, (2) wire the plan-display day cards to real session-status data, (3) apply the shared token/motion system, (4) add the `aria-live` timer announcement.

## Anti-patterns
Do not touch the session state machine, the rest-timer wall-clock logic, or the modality-aware set fields — these are correct and load-bearing. Do not build a second "workout builder" UI distinct from the AI-generated plan pipeline.

## Future Expansion
Once nutrition (§11) gains real interactive logging, the two domains' "session" concepts (a workout session vs. a logged meal) could share a generalized "logged activity" pattern — not needed until nutrition logging exists.

---

# 11. Nutrition Experience

## Purpose
To close the gap the audit identified plainly: nutrition today is a **rich, read-only plan viewer with zero compliance or logging interactivity** — the weakest-built of the three core member-facing domains relative to what workout achieves.

## Principles
Nutrition should reach parity with Workout's interaction model: not by copying workout's UI, but by applying the same underlying idea — a plan is a starting point, and the product should track what actually happened against it, then interpret the gap.

## UX Philosophy
`NutritionTab.tsx`'s current content (daily calorie ring, macro cards, full meal-by-meal breakdown, alternatives, hydration, supplements) is genuinely well-designed *as a reference document* — the redesign here is additive, not a rebuild of what's there. The missing piece is the loop: plan → what did you actually eat/follow → adjusted guidance. Today that loop only exists indirectly, through the weekly self-report check-in's `nutrition_adherence_score`.

## Behaviour
Add a lightweight, low-friction compliance affordance directly on each meal card: a three-state tap (Followed / Modified / Skipped) per meal per day — explicitly **not** a full food diary or photo log (which would violate `phase-0.1`'s "logging is a means to a model, never the primary loop" principle and the product-boundary against becoming "a calorie-logging-obsessed app"). This tap-state feeds the same adherence signal the weekly check-in already partially estimates, making the existing `nutritionAdherenceLow` signal (`lib/signals/`) more accurate without asking the user to become a food logger. Meal alternatives ("pick any one option") remain exactly as built — genuinely good, flexible UX — with the compliance tap applying to whichever option was actually chosen.

## Visual Rules
Compliance state uses the existing `success`/`warning`/`fg-muted` tokens (Followed/Modified/Skipped respectively) as a small inline control on each meal card — not a separate screen, not a modal, so it stays a five-second action embedded in the existing reading flow.

## Interaction Rules
Tapping a compliance state is optimistic (updates instantly, syncs in background) and reversible (tap again to change) — matching the low-friction, non-punitive tone the Gamification principles (§ implicit in Progress, §12) require everywhere in the product.

## Accessibility
Compliance tap-targets meet the 44×44px minimum; state is conveyed by icon + text + color together, never color alone (consistent with §7's priority-badge rule).

## Engineering Notes
This requires one new small data model (a per-meal, per-day compliance record) and a lightweight write endpoint — the only section in this document proposing new backend surface area, and it's minimal by design specifically to respect the "do not touch business logic/schema" boundary as narrowly as possible while still closing a real, audited product gap. If backend scope is out of bounds for the current engagement, the fallback is to ship the UI affordance wired to the existing weekly check-in's adherence field as a stopgap, clearly flagged as provisional.

## Anti-patterns
Do not build a macro/calorie logging keyboard, a barcode scanner, or a food database search — these would directly violate `phase-0.1`'s explicit boundary against becoming a MyFitnessPal-style logging product, which this document treats as binding across the whole product, not just Individual.

## Future Expansion
Once compliance data accumulates, the Intelligence layer (§16) can surface meal-specific patterns ("you consistently skip breakfast on training days") the same way it already surfaces workout and attendance patterns.

---

# 12. Progress

## Purpose
To make a member's trajectory legible at a glance, building on what the audit found to be a solid, DB-backed foundation (real streaks, real badges, real trend cards) held back mainly by minimal charting.

## Principles
Progress should show trend and meaning together — a number moving is not itself insight; the product should say what it means, per §2's "intelligence before information."

## UX Philosophy
`ProgressTab.tsx`'s architecture (trend cards with sparkline + delta-vs-first-reading, report history, `AttendanceHeatmap`, `MyGamification`'s streaks/badges) is the right set of ingredients; the audit's main critique is presentation quality (hand-rolled SVG sparklines, no goal-vs-actual trajectory view) rather than missing functionality.

## Behaviour
Replace hand-rolled SVG sparklines with a small shared charting approach (see Engineering Notes) applied consistently: trend line + a visible target/goal marker where a goal exists, so "Body Fat: 18.2% ↓1.1%" becomes visually anchored against where the member is trying to go, not just where they've been. Add a **Weekly Recap** surface (the audit found `WeeklyRecapCard.tsx` already exists in `components/member/` — verify its current usage and promote it to a first-class part of the Progress tab if it is not already surfaced there) summarizing the week's training consistency, nutrition compliance (once §11 ships), and any milestone reached, in the same non-punitive tone as Gamification (§ below).

## Visual Rules
One consistent chart visual language across all trend cards (line color = accent gradient only when the metric is the "hero" metric for the screen; muted `fg-secondary` line otherwise) — follow the dataviz skill's palette/contrast guidance rather than the metric-specific ad hoc colors currently in use.

## Interaction Rules
Tapping a trend card expands it (using `Drawer.tsx` or an inline expand, not a full page navigation) to show the full report history table already built, rather than requiring a separate navigation.

## Accessibility
Charts need a text-equivalent summary (e.g., an `aria-label` stating the trend in words: "Body fat percentage, down 1.1 percent since first reading") since sparklines are not reliably interpretable by screen readers.

## Engineering Notes
No charting library is currently a dependency; introducing one (a lightweight SVG-based option consistent with the existing hand-rolled approach's footprint, not a heavy dependency) is a reasonable, scoped addition — evaluate against bundle-size impact per §29 before adopting.

## Anti-patterns
Do not add vanity metrics with no goal or action attached — every chart must answer "is this good, and what should I do about it," consistent with §2.

## Future Expansion
Goal-setting UI (letting a member set an explicit target weight/body-fat, currently absent from the data model per the audit) would meaningfully upgrade this section once available.

---

# 13. Assessments

## Purpose
To present BCA/InBody assessment data and history as a trustworthy, explainable record — the evidentiary backbone the Intelligence layer (§16) cites when it says "your body fat trend has moved."

## Principles
An assessment is a data point in a trend, never presented in isolation without its context (prior readings, what changed, what it means for the current plan).

## UX Philosophy
`AssessmentTab.tsx` is shared correctly between staff and member views already (per the audit) — this is the right pattern; Assessments should stay a thin, shared, well-labeled data-presentation layer rather than growing bespoke logic per audience.

## Behaviour
Each assessment entry shows: date, source (manual entry / InBody upload / extracted), full metric set, and — new — an inline one-line delta summary versus the prior reading ("Body fat -0.8% since your last scan, 34 days ago"), reusing the same delta-computation the Progress trend cards already perform, so the two surfaces never disagree.

## Visual Rules
Consistent with Progress (§12) — same metric-color conventions, same typographic hierarchy for numbers-with-units.

## Interaction Rules
Upload flow (`upload-inbody`, `extract-inbody` APIs already exist) should show clear processing/extraction state (see §22, Loading States) since OCR/extraction is not instantaneous — currently a gap worth closing with a proper loading state rather than a blocking spinner with no context.

## Accessibility
Upload control is keyboard-operable and announces success/failure via the existing toast system with an accompanying non-color status indicator.

## Engineering Notes
Reuses `lib/services/score.ts` (Vytal Score) and existing InBody extraction endpoints — no new backend surface needed.

## Anti-patterns
Do not let the upload/extraction flow silently fail into a generic error state — the specific reason (bad photo quality, unsupported report format) should surface per §23, Error Handling.

## Future Expansion
Direct wearable/scale integrations, when added, feed into this same Assessments record rather than becoming a parallel data source — consistent with `phase-0.1`'s "integrations are additive" principle.

---

# 14. Attendance

## Purpose
To make check-in simple for members and low-effort to approve for staff — already a reasonably complete feature per the audit (QR-based owner-generated check-in, member-initiated request-and-approve flow, heatmap visualization).

## Principles
Attendance is a trust signal feeding Intelligence (§16), not an end in itself — its UI should stay lightweight and get out of the way.

## UX Philosophy
The existing dual model (QR scan for walk-in convenience, "Request Check-in" for edge cases requiring approval) is sound and should be preserved. The rotating 60-second QR code (`generateQR`) is a good security-conscious detail worth keeping exactly as-is.

## Behaviour
No structural changes recommended. Apply §6/§8's shell and Member Workspace promotion so the existing `AttendanceHeatmap` (today member-only) becomes visible read-only within staff's Member Workspace (§9) — the only behavioral change this section calls for.

## Visual Rules
Heatmap coloring follows the dataviz skill's sequential-palette guidance (intensity = check-in presence), consistent across both member and staff (read-only) renderings.

## Interaction Rules
`PendingCheckins`' existing 20-second polling approve/reject pattern is acceptable for current scale; flag for replacement by a push/notification-driven update once the Notification Centre (§19) ships, rather than two competing real-time mechanisms.

## Accessibility
QR modal includes a text fallback (a manually-enterable short code) for members without a working camera — currently unconfirmed in the codebase; verify and add if missing.

## Engineering Notes
`lib/services/attendance.ts` and `lib/checkins/` are sound; this section is UI-reuse only, per §9.

## Anti-patterns
Do not add multi-location/geofencing UI speculatively — no data model supports it today (per the audit), and it is out of scope until the backend does.

## Future Expansion
Once the Notification Centre exists, pending check-in requests should generate a notification rather than relying solely on the dashboard's polling widget.

---

# 15. Plans

## Purpose
To resolve the naming and structural overlap the audit flagged explicitly: "plans" today means AI-generated workout/nutrition plans in most of the product, and separately means billing/subscription tiers in `lib/billing/`. This section governs the former only.

## Principles
An (AI Training/Nutrition) Plan is always presented as **current state + full provenance** — who/what changed it, when, and why — never as an opaque document.

## UX Philosophy
The existing Plan History view (`/api/plans/[id]/history`, showing change source — AI Generation / Owner Edit / Trainer Edit / Admin Edit / AI Recommendation — with reason, author, date) is a genuinely strong explainability feature the audit found already built and correct; it should be the model for provenance UI everywhere else intelligence touches a plan (including §16's adaptation queue, which is really "a pending plan history entry awaiting approval" and should be visually unified with this history view rather than living as a structurally separate tab, per §9's "Plans" tab merge.

## Behaviour
Merge today's "Edit Plan" (raw JSON/markdown textareas) and "Plan History" into one Plans tab within the Member Workspace: current plan (rendered via the existing `WorkoutTab`/`NutritionTab`/`AssessmentTab` display components, not raw JSON, for the *default* view) with an explicit "Edit raw" affordance for staff who need it, and history as a collapsible timeline beneath. The Plan Review/adaptation queue (§7, §16) becomes the "pending" state of this same timeline — an AI-proposed change appears here, in-place, as a pending entry with Approve/Reject, rather than in a separate top-level tab.

## Visual Rules
Provenance entries use consistent iconography per source (AI Generation / Owner Edit / Trainer Edit / Admin Edit / AI Recommendation) — five fixed icon+label pairs, defined once, reused in both the dashboard queue (§7) and this timeline.

## Interaction Rules
Approving a pending AI proposal from within the Plans tab (not just from the dashboard queue) closes the loop for staff who are already looking at a specific member rather than forcing a context switch back to the dashboard.

## Accessibility
Raw-JSON edit mode is explicitly an escape hatch for power users, not the default reading experience — the default view must always be the same accessible, structured rendering members see.

## Engineering Notes
`PATCH /api/plans/[id]` and `/api/plans/[id]/history` already support this merge with no backend change — purely a frontend information-architecture consolidation.

## Anti-patterns
Never use the word "plan" unqualified in UI copy where billing/subscription plans could also be meant — always "Training Plan," "Nutrition Plan," or "Subscription" explicitly, per §4.

## Future Expansion
A plan-comparison view (side-by-side diff between two historical versions) is a natural next step once the timeline UI above exists.

---

# 16. Intelligence

## Purpose
To specify how Vytal's genuinely sophisticated signals/prioritization engine (`lib/signals/`, `lib/intelligence/`) — the audit's standout finding, "the most sophisticated part of the product" — surfaces throughout the product, per the brief's explicit instruction: **do not build a separate intelligence product; embed it naturally.**

## Principles
Every intelligence surface must be explainable (evidence + reasoning, always visible on request), actionable (a recommended next step, never a bare observation), and non-alarmist (urgency reflects real signal severity, not manufactured to drive engagement) — directly inheriting `phase-0.1`'s AI principles, generalized to the whole product.

## UX Philosophy
The existing 11 rule-based signal types and additive, documented scoring model (severity + multi-signal bonus + escalation bonus + unreviewed bonus → five priority tiers) already satisfy the brief's "no fake mathematical precision — deterministic and explainable" standard. The work here is distribution: today, intelligence lives almost entirely in the Attention tab and the (soon-to-be-stubbed, per Individual's audit finding) Insights page. Vytal OS embeds it at the point of relevance instead: a nutrition-adherence signal shows inline on the Nutrition tab it's about (§11), an attendance-decline signal shows on the Attendance view (§14), a BCA-overdue signal shows on Assessments (§13) — in addition to, not instead of, the aggregated Attention feed.

## Behaviour
Each domain screen (Nutrition, Workout, Progress, Attendance, Assessments) gets a single, optional, dismissible inline banner (`CoachTip.tsx` — already exists, already used for the streak-milestone case in Progress, correct component to generalize) when an active signal exists for that specific domain and that specific member/viewer. This is additive: dismissing it in context marks the same underlying signal record acknowledged that the Attention feed already tracks — one source of truth, multiple surfaces.

## Visual Rules
Inline `CoachTip` banners use the same priority-color system as the Attention feed (§7) at reduced visual weight (a single-line banner, not a full card) — proportionate to appearing inside content the user is already reading, not interrupting it.

## Interaction Rules
Dismissing an inline tip and dismissing the same signal from the Attention feed are the same action (same API call, `dismissed` state) — never two independent dismiss states for one underlying signal.

## Accessibility
`CoachTip` banners are `role="status"` (polite, non-interrupting) so they're announced without stealing focus — appropriate for advisory, non-blocking content.

## Engineering Notes
No changes to `lib/signals/` or `lib/intelligence/` scoring logic — this section is entirely about *where* already-computed signals render, reusing `CoachTip.tsx` and the existing acknowledge/dismiss API.

## Anti-patterns
Do not create a second "Intelligence" section/page — the brief is explicit on this point, and the audit confirms this restraint is already partially in place (Individual's "Insights" page is honestly stubbed rather than faked, which is the right call, not a gap to panic-fill with invented content). Do not let inline tips become so frequent they read as nagging — cap at one tip per screen, matching "one primary action per screen."

## Future Expansion
Individual's stubbed "Insights" page (§ referenced in the audit as an intentional Phase 2–4 placeholder) is real, scoped future work per `docs/product/phase-0.5-vytal-individual-intelligence-architecture.md` — this document does not attempt to design it, since it already has a dedicated planning doc.

---

# 17. VYRA

## Purpose
To specify VYRA's presence across the product consistently with what the audit found already built and correct on Individual — full streaming chat, mutation proposals with explicit approval, a state-driven abstract "orb," reduced-motion support — and to extend that same *quality bar*, not necessarily the same capability set, to Gym.

## Principles
VYRA never becomes a floating generic chatbot. She appears with intention (a deliberate trigger, never an unsolicited popup), always grounded in the specific member/context she's discussing, and her capability is honestly scoped per product (Individual: can propose mutations; Gym: read/advise-only today, per `productAccess.ts`'s existing capability gating) — never implying she can do more than she can.

## UX Philosophy
`VyraOrb.tsx` + `VyraOverlay.tsx` are the reference implementation: an abstract, state-driven visual (idle/listening/thinking/insight/adaptation) rather than a mascot/avatar, a responsive glass panel (bottom sheet mobile, right panel desktop), and proposal cards that show "what changes / why / what stays the same" before any mutation applies. This is the correct interaction language for every state the brief asks for (thinking, teaching, celebration, waiting, listening) — the states already largely exist; what's missing is a **teaching state** (explanation-card mode, distinct from a proposal card — for "here's why your calorie target changed" style explanations that aren't asking for approval) and a **celebration state** (tying into Gamification, §12) visually distinct from `insight`.

## Behaviour
Add two new `VyraVisualState` values to the existing `idle | listening | thinking | insight | adaptation` set: `teaching` (triggered when VYRA is delivering a grounded explanation with evidence, not a proposal — reuses the proposal card's evidence-citation UI pattern but without Approve/Reject, since nothing is being changed) and `celebrating` (triggered on milestone events already computed by Gamification — streak thresholds, badge earned — a brief, warm, non-intrusive visual state, never a modal interruption). On Gym, `AIChat.tsx` continues as the correct capability-reduced surface (no mutation proposals, since `productAccess.ts` already denies that capability there) but should adopt the same orb/glass visual language rather than its current separate styling, so a member moving between products (or a trainer using both) doesn't perceive two different assistants.

## Visual Rules
One orb component, `context`-themed (already correct), extended with `teaching`/`celebrating` state visuals following the same animation-state pattern as existing states in `VyraOrb.tsx`.

## Interaction Rules
VYRA opens only via: the persistent floating trigger (existing, correct — deliberately not a nav tab), a contextual "Ask VYRA about this" affordance attached to specific content (e.g., a signal card, a plan change — new, small, consistent affordance to add across §16's inline tips and §15's plan history entries), or a proactive `teaching` surfacing tied to a specific, real event (a material plan change, per `phase-0.1`'s "material change must be surfaced with reasoning" rule) — never a time-based or engagement-based popup.

## Accessibility
Preserve existing `role="dialog" aria-label="VYRA"`, close-button labeling, and `useReducedMotion()` handling. Add: streamed response text should live in an `aria-live="polite"` region (currently a plain `<div>` per the audit — a real, specific gap) so screen-reader users receive the response as it completes rather than not at all.

## Engineering Notes
`lib/vyra/types.ts`'s shared message/proposal shapes (already explicitly documented as shared between Individual and Gym) are the correct foundation for the `teaching` state — an explanation is structurally a proposal-shaped object with no mutation attached, not a new data model.

## Anti-patterns
Never let VYRA become a persistent chat bubble that's always visible and inviting interruption — the current deliberate absence of that pattern (per audit: "not a 6th nav tab") is correct and must be preserved. Never let the Gym `AIChat` surface imply mutation capability it doesn't have.

## Future Expansion
The brief asks for "architecture for future mascot animations" — the existing abstract-orb-with-state-driven-animation pattern (React state → Framer Motion variant, no 3D despite `three`/`@react-three/fiber` being installed and deliberately unused here per an existing code comment) is already the correct extensible architecture; a future richer mascot would swap the orb's visual implementation without changing the state machine or provider/trigger plumbing around it.

---

# 18. Search

## Purpose
To make Search a first-class navigation tool per the brief, activating a component the audit found **fully built and completely dormant**: `components/ui/CommandPalette.tsx` exists, is accessible, is themed — and is imported nowhere outside its own file.

## Principles
Search and the Command Palette are one system with two entry points (a visible search trigger, and ⌘K/Ctrl+K), not two separate features.

## UX Philosophy
This is the highest-leverage, lowest-risk item in this entire specification: the primitive is done. The work is wiring — mounting it at the shell level (§6), assembling its `items: CommandPaletteItem[]` from real data, and adding the keyboard listener. No new component design is required to satisfy the brief's Global Search and Command Palette sections; they are, structurally, the same feature request against the same dormant asset.

## Behaviour
Mount `CommandPalette` once in `GymShell` and `IndividualShell` (§6), triggered by: the `WorkspaceHeader`'s search icon/input (click), and a global `⌘K`/`Ctrl+K` keydown listener (new, small addition). Assemble `items` from: static navigation destinations (every top-level and second-level route, per §4/§5's IA), a live member search (typing filters/queries the roster the same way §8's Members search does, surfaced as results with a "Members" group header), recent searches (persisted client-side, last 5), and — once the underlying data models support it — Plans, Reports, and Attendance results. Natural-language search (per the brief's "prepare support for") is explicitly a data-layer and ranking concern beyond this document's scope; this document specifies only that the `CommandPaletteItem` shape and grouping should not preclude a future NL-ranked result set being dropped in without a UI rework.

## Visual Rules
Results grouped by type (Commands / Navigate / Members / Recent), each with a small category label — reuses `CommandPalette.tsx`'s existing list/option rendering, just with grouped items instead of a flat list.

## Interaction Rules
Existing arrow-key roving, Enter-to-select, Escape-to-close, and focus-restore-on-close behavior (already correctly implemented) carry over unchanged. New: typing while the palette is closed does not open it (avoid accidental triggers) — only the explicit trigger or keyboard shortcut opens it, consistent with "she should never interrupt unnecessarily" spirit applied to Search as well as VYRA.

## Accessibility
Existing ARIA implementation (`role="dialog"`, `role="combobox"`, `role="listbox"`/`role="option"`, `aria-activedescendant`) is already correct — preserve verbatim. Add a visible ⌘K hint in the header search trigger so keyboard users discover the shortcut without needing to already know it.

## Engineering Notes
Zero component changes required to ship v1 — this is entirely: (1) shell-level mount, (2) `items` data assembly from existing route/member data, (3) one `useEffect` keydown listener. The lowest-cost, highest-visibility deliverable in this entire specification.

## Anti-patterns
Do not build a second search UI (a separate header search dropdown, a separate "quick find") — the Command Palette is the one search surface, per the brief's own framing ("search should become a first-class navigation tool," singular).

## Future Expansion
Natural-language query parsing ("show me members who haven't checked in this week") is a real, valuable extension once a query-understanding layer exists — the `CommandPaletteItem`/grouping architecture specified above should not need to change shape to accommodate it.

---

# 19. Notifications

## Purpose
To design the notification center architecture the audit found **entirely absent** (no bell icon, no notification feed/inbox model anywhere in the codebase — only transient `react-hot-toast` toasts), per the brief's explicit instruction to implement the UI architecture without requiring backend events that don't yet exist.

## Principles
Notifications are for things that happened while the user wasn't looking and still matter when they return — distinct from Toasts (§ this section vs. existing `Toast.tsx`), which confirm the result of an action the user just took, in the moment, and then disappear.

## UX Philosophy
The product already has real candidate notification sources (a new Intelligence signal firing, a pending check-in request, an AI plan-adaptation proposal awaiting review) that today only surface if the user happens to be looking at the dashboard — the Notification Centre's job is to make those persistent and discoverable from anywhere in the shell, not to invent new notification types.

## Behaviour
A bell icon in `WorkspaceHeader` (§6) with an unread-count badge opens a `Popover`/`Drawer`-based panel (reuse `Popover.tsx`/`Drawer.tsx`, existing primitives) listing notifications grouped by recency (Today / Earlier), each with: type icon, one-line summary, timestamp, read/unread state (dot), and — critically — a direct link into the relevant context (a new Intelligence signal links into the Attention feed or the specific member's workspace tab, per §7/§9's deep-linking). "Mark all read" sits in the panel header. Priority levels reuse the same five-tier system as Intelligence (§16) for any intelligence-sourced notification, so visual language stays consistent rather than inventing a parallel severity system.

## Visual Rules
Unread indicator: a small accent-colored dot on the item and a count badge on the bell icon (`Badge.tsx`), cleared on read — no separate "notification" color introduced; reuses existing priority/accent tokens.

## Interaction Rules
Opening the panel does not mark everything read automatically (a common anti-pattern that discourages actually reading notifications) — items mark read individually on click/view, or in bulk only via the explicit "Mark all read" action.

## Accessibility
Bell button has `aria-label="Notifications, {n} unread"` (dynamic count in the label, not just a visual badge); panel is `role="region" aria-label="Notifications"`; new-notification arrival (if real-time) should not auto-announce via `aria-live="assertive"` (too disruptive) — use `polite` at most, or rely on the badge count alone.

## Engineering Notes
Per the brief, implement the UI architecture without inventing a backend event bus: build the panel, the data shape (`Notification { id, type, priority, summary, href, read, createdAt }`), and a client-side hook (`useNotifications()`) that can initially be backed by **polling the same data Intelligence/PendingCheckins already fetch** (client-side derivation, no new backend), architected so a future real push/webhook-driven backend can swap in behind the same hook without a UI change.

## Anti-patterns
Do not build push-notification/webhook infrastructure as part of this UI work — explicitly out of scope per the brief ("do NOT implement backend events if unavailable"). Do not let the panel duplicate the Attention feed wholesale — it surfaces *new* items since last viewed, not the full always-present feed.

## Future Expansion
Once a real event/webhook backend exists, `useNotifications()`'s polling implementation is replaced by a subscription — the panel component itself does not need to change.

---

# 20. Tables

## Purpose
To specify one consistent behavior layer (sort, filter, paginate) on top of the existing structural-only `Table.tsx` primitive, which the audit confirmed is deliberately "visual only" with sort/filter/pagination left as a per-page concern today.

## Principles
Every data table in the product — Members (§8), Report History (§13), Admin lists — should sort, filter, and paginate the same way, using the same interaction pattern, even though each renders different columns.

## UX Philosophy
`Table.tsx`'s minimalism was a reasonable v1 choice; at Vytal OS's scope (a real Members list with filters and bulk actions per §8), leaving sort/filter/paginate to be reinvented per page is exactly the "duplicate components" anti-pattern the brief warns against.

## Behaviour
Introduce one composed pattern — not necessarily a single new heavyweight `DataTable` component, but a consistent recipe: `Table` (existing) + `Pagination` (existing, currently unused) + a new small `useSortableColumns()` hook + the filter-chip pattern from §8 — documented and reused identically across Members, Report History, and Admin. Column headers with sort support show a sort-direction indicator and are keyboard/click-activatable.

## Visual Rules
Sortable column headers use a small chevron icon (lucide, consistent with the rest of the icon system) appearing on hover/focus and persistently once active.

## Interaction Rules
Sorting is client-side for small result sets (Report History) and server-side once pagination is server-side (Members, per §8) — the UI pattern (click header → sort) is identical either way; only the data-fetching implementation differs.

## Accessibility
Sortable headers use `aria-sort="ascending"|"descending"|"none"` on the relevant `<th>`; row-selection checkboxes (for bulk actions, §8) have accessible labels referencing the row's identity ("Select {member name}"), not a bare unlabeled checkbox.

## Engineering Notes
`components/ui/Table.tsx` and `Pagination.tsx` need no structural changes — this section specifies the composition pattern and the one new hook (`useSortableColumns`) that makes reuse consistent rather than reinvented per page.

## Anti-patterns
Do not adopt a heavy third-party data-grid library (e.g., `@tanstack/react-table`) unless the composed pattern above proves genuinely insufficient at real scale — the existing primitives are enough for the product's actual data density.

## Future Expansion
Column visibility toggles and saved table views are reasonable additions once Admin or Members tables grow enough columns to warrant them — not needed at current scope.

---

# 21. Forms

## Purpose
To specify consistent form UX across the product, closing the audit's finding that shared primitives (`Input`, `Select`, `Checkbox`, etc.) exist and are well-built but adoption is **partial** — some pages (e.g., `BookDemoForm.tsx`) hand-roll their own input styling instead.

## Principles
Every form in the product uses the shared `components/ui/` form primitives, with no exceptions for "just a marketing form" — the visual/behavioral inconsistency the audit found between marketing forms and app forms is exactly the "page-specific design system" anti-pattern the brief prohibits.

## UX Philosophy
The existing primitives already encode real, hard-won UX decisions worth protecting: `Input`'s `text-base`-on-mobile rule (prevents iOS auto-zoom, per explicit code comments in both `Input.tsx` and `BookDemoForm.tsx` — ironic that `BookDemoForm` documents the rule but doesn't consume the shared component that enforces it), `Select`'s deliberate use of the native `<select>` for free accessibility. These decisions should propagate by *using the primitive*, not by re-documenting the same comment in every bespoke form.

## Behaviour
Audit and migrate every hand-rolled form (starting with `BookDemoForm.tsx`, per the audit's specific example) to consume `Input`/`Select`/`Checkbox`/`Radio`/`Switch`/`DatePicker` from `components/ui/`. Client-side validation continues as native controlled-state + hand-written validators (no new form library — `react-hook-form`/Formik are correctly absent per the audit, and introducing one now would be scope creep beyond a presentation-layer spec); the change here is only which input components render the fields, not the validation architecture.

## Visual Rules
One error-message treatment (`InputError`, already exists) used everywhere a field fails validation — never a bespoke inline red text implementation.

## Interaction Rules
Validation feedback appears on blur (not on every keystroke, which is punishing) and re-validates on change once a field has already been touched-and-erred — a standard, low-friction pattern; verify current primitives implement this and standardize if not.

## Accessibility
`aria-invalid` + an associated `aria-describedby` pointing at the specific `InputError` message (verify existing primitive wiring); every field has a real `<label>`, not a placeholder-as-label (a common anti-pattern to explicitly check for during the `BookDemoForm.tsx`-style migration).

## Engineering Notes
This is a migration/consolidation task, not new component work — `components/ui/`'s form primitives are already correct and sufficient; the deliverable is finding and converting the remaining bespoke forms (marketing pages are the highest-count offender per the audit).

## Anti-patterns
Do not introduce a form library. Do not let "it's just a marketing page" be a reason to skip the shared primitives — marketing forms (Book a Demo, Waitlist) are still part of Vytal OS and still subject to §3's token rules.

## Future Expansion
If client-side validation logic becomes complex enough to genuinely warrant a schema-driven approach, evaluate sharing the existing server-side `zod` schemas with the client at that point — not before.

---

# 22. Empty States

## Purpose
To keep the product's existing, genuinely good empty-state convention ("every empty state teaches something and invites a next action," per `EmptyState.tsx`'s in-code philosophy) applied consistently to every new surface this document introduces.

## Principles
An empty state is never just "nothing here" — it explains why, and gives exactly one next action, matching §2's "one primary action per screen" everywhere, including the absence of content.

## UX Philosophy
`components/ui/EmptyState.tsx` (promoted from a one-off Individual component into the shared set, per the audit) already gets this right; Individual's stubbed Insights page — an honest, well-written empty state rather than fake content — is the correct pattern for any future-scoped-but-not-yet-built surface, not an embarrassment to hide.

## Behaviour
Every new surface in this document (Notification Centre with zero notifications, Members list with a filter that matches nothing, Plans tab for a member with no plan yet, Search with no results) uses `EmptyState` with: an icon, a one-line explanation, and — where a next action exists — a labeled action button/link. Where no action exists yet (e.g., a filter matching zero members), the state still explains *why* ("No members match these filters") and offers "Clear filters" as the action.

## Visual Rules
Consistent icon + heading + description + optional action layout, vertically centered within its container, using `fg-muted` for the description text per §3's token rules.

## Interaction Rules
The action button in an empty state is a real, focusable, primary-styled control — never a plain text link buried in a paragraph.

## Accessibility
Empty state icon is `aria-hidden="true"` (decorative); the heading text alone must convey the full meaning without relying on the icon.

## Engineering Notes
No new component needed — `EmptyState.tsx` already supports `title`, `description`, `action`, `icon`, `context` props sufficient for every case in this document.

## Anti-patterns
Do not fabricate placeholder/demo content to avoid showing an empty state (a temptation especially for the Notification Centre and Search before real data exists) — an honest, well-designed empty state is always preferable to fake data, per this document's evidence-and-honesty principle inherited from `phase-0.1`.

## Future Expansion
None specific — this is a mature, correct pattern; the only work is consistent application.

---

# 23. Loading States

## Purpose
To extend the product's already-mature skeleton/loading convention (per-route `loading.tsx`, `Skeleton.tsx`'s `SkeletonText`/`SkeletonCard`/`SkeletonListRow`) to the new surfaces this document introduces, and to fix the one real gap the audit surfaced: assessment upload/extraction has no purpose-built processing state.

## Principles
A loading state should approximate the shape of the content it's about to become — never a generic full-page spinner where a skeleton is feasible.

## UX Philosophy
This is already one of the product's most consistently-applied systems (per the audit, "nearly every route segment has its own `loading.tsx` built from the shared skeleton primitives") — Vytal OS's job is to keep that discipline for every new route (Command Palette results, Notification panel, Member Workspace's new tabs) and to add one new, purpose-built state for long-running async work.

## Behaviour
New routes/panels from this document (Notification Centre, Search results, Member Workspace's Progress/Attendance/Notes tabs) each get a matching skeleton built from existing `Skeleton.tsx` primitives, sized to their real content shape. **New state type:** a "Processing" state (distinct from a generic loading skeleton) for InBody upload/extraction (§13) — shows a determinate or semi-determinate progress indicator with a short explanatory label ("Reading your report…"), not a blocking spinner with no context, since extraction is a multi-second, potentially-failing operation the user should understand is actively working, not stalled.

## Visual Rules
Skeletons use `surface-elevated` with the existing `animate-pulse` treatment — no new visual language needed for standard skeletons. The new Processing state uses `Progress.tsx` (existing primitive, currently likely used elsewhere for workout/completion progress) in indeterminate mode plus the explanatory label.

## Interaction Rules
Loading states never block the rest of the shell (nav, header) from being interactive — only the content region they replace.

## Accessibility
Loading regions carry `aria-busy="true"` and, for the new Processing state specifically, an `aria-live="polite"` region announcing state changes ("Reading your report…" → "Almost done…") since this is exactly the kind of longer async operation where a screen-reader user benefits from a progress announcement, unlike instant skeleton-to-content swaps which don't need one.

## Engineering Notes
No changes to existing skeleton infrastructure — only new `loading.tsx`/skeleton compositions for new routes, and one new composed Processing-state component for upload/extraction flows.

## Anti-patterns
Do not introduce a generic full-page spinner anywhere a content-shaped skeleton is feasible — the existing discipline against this should extend to every new surface, not be relaxed for convenience.

## Future Expansion
If InBody extraction gains real server-reported progress percentages, the Processing state should upgrade from semi-determinate to fully determinate without a visual redesign.

---

# 24. Error Handling

## Purpose
To specify consistent, honest, non-alarming error presentation across the product, building on the existing `ErrorBoundary.tsx` and `Alert.tsx` primitives.

## Principles
An error message tells the user what happened and what they can do next — never a raw stack trace, never a generic "Something went wrong" where a more specific message is available, and never a tone that assigns blame to the user.

## UX Philosophy
Consistent with `phase-0.1`'s "transparency and explainability" principle extended beyond AI outputs to system behavior generally: if a request fails, the user deserves to know *what* failed and *why*, in plain language, the same way an AI recommendation must be explainable.

## Behaviour
Three tiers, consistently applied: **Field-level** (a single form field's validation error — `InputError`, §21), **Action-level** (an action failed — a toast via `Toast.tsx`, existing and correct for this case, e.g., "Couldn't save your set — check your connection and try again"), **Page-level** (a route failed to load — `ErrorBoundary.tsx`'s fallback UI, styled consistently with `EmptyState.tsx`'s layout since structurally an error state and an empty state are close cousins: icon, explanation, primary action — here, "Try again" or "Go back"). InBody extraction failure (§13/§23) specifically should state the likely cause when known (unsupported file type, poor image quality) rather than a generic failure message, since the API already likely differentiates these cases.

## Visual Rules
`danger` token exclusively for error states — never reused for warnings (which use `warning`) or for emphasis (which uses the accent gradient) — a strict, existing rule this document reaffirms.

## Interaction Rules
Every page-level error state offers a retry action where the failure is plausibly transient (network, timeout) and a "go back"/"go home" action otherwise — never a dead end with no recovery path.

## Accessibility
Error toasts and page-level error states are announced via `aria-live="assertive"` (unlike the more passive notification/loading patterns above, an error genuinely warrants interrupting) — verify `Toast.tsx`'s current implementation and add if missing.

## Engineering Notes
`ErrorBoundary.tsx` and `Alert.tsx` are the correct existing primitives; this section is about consistent application and copy tone, not new component work.

## Anti-patterns
Never surface a raw error/exception message or stack trace to an end user. Never use error-state copy that implies user fault ("You did something wrong") where the failure is systemic.

## Future Expansion
Once the Notification Centre (§19) exists, persistent/retryable background failures (e.g., a failed plan generation) could also surface there, not just as a transient toast the user might miss.

---

# 25. Success States

## Purpose
To make completion feel earned and calm — the brief's "Success" motion category — extending the product's existing toast-based confirmation pattern with a stronger, purpose-built treatment for genuinely significant completions (workout finished, milestone reached).

## Principles
Not every success is equal: saving a note deserves a toast; finishing a workout or hitting a 30-day streak deserves a moment. Success states scale with the significance of what happened.

## UX Philosophy
`WorkoutSummaryView` (§10) and `MyGamification`'s existing "Milestone!" `CoachTip` at streak thresholds (§12) are the two existing candidates for this stronger treatment; the audit notes the summary screen "under-invests" visually relative to the effort the logger puts in getting there — this section's main behavioral change is closing that gap.

## Behaviour
**Micro success** (form saved, note added, filter cleared): existing toast pattern, unchanged. **Milestone success** (workout completed, streak threshold, badge earned, plan approved): a brief, dismissible, celebratory moment — not a modal that blocks the next action, but a distinctly warmer visual treatment than a toast (accent-gradient glow, a short congratulatory line, the relevant badge/number shown large) inline within the screen the user is already on (`WorkoutSummaryView`, the Progress tab on badge-earn) — consistent with VYRA's new `celebrating` state (§17), which should trigger alongside this for milestone-tier successes specifically.

## Visual Rules
Milestone success uses the accent gradient generously (the one context, alongside AI-origin content, where this document explicitly permits heavier accent use, per §3 Principle 2) plus a brief motion flourish (§26) — genuinely more visual weight than the rest of the calm/minimal system, deliberately, because it is rare and earned.

## Interaction Rules
Milestone success never requires dismissal to proceed — it's additive to the screen, not a blocking overlay; the user can act on it (share, view badge) or simply continue.

## Accessibility
Celebratory motion respects `useReducedMotion()` (settles to a static warm state, consistent with `VyraOrb`'s existing pattern) and the congratulatory text is real DOM content (not purely conveyed via animation/icon) so it's available to screen readers.

## Engineering Notes
Reuses `Toast.tsx` for micro-success (no change) and composes a new, small `MilestoneCelebration` treatment for `WorkoutSummaryView` and `MyGamification` from existing tokens/motion primitives — not a new dependency.

## Anti-patterns
Never let milestone celebration become a full-screen blocking modal — matches the brief's "never shame users, never punish missed days," inverted: never over-reward in a way that interrupts flow either. Never gamify success cues to the point they read as manipulative (e.g., artificial suspense/reveal animations) — brief, warm, honest.

## Future Expansion
Shareable milestone cards (export a badge/streak achievement as an image) would be a natural Gamification extension once this base success-state treatment exists.

---

# 26. Motion (Interaction Blueprint)

## Purpose
To codify the product's already-consistent Framer Motion conventions (`lib/motion.ts`, `useReducedMmotion()` applied across `VyraOrb`, `CommandPalette`, `BookDemoForm`) as the binding Interaction Blueprint for every animation added under this document.

## Principles
Motion confirms; it does not decorate. Every animation must answer "what is this telling the user just happened or is about to happen" — an animation with no informational purpose is a candidate for deletion, not addition.

## UX Philosophy
The audit found genuinely disciplined use of motion already: `lib/motion.ts`'s shared constants (`MOTION_SHEET_SPRING`, `MOTION_FAST`/`MOTION_STANDARD`, mirrored into Tailwind's `transitionDuration`), consistent `AnimatePresence` for mount/unmount, and — critically — `useReducedMotion()` checked in every interactive component the audit inspected. Vytal OS's job is to keep this bar for every new component this document specifies, not to introduce a new motion vocabulary.

## Behaviour
- **Hover/Focus:** instant-to-150ms (`fast` token) color/elevation transitions — no motion library needed, plain CSS transitions suffice, matching current primitive-layer practice.
- **Page transitions:** subtle fade/slide (200ms, `standard` token) on route change — new, since no page-transition convention currently exists; keep minimal, never a full-screen wipe or anything that delays perceived load time.
- **Drawer/Modal/Sheet transitions:** reuse `MOTION_SHEET_SPRING` (existing, correct) for every new sheet/drawer this document introduces (Member Workspace's mobile view, Notification panel, Command Palette — already spring-animated).
- **Notifications:** new arrivals in the Notification Centre badge count increment with a brief scale-pulse (reusing the existing `pulse-accent` keyframe from `tailwind.config.ts`) — never a disruptive slide-in toast for passive/background notifications (that's what Toasts, §24, are for).
- **Success/Milestone:** per §25, the one place heavier motion (accent-glow flourish) is explicitly sanctioned.

## Visual Rules
Duration scale is exactly two values (`fast`=150ms, `standard`=200ms) plus one spring preset — no new duration values introduced without a spec amendment, keeping the motion system as tightly tokenized as color/spacing.

## Interaction Rules
Every `AnimatePresence`-driven mount/unmount has a corresponding `useReducedMotion()` branch collapsing to an instant or opacity-only transition — non-negotiable, applied to every new animated component in this document (Notification panel, Milestone celebration, page transitions).

## Accessibility
This section *is* the accessibility mechanism for `prefers-reduced-motion` — `app/globals.css` already has reduced-motion CSS handling per the audit; the Framer-Motion-level `useReducedMotion()` convention must be applied with the same discipline to every new component, not just the existing ones.

## Engineering Notes
Extend `lib/motion.ts` with the new page-transition and notification-badge-pulse constants rather than inlining new duration/spring values per component — keeps §3's "motion durations are tokens" rule enforceable.

## Anti-patterns
No parallax, no scroll-jacking, no animation whose sole purpose is novelty — consistent with the brief's "nothing flashy, everything purposeful." Do not animate loading skeletons beyond the existing `animate-pulse` — a skeleton that itself has complex motion competes with the content it's about to become.

## Future Expansion
A shared `<PageTransition>` wrapper component, once page-transition motion is added, would centralize the pattern the same way `MOTION_SHEET_SPRING` already centralizes sheet motion.

---

# 27. Accessibility

## Purpose
To close the specific, concrete gaps the audit identified — no live regions for streamed/async content, no skip-link, inconsistent adoption outside `components/ui/` — while preserving the genuinely solid ARIA/focus/keyboard foundation already built into the primitive layer.

## Principles
WCAG 2.1 AA is the floor for every screen this document touches, not an aspiration. Accessibility work here is targeted at real, named gaps — not a generic "improve accessibility" instruction with no measurable scope.

## UX Philosophy
The audit's finding is specific and actionable: the primitive layer (`Modal`, `CommandPalette`, `Input`, `Select`, `VyraOverlay`) already implements correct dialog/combobox/listbox ARIA patterns, `aria-invalid` wiring, and decorative-icon `aria-hidden` — the gap is (a) two structural holes present everywhere, and (b) adoption outside that primitive layer, chiefly marketing pages and bespoke dashboard code (`GymDashboardClient.tsx` pre-shell-promotion).

## Behaviour
Concrete, closeable items, each already referenced in its owning section above: **(1) Skip-link** — add one `<a href="#main-content">` as the first focusable element in every shell (§6), visually hidden until focused. **(2) Live regions** — VYRA's streamed response text (§17), the Notification Centre's new-arrival state (§19, `polite`), Error states (§24, `assertive`), the new Processing/upload state (§23, `polite`) — each specified with the correct politeness level in its own section above, listed here as the consolidated accessibility checklist. **(3) Landmark structure** — every shell provides `<header>`, `<nav aria-label="Primary">`, `<main>` (§6); every routed panel (Member Workspace tabs, §9) updates the page `<title>` on tab change so assistive tech announces context changes. **(4) Contrast audit** — every token pairing in `lib/design/theme.ts` verified at 4.5:1 (body)/3:1 (large text) in both themes, flagged in §3 as the highest-risk existing pairing (`fg-muted` on `surface-elevated`).

## Visual Rules
Focus rings use the existing `app/globals.css` focus-ring utility consistently — never `outline: none` without a replacement focus indicator, anywhere in this document's new components.

## Interaction Rules
Every interactive element reachable and operable via keyboard alone, in a logical tab order matching visual order — verify explicitly for the new Notification panel, Command Palette grouped results (§18), and Member Workspace tabs (§9) since these are the newest/most complex additions.

## Accessibility
(This section is itself the Accessibility section; its "Accessibility" subsection is the validation method:) run the existing project's accessibility review step (per §30, Validation) against every new/changed screen before considering it done — automated (axe or equivalent) plus manual keyboard-only and screen-reader spot checks on the four highest-risk new surfaces: Notification Centre, Command Palette, Member Workspace, VYRA's teaching state.

## Engineering Notes
No new dependency required — `@radix-ui/react-dialog`/`-tabs`/`-slot` already provide correct underlying primitives for most of this; the work is consistent application plus the four concrete gaps listed in Behaviour.

## Anti-patterns
Do not treat accessibility as a final pass after visual design is "done" — every section in this document already specifies its accessibility requirements inline, at the point of design, which is the intended pattern going forward for any future addition to this spec.

## Future Expansion
A CI-integrated automated accessibility check (axe-core against key routes) would make regressions visible before merge — recommended as a concrete engineering task in §31.

---

# 28. Performance

## Purpose
To specify the performance discipline every new screen in this document should meet, given the product already has a reasonable foundation (Next.js App Router with per-route `loading.tsx`/streaming, `sharp` for image processing) but no explicit performance budget or measurement practice found in the audit.

## Principles
Perceived speed matters as much as raw speed — the existing skeleton/streaming discipline (§23) already does much of this work; this section adds budget and measurement rigor on top.

## UX Philosophy
A calm, premium product must also feel instant — sluggishness reads as the opposite of "confident." Every screen this document adds should be held to the same bar the best existing screens (the workout logger, the Attention feed) already meet.

## Behaviour
- **Lazy loading:** heavy, infrequently-needed surfaces (Notification Centre panel, Command Palette, VYRA overlay) mount their content lazily (already true for `VyraOverlay` per the audit — "only mounts the overlay when open" — apply the same pattern to the new Notification panel and Command Palette).
- **Streaming/skeletons:** every new route follows the existing per-route `loading.tsx` convention (§23) without exception.
- **Prefetching:** `<Link>`-based navigation (already Next.js default) covers most cases; explicitly prefetch the Member Workspace route on Members-list row hover (§8→§9) given it's the highest-traffic navigation this document introduces.
- **Bundle:** any new dependency (a charting library per §12, most notably) evaluated against bundle-size impact before adoption; prefer the lightest option that meets the dataviz-skill bar.
- **Images:** continue using `sharp`-backed optimization (existing) for any new image surfaces (badge artwork, milestone graphics per §25).

## Visual Rules
N/A — performance is behavioral, not visual, though it directly enables the calm feel §3 asks for (nothing calm about a spinner that never resolves).

## Interaction Rules
No interaction should feel blocked on a network round-trip where optimistic UI is safe (§11's compliance tap is explicitly optimistic; extend the same pattern to §16's dismiss/acknowledge actions and §19's mark-read).

## Accessibility
Performance and accessibility intersect directly at `aria-busy`/live-region timing (§23, §27) — a fast-but-silent state change is as much a failure for screen-reader users as a slow one.

## Engineering Notes
No specific numeric budget exists in the current codebase to inherit; this document recommends adopting Core Web Vitals thresholds (LCP < 2.5s, INP < 200ms, CLS < 0.1) as the concrete, testable target for every route touched under this spec, measured via existing Next.js/Vercel tooling if available, or Lighthouse CI as a minimum.

## Anti-patterns
Do not add a heavy dependency (charting, animation, icon set) without checking bundle-size delta first. Do not block initial paint on non-critical data (e.g., don't gate the Member Workspace shell rendering on the Notes tab's data if Notes isn't the active tab).

## Future Expansion
Once Core Web Vitals are measured, a performance budget CI gate (fail build on regression beyond a threshold) is the natural next step — flagged in §31.

---

# 29. Engineering Rules

## Purpose
To state, unambiguously, the technical constraints every implementation of this specification must follow, derived from what the audit found already working and correct.

## Principles
1. **One design system.** `components/ui/` is the only primitive library. A new visual need is met by extending an existing primitive (new variant, new prop) before creating a new component, and a new component before duplicating an existing one.
2. **Semantic tokens only.** No raw hex, px, or font-family values outside `lib/design/theme.ts`, `lib/design/tokens.ts`, `lib/design/memberTokens.ts`, the per-product `palette.ts` files, and `tailwind.config.ts`.
3. **`resolveBrandTokens(context)` is the single entry point** for new components; existing per-product token files are data sources for it, not parallel APIs to import directly going forward.
4. **No new state management library.** React context (existing pattern: `ThemeProvider`, `VyraProvider`, `AIChatProvider`, `ProductTourProvider`) plus server-driven data fetching remains the standard; do not introduce Redux/Zustand/Jotai or React Query/SWR without a documented reason this document's scope doesn't provide.
5. **No new form library**, per §21.
6. **Framer Motion is the only animation library**; `useReducedMotion()` is mandatory on every new `AnimatePresence`/animated interactive component, per §26.
7. **No second workout logger, no second design system, no second search UI, no second notification model** — every "second X" temptation in this document has been explicitly named and forbidden in its owning section; this rule exists to make that pattern visible as a general engineering law, not just a per-feature note.
8. **Backend/schema/API/permission logic is out of scope**, with the one narrowly-scoped exception flagged in §11 (nutrition compliance data model) — any other apparent need for backend change should be resolved by re-checking whether existing data already supports the UI requirement (as it does in the large majority of sections above) before assuming new backend work is needed.
9. **Reuse the `context: 'gym' | 'individual'` prop pattern** for any new component needing to render correctly across products, matching the existing, correct convention in `AssessmentTab`/`WorkoutTab`/`NutritionTab`.

## UX Philosophy
Engineering discipline is itself a UX commitment: every rule above exists because violating it produces exactly the fragmented, inconsistent product this specification is meant to end.

## Behaviour
Any pull request implementing a section of this document should be reviewable against that section's own subsections directly — a PR touching Member Workspace (§9) should be checkable against §9's Behaviour/Visual Rules/Interaction Rules/Accessibility/Anti-patterns line by line.

## Visual Rules / Interaction Rules
Covered exhaustively per-section above; this section governs code structure, not visuals, by design.

## Accessibility
Every PR implementing a UI change from this document must pass the four-item checklist in §27 (skip-link preserved, correct live-region politeness where applicable, landmark structure intact, focus order verified) before merge.

## Engineering Notes
The audit's central finding — this product already has the *right* shared systems, underused rather than absent — should shape how every future engineer approaches a new requirement: search for the existing primitive/token/pattern first, in `components/ui/`, `lib/design/`, `lib/motion.ts`, before writing anything new.

## Anti-patterns
Building around a shared system instead of using it (e.g., `BookDemoForm.tsx`'s hand-rolled inputs, §21) is the single most common failure mode this document found in the existing codebase — treat every instance of it, wherever found, as a bug to fix opportunistically, not just where explicitly named above.

## Future Expansion
A lint rule enforcing token-only color/spacing values (§3's Future Expansion) would make Rule 2 mechanically enforced rather than review-enforced — the highest-value future engineering investment this document identifies.

---

# 30. QA Standards

## Purpose
To specify how a section of this document is verified as correctly implemented, before it is considered shippable.

## Principles
Every screen is checked against: its own section's Behaviour/Visual/Interaction rules, the shared Accessibility checklist (§27), the shared Motion rules (§26, including reduced-motion), and — for anything AI-originated — the explainability standard inherited from `phase-0.1` (§16, §17).

## UX Philosophy
QA here means "does this feel like the same product as the rest of Vytal OS," not just "does this individual screen work" — cross-screen consistency (does a priority-color mean the same thing on the Dashboard, in an inline `CoachTip`, and in a Notification?) is itself a QA criterion.

## Behaviour
For each implemented section: (1) visual review against §3's token rules (no raw hex/px introduced), (2) keyboard-only pass (tab order, all actions reachable, no keyboard trap), (3) screen-reader spot check on the section's highest-complexity interaction, (4) reduced-motion toggle verified, (5) both themes (`dark`/`light`) verified, (6) mobile/tablet/desktop breakpoints verified per §5's responsive rules, (7) empty/loading/error states all exercised (§22-24), not just the happy path.

## Visual Rules
No new visual QA tooling required — this document's token discipline (§3) makes visual regressions detectable by inspection (a raw hex value is a code-review-visible violation, not just a visual one).

## Interaction Rules
Every primary action specified in this document (one per screen, per §2) must be verifiably the most visually prominent actionable element on its screen during review.

## Accessibility
QA explicitly includes the §27 checklist as a required, not optional, gate — automated check (axe or equivalent) plus the manual passes listed in Behaviour above.

## Engineering Notes
Run existing project validation (typecheck, lint, build, `vitest`) per §33/the task brief's own Validation section before any section of this work is considered complete — these are pre-existing project gates (`vitest.config.ts`, `eslint`), not new tooling this document introduces.

## Anti-patterns
Do not consider a section "done" on visual review alone — the full checklist above (keyboard, screen reader, reduced motion, both themes, all breakpoints, all states) is the actual bar, matching the brief's own Validation section.

## Future Expansion
Automated visual regression testing (screenshot diffing) would strengthen this further once the design system is fully consolidated — not a blocker for initial implementation.

---

# 31. Definition of Done

## Purpose
To give a single, checkable list for "is this section of Vytal OS actually finished," closing the loop on every prior section's individual criteria.

## Principles
A section of this specification is done when it can be used by a new engineer, unfamiliar with the history of the decision, to build or verify the feature without asking a product or design question — the brief's own stated bar for this document, applied recursively to its own implementation.

## UX Philosophy
"Done" includes calm, whitespace, and one-question-per-screen as literally as it includes "the button works" — a technically-functional screen that violates §2/§3's philosophy is not done, it's a bug against this specification.

## Behaviour
A section is Done when: (1) it consumes only existing or newly-specified shared primitives/tokens (§29 Rule 1-2), (2) it passes the full §30 QA checklist, (3) its Accessibility subsection's specific requirements are verifiably met, (4) its Anti-patterns are verifiably absent (spot-checked, not assumed), (5) typecheck/lint/build/tests pass with no new failures, (6) it has been exercised in a real browser at all three breakpoints (per the brief's own Validation section), not verified by code reading alone.

## Visual Rules / Interaction Rules
Covered by reference to the section's own subsections plus §3/§26 globally.

## Accessibility
Non-negotiable component of Done, not a follow-up ticket — per §27's own framing, accessibility is designed in, not audited in afterward.

## Engineering Notes
This document does not itself run typecheck/lint/build/tests — those are executed against actual code changes as they're made, per the brief's Validation section, and are out of scope for this specification-only deliverable (which touches no source code, per its own Purpose in §1).

## Anti-patterns
"It looks right in the screenshot" is not Done. "It works on desktop" is not Done. "The happy path works" is not Done — empty/loading/error states, both themes, reduced motion, and keyboard/screen-reader access are all part of the same bar, every time.

## Future Expansion
As tooling from §27/§28's Future Expansion (automated a11y checks, performance budget CI) comes online, this Definition of Done should incorporate them as automated gates rather than manual checklist items.

---

# 32. Future Expansion (Product-Wide)

## Purpose
To consolidate the forward-looking items named throughout this document into one list, so they're visible without re-reading all 33 sections.

## Principles
Future work is recorded here specifically because it was identified as *real and scoped* during the audit — not speculative feature invention, which the brief explicitly prohibits.

## UX Philosophy / Behaviour
In rough priority order, informed by leverage (effort vs. impact) rather than section order:

1. **Wire up the Command Palette (§18)** — the single highest-leverage item in this document; the component is done, only shell-mounting and data-assembly remain.
2. **Trainer-reassignment UI (§8)** — closes a real backend-complete/frontend-missing gap (`/api/assign-trainer` has zero UI call sites today).
3. **Member Workspace promotion from drawer to route (§9)** — unlocks deep-linking for §7's dashboard, §16's inline intelligence, and §19's notifications simultaneously.
4. **Notification Centre (§19)** — net-new, but architected to need no new backend, per its own Engineering Notes.
5. **Nutrition compliance loop (§11)** — the one section with real (minimal) new backend scope; highest-value gap in the three core member-facing domains.
6. **Gym/Academy self-serve billing** (referenced in §4, §7 Future Expansion) — not part of this document's scope, but the trigger for this document's Business Health (§7) and Billing IA (§4) sections to activate fully.
7. **Individual's "Insights" page** — intentionally out of this document's scope; governed by `docs/product/phase-0.5-vytal-individual-intelligence-architecture.md`.
8. **Communication/Timeline for Member Workspace (§9)** — a real, identified gap; recommended as a dedicated future scoping exercise, not designed here.
9. **Trainer as a distinct product experience (§2, §4)** — requires its own `phase-0.1`-equivalent principles document before its IA/UI should diverge from Gym's.
10. **Tooling: token lint rule (§3), automated accessibility CI (§27), performance budget CI (§28)** — the three concrete engineering-process investments this document recommends alongside the product work itself.

## Visual Rules / Interaction Rules / Accessibility
Each item above is governed by its own section's existing rules once scoped — this section only orders and consolidates, it does not add new design rules.

## Engineering Notes
None of the above requires touching business logic, schema, or API contracts beyond item 5's narrowly-scoped exception — consistent with this document's "do not touch backend" boundary throughout.

## Anti-patterns
Do not treat this list as a backlog to build in a single pass — it spans multiple, independently-shippable units of work; sequencing is addressed in §33.

## Future Expansion
This list itself should be revisited and re-prioritized once the Implementation Order (§33) below is underway and real velocity data exists.

---

# 33. Implementation Order

## Purpose
To sequence the work in this document so early milestones deliver visible value and de-risk later ones, per the brief's own "Milestone 1: shared design system" framing.

## Principles
Sequence by dependency first, leverage second: nothing in §7 onward should be built ahead of the shell (§6) it's meant to render inside; nothing page-specific should be built ahead of the tokens/primitives (§3) it must consume.

## UX Philosophy
Each milestone below should leave the product in a fully working, shippable state — no milestone depends on a later one being finished to avoid regressing existing functionality, consistent with the brief's "preserve everything functional" mandate.

## Behaviour — Milestone Sequence

**Milestone 1 — Foundation (no user-visible change required, but unlocks everything else):**
Consolidate token entry points behind `resolveBrandTokens` (§3 Engineering Notes); audit/fix the `fg-muted`-on-`surface-elevated` contrast pairing (§3, §27); add the skip-link (§6, §27); extend `lib/motion.ts` with page-transition/notification-pulse constants (§26).

**Milestone 2 — Shell (§6):**
Promote `app/gym-dashboard` to render through a real `GymShell`; build `WorkspaceHeader`; wire breadcrumbs. This is the prerequisite for Search, Notifications, and the Dashboard redesign.

**Milestone 3 — Search & Command Palette (§18):**
Mount the existing, dormant `CommandPalette`; wire `⌘K`; assemble navigation + member items. Highest ratio of user-visible impact to engineering effort in this entire document — sequenced early deliberately.

**Milestone 4 — Dashboard / Action Centre (§7):**
Unify Attention + Pending Actions + Business Health inside the new shell.

**Milestone 5 — Member Management & Workspace (§8, §9):**
Filters/segments/bulk actions/pagination on Members; promote the member drawer to a routed workspace; wire trainer-reassignment UI to the existing API; reuse Progress/Attendance components read-only for staff.

**Milestone 6 — Notification Centre (§19):**
Now that Dashboard (signals) and Member Workspace (deep links) exist, notifications have real destinations to link into.

**Milestone 7 — Domain experiences (§10-§15):**
Workout polish (remove the disconnected completion checkbox); Nutrition compliance loop (the one milestone touching backend, per §11); Progress charting upgrade; Plans tab merge.

**Milestone 8 — Intelligence embedding & VYRA extension (§16, §17):**
Inline `CoachTip` surfaces across domain screens; VYRA `teaching`/`celebrating` states; live-region fix for streamed responses.

**Milestone 9 — Forms/Tables/States consolidation (§20-§25):**
Migrate remaining bespoke forms (starting with `BookDemoForm.tsx`); apply the sortable-table pattern to Members/Report History; audit empty/loading/error/success states for full coverage across every screen touched in Milestones 2-8.

**Milestone 10 — Validation & hardening (§27-§31):**
Full accessibility pass, performance budget measurement, QA checklist run across every changed screen, before considering Vytal OS "shipped."

## Visual Rules / Interaction Rules / Accessibility
Each milestone inherits its constituent sections' rules in full — this section only sequences, it does not relax any prior requirement.

## Engineering Notes
This sequence deliberately puts the two lowest-risk, highest-visibility wins (Search wiring, Skip-link/contrast fixes) inside the first three milestones so the initiative demonstrates value quickly, consistent with good change-management practice for a rebuild of this scope.

## Anti-patterns
Do not attempt all ten milestones in a single change set — the brief's own scope ("this is a FULL IMPLEMENTATION task") should be read as "this specification covers the full scope," not "build it all in one pass"; each milestone above is independently shippable and independently reviewable.

## Future Expansion
Once Milestone 1-3 ship, re-run this document's own audit methodology (three parallel research passes: structure, flows, cross-cutting systems) against the updated codebase to verify no drift before starting Milestone 4 onward.

---

---

# Appendix A — File-to-Specification Mapping

Purpose: a fast lookup from "I'm about to touch this file" to "which section of this document governs it." Grounded in the repository as audited on 2026-08-03; verify a path still exists before trusting this table on a later date, per standard stale-reference hygiene.

## Design system & tokens (governs §2, §3, §29)
- `lib/design/theme.ts` — `resolveBrandTokens(context)`, the intended single entry point going forward.
- `lib/design/tokens.ts` — marketing-site tokens (color, radius, font, spacing, `priorityColor`, `scoreColor()`).
- `lib/design/memberTokens.ts` — `VytalTokens` interface, `resolveTokens(context: 'individual' | 'gym')`.
- `lib/design/primitives.ts` — shared primitive style helpers.
- `lib/design/ThemeProvider.tsx` — dark/light toggle, `localStorage['vytal-theme']`.
- `components/individual/palette.ts`, `components/workout/palette.ts`, `components/trainers/palette.ts` — per-product hex source data.
- `app/globals.css` — CSS custom-property source of truth, `:root` / `:root[data-theme='light']`.
- `tailwind.config.ts` — Tailwind theme extension resolving through the CSS variables above.

## UI primitives (governs §3, §18-§25, §29)
- `components/ui/*.tsx` (28 files) — the one shared primitive library: `Accordion`, `Alert`, `Avatar`, `Badge`, `BadgeGrid`, `Breadcrumb`, `Button`, `Calendar`, `Card`, `Checkbox`, `Chip`, `CoachTip`, `CommandPalette`, `DatePicker`, `Divider`, `Drawer`, `DropdownMenu`, `EmptyState`, `ErrorBoundary`, `Input`, `LoadingSpinner`, `MedicalDisclaimer`, `Modal`, `Pagination`, `Popover`, `Progress`, `Radio`, `SearchInput`, `SectionHeader`, `Select`, `Sheet`, `Skeleton`, `StreakBadge`, `Switch`, `Table`, `Tabs`, `ThemeToggle`, `Toast`, `Tooltip`.

## Shell & navigation (governs §4-§6)
- `app/layout.tsx` — root shell, fonts, `ThemeProvider`, `ToastProvider`.
- `components/individual-app/IndividualShell.tsx`, `components/member/GymMemberShell.tsx` — existing product shells, the pattern to extend to Gym owner/trainer.
- `components/member/MemberNavigation.tsx` — the one shared nav primitive (`variant: 'sidebar' | 'bottom'`).
- `components/identity/ProductSwitcher.tsx`, `app/choose-context/ContextChooserClient.tsx` — multi-product identity switcher.
- `app/gym-dashboard/GymDashboardClient.tsx` — currently shell-less; §6/§29's primary refactor target.
- `middleware.ts`, `lib/product-context.ts`, `lib/identity/multiProduct.ts` — routing/auth, unchanged by this document.

## Dashboard & member management (governs §7-§9)
- `app/gym-dashboard/page.tsx`, `GymDashboardClient.tsx` — roster query, KPI strip, Attention/Members/Plan Review tabs.
- `components/gym/IntelligenceFeed.tsx`, `PendingCheckins.tsx`, `MemberCheckinHistory.tsx`, `MemberStreakBadge.tsx`.
- `app/api/assign-trainer/route.ts` — backend-complete, currently zero UI call sites (§8).
- `lib/services/permissions.ts` — `canAccessMemberRow`, `assertCanAccessMember`, `trainerVisibilityOrFilter`, `getVisibleMemberIds`; must gate every new bulk action.

## Workout, nutrition, progress, assessments (governs §10-§13)
- `components/workout/{WorkoutLoggerScreen,ExerciseCard,SetRow,RestTimer,WorkoutTimer,ConfirmSheet,WorkoutSummaryView,ResumeWorkoutBanner,StartDayWorkoutButton,WorkoutHistoryDetail,WorkoutHistoryList,palette}.tsx`.
- `components/member/{WorkoutTab,NutritionTab,ProgressTab,AssessmentTab,AttendanceHeatmap,MyGamification,NutritionSnapshotCard,WeeklyRecapCard}.tsx`.
- `lib/services/workout.ts`, `lib/individual/workoutUi.ts`, `lib/services/gamification.ts`, `lib/services/score.ts`.
- `app/api/upload-inbody`, `app/api/extract-inbody` — assessment upload/extraction.

## Attendance & plans (governs §14-§15)
- `lib/services/attendance.ts`, `lib/checkins/` — QR + request/approve flows.
- `app/api/plans/[id]/route.ts`, `app/api/plans/[id]/history/route.ts` — plan edit + provenance history, already correct.
- `lib/billing/plans.ts` — the *other* "plans" (subscriptions); never conflate in UI copy, per §4/§15.

## Intelligence & VYRA (governs §16-§17)
- `lib/signals/rules/*.ts`, `lib/signals/registry.ts` — 11 deterministic signal types.
- `lib/intelligence/` — prioritization/scoring engine.
- `components/individual-app/Vyra{Orb,Overlay,FloatingButton,Trigger,Provider,ProposalCard}.tsx`.
- `components/member/{AIChat,AIChatProvider}.tsx` — Gym's capability-reduced counterpart.
- `lib/vyra/{context,contextRelevance,prompt,types,stream,safety,capabilities,productAccess,intentRouting}.ts`, `lib/vyra/actions/{executor,registry,types}.ts`.
- `lib/individual/vyra*.ts` — Individual-specific context/intent/memory/mutations.
- `app/api/vyra/{chat,apply-mutation,memory,checkin}/route.ts`, `app/api/chat/route.ts` (Gym).

## Search, notifications, tables, forms (governs §18-§21)
- `components/ui/CommandPalette.tsx` — built, unmounted; §18's core deliverable is wiring, not building.
- `components/ui/Toast.tsx` (wraps `react-hot-toast`) — existing, correct for micro-success/action-level errors.
- `components/ui/Table.tsx`, `Pagination.tsx` — structural primitives; §20 adds the composed sort/filter/paginate recipe.
- `components/ui/{Input,Select,Checkbox,Radio,Switch,DatePicker,Calendar}.tsx` — form primitives; `components/book-demo/BookDemoForm.tsx` is the named first migration target.

## States & motion (governs §22-§26)
- `components/ui/{Skeleton,EmptyState,LoadingSpinner,ErrorBoundary,Alert}.tsx`.
- Per-route `loading.tsx` files across `app/individual/app/*`, `app/member-dashboard/(shell)/*`, `app/gym-dashboard/`.
- `lib/motion.ts` — `MOTION_SHEET_SPRING`, `MOTION_FAST`/`MOTION_STANDARD`.

---

# Appendix B — Terminology Glossary

Resolves naming ambiguity found during the audit, binding for all product UI copy.

| Term | Means | Never use for |
|---|---|---|
| **Training Plan** / **Nutrition Plan** / **AI Plan** | An AI-generated workout or nutrition program (`lib/services/`, `/api/plans/[id]`) | Billing/subscription tier |
| **Subscription** | A billing/entitlement tier (`lib/billing/plans.ts`) | An AI-generated plan |
| **Member** | A gym's B2B roster member (`app/member-dashboard`) | A Vytal Individual subscriber |
| **Individual** | A B2C Vytal Individual subscriber (`app/individual/app`) | A generic synonym for "person" in UI copy |
| **Signal** | A deterministic, rule-based observation from `lib/signals/` | A generic notification or toast |
| **Intelligence Feed** | The prioritized, scored list of active signals (§7, §16) | A synonym for "Insights" (Individual's distinct, currently-stubbed narrative-insights concept, §16 Future Expansion) |
| **VYRA** | The AI assistant/orb across both products (§17) | "AI Trainer," "the chatbot," or any other internal nickname found in older comments — one name, everywhere in user-facing copy |
| **Adaptation / Plan Review** | An AI-proposed plan change awaiting staff approval (§15) | A member-initiated request (that's "Attendance Request," §14) |

---

*End of specification.*







