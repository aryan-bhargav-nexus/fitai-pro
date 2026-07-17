# Vytal Individual — Information Architecture

**Phase 0.3 — Information Architecture Specification**
**Status:** Foundational. Builds on [Phase 0.1 — Product Vision & Principles](./phase-0.1-vytal-individual-vision-and-principles.md) and [Phase 0.2 — Product Architecture](./phase-0.2-vytal-individual-product-architecture.md). Phase 0.2's 18 modules are stable and unchanged by this document — this phase defines how a person *navigates and experiences* what those modules produce, not what the modules are or do.

---

## How to read this document

Phase 0.2 defined who owns what, in the product's own internal terms. This document translates that ownership into a navigable structure a person can hold in their head — the screens, the paths between them, and the single home every piece of information lives in. Where Phase 0.2 asked "which module produces this," this document asks "where does a person go to see it, and what question are they actually asking when they go there."

Two Phase 0.1 principles do the most work in shaping the decisions below:

- **Intelligence before information** — screens are organized around the *decisions* a person needs to make (what to train, what to eat, whether to trust the plan), not around the *data* the product happens to store. A screen is never just a table of numbers; it exists to answer a question.
- **Premium simplicity** — every navigation decision below defaults toward fewer destinations, not more. Where two reasonable structures were possible, this document picks the one with less to remember, not the one with more to explore.

---

## 1. Navigation Philosophy

### How users should mentally understand the product

A person should experience Vytal Individual as **five things they can do, and one place that tells them who they are** — not as a database with many screens. The mental model is:

> "I open Home to see what matters today. If I want to know what to train, I go to Training. If I want to know what to eat, I go to Nutrition. If I want to know how far I've come, I go to Progress. If I want to know *why*, I go to Insights. Everything about *me* — my facts, my goals, my account, my privacy — lives behind my Profile."

This is deliberately a small, closed set. Five primary destinations (Home, Training, Nutrition, Progress, Insights) plus one identity anchor (Profile, and everything reachable from it) is small enough that a person never has to *learn* the navigation — they can guess it correctly the first time, because it maps onto the five questions they already have in their head before they ever open the app.

### Why the navigation is organized the way it is

- **Five primary tabs, not eighteen.** Phase 0.2 has 18 modules because that's the right number of *independent responsibilities* for the people building the product. It is the wrong number of destinations for the person *using* it. Multiple modules quietly combine behind a single screen wherever that matches how a person actually thinks: Home surfaces Home Intelligence's prioritization *and* a Recovery Intelligence snapshot *and* a Lifestyle Intelligence-aware greeting, because to the person these all answer one question — "what matters today" — not three.
- **Recovery has no dedicated primary tab.** Recovery Intelligence is a real, important module, but a person doesn't wake up wanting to "go check Recovery" the way they want to "go check Training" — recovery status is *context for a decision*, not a destination in its own right. It's surfaced prominently on Home and inside Training, with its full history living in Progress. This mirrors how a premium wearable product treats readiness: always visible, rarely a standalone destination.
- **Lifestyle Intelligence and Prediction have no dedicated screens at all.** Neither is something a person goes to "check" — Lifestyle context is captured through a check-in and then *disappears into* how other guidance reads; Prediction's forecasts surface inside Insights and Goals, at the moment they're relevant, rather than as a place to browse forecasts in the abstract.
- **Settings, Subscription, Privacy, and Support sit one layer behind Profile, never in primary navigation.** These are real, necessary destinations, but they are not places a person visits to make a fitness decision — putting them in primary navigation would tax a person's attention every single day for something they need perhaps once a month. They are always exactly two taps away (Profile → destination), never buried, but never competing for daily attention either.
- **History has exactly one home (inside Progress), not one per domain.** A workout history tab inside Training, a meal history tab inside Nutrition, and a BCA history tab inside Progress would all technically work, and would all be wrong — the person would eventually have to remember *which* history lives *where*. One unified, filterable timeline removes that memory burden entirely.

### Alternatives considered and rejected

- **A dashboard-of-widgets home screen with no other primary navigation.** Rejected — it demands the person learn an unfamiliar, product-specific layout instead of the tab-plus-question model that maps directly onto how they already think about their fitness ("what do I train," "what do I eat"). It also makes it impossible to satisfy "every screen answers one question," since a widget dashboard answers many questions shallowly rather than one question well.
- **A single unified "Body" tab merging Training, Nutrition, and Recovery.** Rejected — while all three are facets of one underlying model in Phase 0.2, a person's actual daily question ("what do I train" versus "what do I eat") is different enough, often at a different moment in the day, that merging them would force irrelevant content in front of the person every time (e.g., seeing tonight's dinner plan while looking for this morning's workout).
- **Domain-specific history/analytics tabs (a "Training History" tab, a separate "Nutrition Analytics" tab, etc.).** Rejected for the reason above — it multiplies the number of primary destinations without multiplying the number of real questions a person has, and it creates exactly the "which history lives where" ambiguity Content Ownership (Section 5) exists to prevent.
- **Putting Privacy controls inside Settings rather than giving Privacy its own destination.** Rejected — Phase 0.1 treats privacy as foundational enough that burying it inside generic app configuration would undersell its importance and make consent/export/deletion harder to find at the exact moment (often an anxious one) a person is looking for them.
- **A visible "Integrations" primary tab.** Rejected for most users — in the near term, most people will have zero or one connected integration, so a whole primary tab would be empty for the overwhelming majority of the product's lifetime. It's a real, single-homed screen (Section 3), just reached through Profile rather than occupying permanent daily-navigation real estate.

---

## 2. Global Navigation

Elements below are available consistently from anywhere in the product — never contextually hidden, never differently placed on different primary screens (IA Rule 12, Section 9).

### Primary Navigation

Five persistent destinations, always visible, in this order: **Home · Training · Nutrition · Progress · Insights.**

### Secondary Navigation

Reached from the global Profile entry point, never from primary navigation: **Profile · Settings · Subscription · Privacy · Integrations · Support.** These are equally "real" destinations with a single home each (Section 3) — they are simply not daily-frequency destinations, so they sit one layer deeper by design, not by neglect.

### Profile

A persistent global entry point (present on every primary screen) that is both a destination in its own right (Section 4: "Who am I, and what am I working toward?") and the gateway to every Secondary Navigation destination. This is the one place "everything about me" lives, mirroring Phase 0.2's separation of Identity, Profile, and Goals into one coherent human-facing entry point.

### Quick Actions

A persistent, globally-accessible action point for the small set of high-frequency, low-friction actions a person takes far more often than they navigate deliberately: **log a check-in · upload a BCA report · log today's workout as done · log a meal.** Available from anywhere, so a person never has to leave whatever they're doing to record something that just happened.

### Global Search

Present, but deliberately narrow in scope — Vytal Individual is not a content-discovery product, so search is not a primary navigation paradigm. Search exists to find one of three things quickly: a specific past date or event in History, a specific exercise or food while actively logging, or a specific past Insight. It is a utility for *finding something you know exists*, never a way to *browse* the product.

### Notifications

A persistent global entry point (independent of Home, reachable from every primary screen) showing everything the Notifications module has delivered or surfaced. Opening a notification always lands the person on the single authoritative home of whatever it refers to (Section 5) — never on a duplicate or summary copy.

### Help

Contextual explainability — powered by Insights, answering "why is this here / why did this change" — is the *primary* way a person understands the product, available inline wherever a recommendation appears. A traditional Help Center (FAQ, contact support) exists as a fallback for questions Insights can't answer about *the product itself* (billing, technical issues, account problems), reached via Profile → Support.

### Account

Login, security, and the Vytal Gym account link live under Settings → Account, reached via Profile. This is treated as an Identity concern (Phase 0.2), distinct from Profile's facts-about-the-person content — logging in and proving who you are is different from describing your body, goals, and preferences.

---

## 3. Screen Hierarchy

Every screen below has exactly one parent and one place it lives. Screens that *reference* content owned elsewhere are noted as previews, not homes (see Section 5 for the ownership rule this enforces).

```
Home
 ├─ Today                          (default landing screen)
 ├─ Daily Check-in                 (flow entry point, launched from Today)
 └─ Notifications Center           (global, logically anchored here)

Training
 ├─ Today's Workout                (current session + rationale)
 ├─ Weekly Training Overview       (the week's structure at a glance)
 ├─ Exercise Detail                (drill-down: cues, sets/reps, substitution)
 └─ Recovery Snapshot              (live view of Recovery Intelligence's current state — same
                                     single source as Home's card, not a separate copy)

Nutrition
 ├─ Today's Nutrition Plan
 ├─ Meal Detail                    (a specific meal/option, drill-down)
 ├─ Log a Meal                     (flow entry point)
 └─ Weekly Nutrition Overview

Progress
 ├─ Overview                       (trend dashboard: body composition, training consistency,
 │                                  nutrition adherence, recovery trend, goal trajectory)
 ├─ Body Composition Detail        (BCA history, trend chart, comparisons over time)
 ├─ Achievements & Milestones
 └─ Full History                  (single unified, filterable, chronological event timeline —
                                     the one home for "History," see Section 5)

Insights
 ├─ This Week's Summary            (periodic narrative)
 ├─ Why Did My Plan Change?        (explanation drill-down; also reachable directly from
 │                                  Training/Nutrition at the moment a change occurs)
 ├─ Goal Feasibility & Forecast    (Prediction's output, surfaced in context)
 └─ Insight Archive                (chronological archive of past narrative/explanations —
                                     a distinct content type from Full History's raw events,
                                     not a duplicate home; see Section 5)

Profile                            (global entry point + destination)
 ├─ Personal Info                  (physical baseline)
 ├─ Equipment & Preferences
 ├─ Dietary Restrictions & Allergies
 ├─ Injury History
 └─ Goals                          (view / edit current goals, goal history)

Settings                           (reached via Profile)
 ├─ Account                        (login, security, linked Vytal Gym account)
 ├─ Notification Preferences
 ├─ Automation Preferences         (auto-apply vs. ask-me, per domain)
 └─ Units & Display

Subscription                       (reached via Profile)
 ├─ Current Plan
 ├─ Upgrade / Change Plan
 └─ Billing History

Privacy                            (reached via Profile)
 ├─ Consent Management             (per data category)
 ├─ Data Export
 ├─ Data / Account Deletion
 ├─ Gym-Sharing Permissions
 └─ Integration Permission Scopes  (what each connected source is allowed to share —
                                     distinct from the connections themselves, see Integrations)

Integrations                       (reached via Profile)
 └─ Connected Devices & Apps       (connect / disconnect a wearable or third-party app)

Support                            (reached via Profile)
 ├─ Help Center / FAQ
 └─ Contact Support
```

---

## 4. User Questions

Every primary and secondary screen exists to answer exactly one question. If a proposed addition to a screen doesn't serve its question, it belongs somewhere else (Section 11).

| Screen | Question it answers |
|---|---|
| **Home** | What matters today? |
| **Training** | What should I train, and why? |
| **Nutrition** | What should I eat, and why? |
| **Progress** | Am I improving? |
| **Insights** | Why am I improving (or not), and what's ahead? |
| **Profile** | Who am I, and what am I working toward? |
| **Settings** | How do I want this product to behave? |
| **Subscription** | What am I paying for, and what does it unlock? |
| **Privacy** | Who has access to my data, and can I control or remove it? |
| **Integrations** | What else is feeding my data into Vytal? |
| **Support** | Who do I ask when something isn't working or isn't clear? |

---

## 5. Content Ownership

Every piece of information has exactly one authoritative home. A screen may **preview or reference** information it doesn't own (shown as *(preview)* below) — it may never maintain a second, independently-updating copy.

| Information | Single home | Notes |
|---|---|---|
| Workout Plans (current + rationale) | Training | Home may preview today's headline item |
| Nutrition Plans (current + rationale) | Nutrition | Home may preview today's headline item |
| Recovery Score (current) | Home (Today) | Training previews the same live value before a workout — one source, shown twice, never duplicated |
| Recovery trend (history) | Progress | Alongside body composition, adherence, and goal trend |
| Body Composition (current + trend) | Progress → Body Composition Detail | Insights may reference it when explaining a plan change |
| BCA Reports (uploaded artifacts) | Progress → Body Composition Detail | Uploaded via the Quick Action flow entry point; live here afterward |
| Achievements | Progress → Achievements & Milestones | Insights may narrate a milestone at the moment it's reached |
| Goals | Profile → Goals | Prediction's feasibility read surfaces here and in Insights, but the goal itself lives only here |
| Notifications (delivered content + log) | Global Notifications Center | Not duplicated inside Home, even though it's anchored there |
| History (unified event timeline) | Progress → Full History | One filterable timeline — not a separate history per domain |
| AI Explanations / narrative | Insights | Training and Nutrition link out to it; they never contain their own separate explanation copy |
| Predictions / forecasts | Insights → Goal Feasibility & Forecast | Goals links here rather than duplicating the forecast |
| Subscription status | Subscription | Referenced, never duplicated, wherever a tier-gated feature appears |
| Privacy / consent state | Privacy | Referenced by Integrations when a connection's permission scope is shown |
| Settings / preferences | Settings | Read by other screens' behavior; never re-editable from elsewhere |
| Connected integrations | Integrations | Privacy shows permission scope for each; connecting/disconnecting itself happens only here |
| Account / login / security | Settings → Account | Distinct from Profile's facts-about-the-person content |

---

## 6. User Flows

Every flow below has a defined beginning and a defined end. None strand the person without a next step.

**First-time onboarding**
Account creation → Personal Info & Equipment (Profile) → Goals (Profile) → first BCA upload (Quick Action) → Body Intelligence's first (low-confidence) read, explained by Insights → initial Training and Nutrition guidance generated → **ends on Home**, with Insights' first message framing this as a starting point, not a finished picture.

**Daily check-in**
Quick Action → subjective readiness / life-context prompts → Recovery Intelligence and Lifestyle Intelligence update → Home's Today view refreshes → **ends on Home**, updated.

**Workout generation** (initial or on-demand regeneration)
Training → current plan shown with rationale → if regeneration is requested, Goals/Profile/Body Intelligence/Recovery Intelligence are re-consulted → updated plan shown with an Insights link explaining what changed and why → **ends on Training**, on the refreshed plan.

**Nutrition generation**
Same shape as workout generation, inside Nutrition → **ends on Nutrition**, on the refreshed plan.

**Updating goals**
Profile → Goals → edit target/timeframe → Prediction re-assesses feasibility → if the new goal isn't realistic in the stated timeframe, Insights surfaces the feasibility read with a suggested alternative before the change is confirmed → person confirms or revises → **ends on Profile → Goals**, showing the confirmed, current goal.

**Uploading a BCA**
Quick Action → capture/upload → Body Intelligence processes and interprets → Insights explains what changed (or, on a first upload, that this is a starting point) → **ends on Progress → Body Composition Detail**, showing the new reading in context.

**Reviewing progress**
Progress → Overview (trend dashboard) → optionally drill into Body Composition Detail, Achievements, or Full History → **ends wherever the person stops drilling down** — every drill-down screen is itself a valid resting point, not a forced path back.

**Weekly intelligence review**
Prompted via Notifications (or found directly) → Insights → This Week's Summary → optionally drill into Goal Feasibility & Forecast → **ends on Insights**, having read the week's synthesis.

**Subscription upgrade**
Profile → Subscription → Current Plan → Upgrade/Change Plan → confirm → **ends on Subscription → Current Plan**, reflecting the new tier and what it now unlocks.

**Connecting integrations**
Profile → Integrations → Connected Devices & Apps → select a source → Privacy's consent scope is presented and must be explicitly approved before the connection completes → **ends on Integrations**, showing the new connection and, via a link, its permission scope in Privacy.

**Managing privacy**
Profile → Privacy → choose Consent Management, Data Export, Data/Account Deletion, or Gym-Sharing Permissions → action confirmed → **ends on Privacy**, reflecting the updated state.

**Deleting account**
Profile → Privacy → Data/Account Deletion → explicit confirmation of what will be deleted and any legal-retention exceptions (per Phase 0.1) → final confirmation → **ends outside the product entirely** (a clear, honest confirmation that the account and its data are gone) — the one flow that intentionally does not end back inside Vytal Individual.

---

## 7. Empty States

Every empty state teaches the person something true about the product and invites a specific next action — none simply state absence.

- **No BCA exists.** Explains that Body Intelligence's understanding starts from a first reading, and that the very first one is enough to begin, even at low confidence. Invites the first upload directly.
- **No workouts completed yet.** Explains that Training Intelligence has generated a starting plan and that guidance will get more precise once there's adherence history to learn from. Invites starting today's session.
- **No nutrition history yet.** Same shape as above, for Nutrition Intelligence — explains that logging is what lets guidance adapt, not an end in itself. Invites logging the next meal.
- **No progress yet.** Explains, honestly, that trend requires more than one data point, and states what will start appearing (and roughly when) as history accumulates. Never implies something is broken.
- **No integrations connected.** Explains what connecting a source would add (richer signal, not new functionality) and that the product works completely without one. Invites a first connection only as an optional enhancement, never as a requirement.
- **No notifications yet.** Explains what kinds of things will appear here (a material plan change, a weekly summary, a feasibility flag) so the empty state itself sets accurate expectations.
- **No predictions yet.** Explains that forecasting needs enough history to be trustworthy, and states what's still needed (e.g., "a second BCA reading a few weeks from now will unlock your first trajectory forecast") rather than a bare "not available."
- **No recommendations yet.** Explains what's still missing before Intelligence can generate guidance with reasonable confidence (e.g., an incomplete Profile or Goals step), and links directly to completing it.

---

## 8. Growth Strategy

None of the following require redesigning primary navigation. Each slots into a destination that already exists.

- **Wearables** connect via Integrations; their signal enriches Home's Today view, Training's Recovery Snapshot, and Progress's trend detail. No new nav item.
- **Medical integrations** follow the identical Integrations pattern, under a stricter Privacy consent category. No new nav item.
- **Voice AI** is a new *interaction modality* for content that already has a home — asking "what should I train today" by voice still resolves to Training's existing content, "what's changed this week" still resolves to Insights. No new nav item; voice is a new "how," not a new "where."
- **Coach marketplace** reuses the Gym-linking pattern already established in Settings → Account and Privacy's sharing-scope model — a coach relationship is simply a second instance of "an external party with a consented, scoped view of some of my data." Likely surfaces as a new row inside Privacy (a new sharing scope) and a new entry inside Settings → Account (a new linked-relationship type), not a new primary destination.
- **Gym integration** is already fully designed for — it's the existing Settings → Account link plus Privacy's Gym-Sharing Permissions.
- **Additional AI features** (richer Insights narrative, deeper forecasting, new Intelligence-module capability per Phase 0.2) enrich the *content* of Training, Nutrition, Insights, or Progress — they do not require new destinations, because Phase 0.2's Design Rule 9 guarantees a module's internals can improve without changing what it produces or where that output is shown.
- **Community, if ever added, is the one candidate that does not cleanly fit this architecture as designed** — and that is by design, not an oversight. Phase 0.1 explicitly rules out social media as a product boundary. If a community capability were ever seriously considered, it should not become a sixth primary tab or a bolt-on inside an existing screen; it would need its own Phase 0-level review of whether it's consistent with Phase 0.1's mission at all, and if approved, would likely need to be opt-in, non-default, and deliberately kept separate from the personal, private character of every other screen in this document. This document does not pre-approve a home for it.

---

## 9. Information Architecture Rules

Permanent, and binding on every future addition to the product.

1. **Every screen has exactly one purpose** — one question it answers (Section 4). A screen that starts answering two questions should be split.
2. **Every piece of information has exactly one authoritative home** (Section 5). Other screens may preview it; none may maintain a second copy.
3. **No duplicate navigation paths to different content with the same apparent purpose.** Two ways to reach the *same* screen is fine; two different screens that both claim to be "the" history, or "the" recovery view, is not.
4. **Settings never contain product functionality** — only configuration of how existing functionality behaves. If removing a Settings page would delete a capability rather than a preference, it's in the wrong place.
5. **Insights explain and contextualize recommendations; they never create one** — mirroring Phase 0.2's Design Rule 3 at the navigation level. Nothing in Insights should ever be the only place a recommendation exists.
6. **History is always chronological, and always unified** — one filterable timeline, never a silently-diverging domain-specific copy.
7. **Primary navigation stays small enough to hold entirely in memory.** Five items is the target; a sixth should be justified against removing one, not simply added.
8. **A screen reachable from two different parent contexts shows identical live content** — never a separately-maintained copy of the same information (this is what makes "preview" in Section 5 safe rather than a duplication risk).
9. **Every flow has a defined end state.** No flow should strand a person without a clear "you're done" or "here's what's next" (Section 6).
10. **Every empty state educates and invites a specific action** — never a bare statement of absence (Section 7).
11. **New capability extends an existing screen's scope, or earns a new screen with a single, clearly-stated home** — never bolted onto navigation ad hoc. This mirrors Phase 0.2's Design Rule 10 at the navigation level.
12. **Global elements are available identically from every primary screen** — Notifications, Profile/Account, and Quick Actions are never contextually hidden, relocated, or inconsistent between screens.
13. **A screen's presence must be justified by a real, existing user question** — not by the existence of data. Phase 0.2 modules producing an output is necessary but not sufficient justification for a dedicated screen (this is why Lifestyle Intelligence and Prediction have no dedicated screens of their own).

---

## 10. Complete Site Map

```
Vytal Individual
│
├─ Home
│   ├─ Today
│   ├─ Daily Check-in                        (flow)
│   └─ Notifications Center                  (global)
│
├─ Training
│   ├─ Today's Workout
│   ├─ Weekly Training Overview
│   ├─ Exercise Detail
│   └─ Recovery Snapshot                      (live reference to Home's Recovery Score)
│
├─ Nutrition
│   ├─ Today's Nutrition Plan
│   ├─ Meal Detail
│   ├─ Log a Meal                             (flow)
│   └─ Weekly Nutrition Overview
│
├─ Progress
│   ├─ Overview
│   ├─ Body Composition Detail
│   │   └─ Upload a BCA Report                (flow entry point, also reachable via Quick Action)
│   ├─ Achievements & Milestones
│   └─ Full History                           (filterable: training / nutrition / BCA / recovery / goals)
│
├─ Insights
│   ├─ This Week's Summary
│   ├─ Why Did My Plan Change?                 (also reachable inline from Training/Nutrition)
│   ├─ Goal Feasibility & Forecast
│   └─ Insight Archive
│
├─ Profile                                     (global entry point)
│   ├─ Personal Info
│   ├─ Equipment & Preferences
│   ├─ Dietary Restrictions & Allergies
│   ├─ Injury History
│   └─ Goals
│       └─ Edit Goal                           (flow)
│
├─ Settings                                    (via Profile)
│   ├─ Account
│   │   ├─ Login & Security
│   │   └─ Linked Vytal Gym Account
│   ├─ Notification Preferences
│   ├─ Automation Preferences                  (per-domain: Training / Nutrition / Recovery)
│   └─ Units & Display
│
├─ Subscription                                (via Profile)
│   ├─ Current Plan
│   ├─ Upgrade / Change Plan                   (flow)
│   └─ Billing History
│
├─ Privacy                                     (via Profile)
│   ├─ Consent Management
│   ├─ Data Export                             (flow)
│   ├─ Data / Account Deletion                 (flow — exits the product)
│   ├─ Gym-Sharing Permissions
│   └─ Integration Permission Scopes
│
├─ Integrations                                (via Profile)
│   └─ Connected Devices & Apps
│       └─ Connect a Source                    (flow)
│
├─ Support                                     (via Profile)
│   ├─ Help Center / FAQ
│   └─ Contact Support
│
└─ Global elements (present on every primary screen)
    ├─ Profile entry point
    ├─ Notifications entry point
    ├─ Quick Actions (check-in · upload BCA · log workout · log meal)
    └─ Global Search (History, Insights, and in-flow item lookup only)
```

---

## 11. IA Validation Checklist

Mandatory before any future screen, page, modal, or flow is added to Vytal Individual. If any answer is unfavorable, resolve it before proceeding — do not add the screen and revisit later.

1. **Does this answer a real user question** — one a person actually has, not one the data happens to support (Section 4, IA Rule 13)?
2. **Does the information it shows already have a home** (Section 5)? If yes, this must be a preview/reference, never a second authoritative copy.
3. **Does it duplicate an existing screen's purpose** (IA Rule 3)? If two screens would answer the same question, one of them is unnecessary.
4. **Can a person reach it in two navigation steps or fewer** from anywhere in the product? If not, either it's misplaced or it's frequent enough to deserve promotion.
5. **Does it belong in Settings** — is it configuration of existing behavior, not new functionality (IA Rule 4)? If it's functionality, it does not belong in Settings regardless of how "minor" it seems.
6. **Does it belong inside an existing screen** rather than becoming a new one? A new detail or section inside Training/Nutrition/Progress/Insights is preferable to a new destination whenever the question it answers is a sub-question of one already answered there.
7. **Should this be a modal or flow step instead of a persistent screen?** Persistent screens are for things a person returns to; flows are for things a person does once and moves on from.
8. **Would adding this increase cognitive load** — does it grow the number of things a person has to remember about the product's shape, or does it fit invisibly inside what they already understand?
9. **Does it have a defined end state if it's a flow** (Section 6, IA Rule 9)? No flow ships without a clear "you're done."
10. **Does it have an empty state, if it can ever be empty**, and does that empty state educate rather than merely state absence (Section 7, IA Rule 10)?
11. **Does it stay inside Phase 0.1's product boundaries** — does it risk becoming social, gamified-for-its-own-sake, or feature bloat dressed up as a screen?
12. **If it doesn't cleanly pass every question above, is a new Phase 0-level module extension the right answer** (per Phase 0.2's Design Rule 10) — rather than forcing it into the existing IA regardless?
