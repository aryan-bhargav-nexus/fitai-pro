# Vytal Individual — Business Architecture

**Phase 0.6 — Business Architecture Specification**
**Status:** Foundational. Builds on [Phase 0.1 — Vision & Principles](./phase-0.1-vytal-individual-vision-and-principles.md), [Phase 0.2 — Product Architecture](./phase-0.2-vytal-individual-product-architecture.md), [Phase 0.3 — Information Architecture](./phase-0.3-vytal-individual-information-architecture.md), [Phase 0.4 — User Journey & Experience](./phase-0.4-vytal-individual-user-journey-and-experience.md), and [Phase 0.5 — Intelligence Architecture](./phase-0.5-vytal-individual-intelligence-architecture.md). None of those five documents are modified here. This phase defines the permanent commercial architecture of Vytal Individual — what a person can buy, what they actually receive, and how money moves through the relationship without ever changing what the relationship is.

---

## How to read this document

Phase 0.2 defined who owns what. Phase 0.3 defined where a person goes to see it. Phase 0.4 defined what it feels like to live with it. Phase 0.5 defined how Vytal thinks. This document defines how Vytal charges for it — and it is written at the same altitude as the rest of Phase 0: a Chief Product Officer and Chief Revenue Officer's permanent specification for a sustainable business, not a payments engineer's integration guide. If a sentence here names a payment processor, a tax jurisdiction, an API, or a billing system's internals, it does not belong in this document.

Phase 0.2 already assigned commercial entitlement its own module — **Subscription** — with two properties this document treats as absolute and non-negotiable: Subscription tracks tier and billing state, and it **only ever gates access to a capability, never the substance of what an entitled capability produces**. Phase 0.5's Design Rule 14 restates this at the intelligence level: no domain reasons differently about a person's body or goals because of their tier. This document does not revisit that boundary — it is the single fact everything below is built on top of. A commercial architecture that quietly violated it would not be a variation on Phase 0.2; it would be a different, worse product wearing the same name.

Seven Phase 0.1 principles do the most work in shaping every section below, and are treated as binding throughout:

- **Trust over short-term revenue.** Every trade-off in this document that pits a near-term revenue gain against long-term trust resolves in favor of trust — Phase 0.1, Section 8 already establishes revenue as a lagging consequence of trust and outcomes, never a target pursued on its own terms.
- **Premium experience.** Commercial mechanics are calm, predictable, and unhurried — never a source of anxiety, confusion, or urgency.
- **Transparency.** A person always understands exactly what they are paying for, what it unlocks, and what happens next.
- **User autonomy.** Every commercial decision — upgrade, downgrade, pause, cancel — belongs to the person, and the product's job is to make that decision well-informed, never to make it disappear or feel irreversible.
- **No dark patterns.** Phase 0.4, Section 9, Rule 12 already bans dark patterns in every subscription, cancellation, and upgrade flow; this document is where that ban becomes a complete commercial specification rather than a single stated rule.
- **Intelligence before information.** The product being sold is interpretation, not access to a dashboard — this shapes what "value" even means throughout this document.
- **Long-term customer value.** Every commercial mechanic below is judged by whether it would still look reasonable explained honestly to a five-year subscriber, not by whether it maximizes revenue from a single billing cycle.

---

## 1. Business Philosophy

### How Vytal earns revenue

Vytal Individual earns revenue exclusively through direct subscription payment for the product itself — three tiers of ongoing access to Vytal's Intelligence Architecture (Phase 0.5), priced and sold transparently. There is no secondary revenue stream sitting underneath that primary relationship: no advertising, no sale or licensing of personal data, no engagement-driven monetization of any kind. A person's subscription payment is the entire business model, by design, because it is the only revenue mechanism whose incentives point the same direction as Phase 0.1's mission — Vytal only keeps earning if it keeps being genuinely useful to the specific person paying for it, never if it merely holds their attention or extracts value from their data on someone else's behalf.

### Why subscriptions

A subscription is the only pricing model that honestly matches the shape of what Vytal actually does. Phase 0.1's vision is a product that gets structurally smarter every year a person uses it — value that compounds continuously as more signal accumulates (Phase 0.5, Section 2's Intelligence Lifecycle). A one-time purchase would misrepresent that shape entirely, implying a fixed, deliverable thing rather than an ongoing act of interpretation that only stays current, relevant, and safe by continuing. A subscription is simply the pricing model that tells the truth about what's being provided: not a static asset, but a continuously-maintained relationship between a person's accumulating history and Vytal's ongoing interpretation of it.

### What users are truly paying for

A subscription buys **ongoing interpretation, synthesis, and depth** — not data (which the person already owns outright, per Phase 0.1, Section 7, regardless of tier), not features as decoration, and not the removal of friction that should never have existed in the first place. Concretely, a person is paying for: the depth and cadence at which Vytal's Intelligence Domains (Phase 0.5, Section 3) synthesize their accumulating history into fresh guidance, the forecasting horizon and scenario richness Prediction Intelligence can responsibly reach for them, and earlier access to new intelligence capability as the architecture (Phase 0.5, Appendix C) evolves. They are never paying for the honesty, safety, or explainability of what Vytal tells them — those are constants, not commercial variables (Section 7). This applies with particular force to Prediction Intelligence: no tier ever receives smarter, more accurate, safer, or more honest forecasting reasoning than another. Every tier's forecasts are produced by the same reasoning quality, the same confidence standards (Phase 0.5, Section 4), and the same categorical deference to Human Oversight (Phase 0.5, Section 9) — what a higher tier buys is a longer horizon to responsibly forecast across, richer historical analysis to draw on, and more detailed scenario exploration, never a better-reasoned or more trustworthy answer to the same question a lower tier could ask.

### What Vytal should never monetize

- **Personal data.** Never sold, licensed, or monetized on any person's behalf but their own, at any tier, under any circumstance — this is Phase 0.1, Section 7's data-ownership principle applied to the business model, not just to privacy settings.
- **Safety and deference.** Phase 0.5, Section 9's Human Oversight boundary is free at every tier, including no subscription at all — a person is never one payment away from a safety-relevant deference that should have happened regardless.
- **Explainability.** The full answer to Section 5's "why" (Phase 0.5) is never a premium feature. A person on the lowest tier receives exactly as honest and complete an explanation for whatever guidance they do have access to as a person on the highest.
- **A person's own historical record.** Viewing, exporting, and deleting one's own data (Phase 0.1, Section 7) is always free, at every tier, including after cancellation.
- **Artificial friction.** Vytal never manufactures a limitation whose only purpose is to make paying for its removal feel necessary — every limit in this document exists because of genuine usage economics (Section 4), never because it was designed to be annoying.
- **Attention.** No advertising, no engagement-optimized notification volume, no design decision made to increase time-in-app for its own sake (Phase 0.1, Section 8; Phase 0.5, Section 10).

---

## 2. Product Plans

Vytal Individual is offered across three subscription tiers — **Starter, Pro, and Elite** — differentiated by depth, cadence, and access to new capability as it rolls out, never by safety, honesty, explainability, or which Intelligence Domains produce genuinely honest output (Section 7 makes this a permanent rule, not a plan-specific choice). Every tier receives Vytal's real, evidence-based answer; tiers differ in how much of it, how often, and how far ahead it can responsibly forecast.

Specific numeric usage ceilings are a pricing decision (Section 6), not fixed here — what's permanent is each tier's *shape and purpose*, defined below.

---

### Starter

**Purpose:** The honest, complete entry point into Vytal Individual — full standalone functionality across every foundational Intelligence Domain, at the usage cadence a person genuinely needs before they've accumulated enough history for greater depth to matter.

**Ideal customer:** Someone evaluating whether continuous personal fitness intelligence is worth paying for at all; a person early in their own history, for whom a beginner-appropriate cadence of fresh guidance is already more than sufficient; a price-sensitive user who still deserves the product's real value, not a deliberately hobbled preview of it.

**Value proposition:** Everything Vytal Individual does at its core — Training, Nutrition, Body, Recovery, and Lifestyle Intelligence (Phase 0.5, Section 3), Goal Intelligence's feasibility reasoning, Prediction Intelligence's core forecasting, full Insights explainability, and standard Progress visualization — at a cadence matched to how often a person at this stage actually benefits from fresh regeneration.

**Included capabilities:** All foundational Intelligence Domains at standard regeneration cadence, including Prediction Intelligence's core feasibility and near-term forecasting, reasoned at the same confidence and safety standard used at every tier (Section 1); full explainability for every recommendation received; standard BCA analysis; core Progress and history views; Goal Intelligence's full feasibility reasoning.

**Usage limits:** A defined, month-resetting allowance for plan regenerations and BCA analyses set generously relative to how often a person genuinely benefits from a fresh cycle at this stage (Section 4) — bounded, but rarely the binding constraint for ordinary use.

**Upgrade path:** Framed entirely as "more depth, more often" — never as "the rest of the basics." A Starter subscriber never discovers that a foundational capability, a safety behavior, or an explanation was being withheld; what's beyond Starter is additional cadence, a longer Prediction Intelligence forecasting horizon with richer scenario exploration, and early access (Section 7) — never a more honest, more accurate, or better-reasoned answer than Starter already receives.

**Downgrade behavior:** Starter is the base commercial tier; there is no lower paid tier to downgrade into. A person stepping away from Starter moves into the Free Experience described in Section 10, on the schedule defined in Section 5.

**Cancellation behavior:** Governed entirely by Section 9 — immediate effect on future billing, access retained through the paid period already covered, and a clean transition into Section 10's Free Experience afterward.

---

### Pro

**Purpose:** The primary, mainstream tier for a person who has moved from evaluating Vytal to relying on it — enough real history has accumulated that a longer forecasting horizon, richer historical analysis, and higher cadence become genuinely useful, not because the underlying reasoning becomes any more honest, accurate, or safe, but because there is more legitimate ground for it to responsibly cover.

**Ideal customer:** A consistent user with real training, nutrition, and BCA history; someone for whom Prediction Intelligence's extended forecasting (Phase 0.5, Section 3, Section 8) has become genuinely useful because enough evidence now exists behind it; a person who wants tighter iteration — more frequent adaptive regeneration as new signal arrives, rather than waiting for the next natural cycle.

**Value proposition:** A substantially higher regeneration and analysis cadence than Starter, a longer Prediction Intelligence forecasting horizon with richer scenario exploration and more contextual insight, and richer periodic synthesis (a more comprehensive Weekly Intelligence Review, per Phase 0.4, drawing on more of the person's accumulated history per cycle) — reasoned throughout with the identical confidence, evidence, and safety standards used at every tier (Phase 0.5, Section 4, Section 9).

**Included capabilities:** Everything in Starter, plus: expanded regeneration and BCA analysis cadence; an extended Prediction Intelligence forecasting horizon with deeper scenario exploration (longer, more responsibly-reached forecasts as history supports them, never a more trustworthy version of the same forecast); deeper Insights synthesis in periodic reviews.

**Usage limits:** A meaningfully higher ceiling than Starter, still bounded by the same fair-use philosophy (Section 4) — sized to the cadence a genuinely engaged, history-rich user actually benefits from, not an arbitrary multiple.

**Upgrade path to Elite:** Framed as additional headroom and earliest access to new Intelligence Domain capability as it rolls out (Phase 0.5, Appendix C) — never as access to a materially different, more honest, more accurate, or safer version of guidance already available at Pro.

**Downgrade behavior:** Stepping down to Starter takes effect at the next renewal boundary, never mid-cycle (Section 3) — everything already paid for in the current billing period remains fully available through its end.

**Cancellation behavior:** Governed by Section 9, identical in kind to every tier — cancellation is never harder, slower, or more heavily gated the higher the tier.

---

### Elite

**Purpose:** The highest-commitment tier, for a person who wants Vytal operating at its fullest depth and cadence continuously, and who wants to be first to receive new Intelligence Domain capability as the architecture evolves.

**Ideal customer:** A serious, long-term athlete or enthusiast with high-frequency logging and check-in habits; someone who has been with Vytal long enough that its compounding personalization (Phase 0.1, Section 2) is central to how they train; a person who specifically wants early access to new capability rather than waiting for general availability.

**Value proposition:** The highest regeneration, analysis, and synthesis cadence Vytal offers — sized so that realistic daily use is never the binding constraint — the longest Prediction Intelligence forecasting horizon and richest scenario exploration Vytal offers, plus priority early access to new Intelligence Domain rollouts ahead of Starter and Pro, and the most comprehensive periodic synthesis available.

**Included capabilities:** Everything in Pro, plus: the highest usage ceiling; the longest responsibly-reached Prediction Intelligence forecasting horizon and the richest scenario exploration Vytal offers, reasoned with the same confidence and safety standards as every other tier; priority early access to new capabilities as Phase 0.5, Appendix C's future domains and enrichments roll out; the most comprehensive Progress and Insights depth available.

**Usage limits:** The highest ceiling offered, described honestly rather than marketed as literally unlimited (Section 4) — sized so ordinary, even heavy, real use essentially never encounters it.

**Upgrade path:** None — Elite is the top of the current tier structure. Future expansion (Appendix D) sits beside Elite as new, separate offerings (family plans, coach add-ons), never as a fourth tier stacked silently above it without the same rigor this document was built with.

**Downgrade behavior:** Stepping down to Pro or Starter takes effect at the next renewal boundary, identical in mechanism to Pro's downgrade rule.

**Cancellation behavior:** Governed by Section 9, identical in kind to every other tier.

---

## 3. Entitlement Architecture

An **entitlement** is anything that grants a person access to a capability, a usage allowance, or a benefit. Every entitlement in Vytal Individual belongs to exactly one of the categories below, each with its own permanent lifecycle — collapsing these categories together is what produces confusing, unpredictable billing experiences, which Phase 0.4's Trust Moments (Subscription billing) already identifies as a major trust-loss point.

| Entitlement type | What it is | Grant condition | Duration | Renewal | Expiry behavior | Visibility |
|---|---|---|---|---|---|---|
| **Capabilities** | Binary access to a feature or depth of an Intelligence Domain (e.g., Prediction Intelligence's extended forecasting horizon and scenario exploration — never a different quality of reasoning) | Included by current plan tier | Ongoing, tied to active subscription | Continues automatically while subscribed | Reverts to the entitled tier's capability set on downgrade or expiration | Always visible in Subscription → Current Plan |
| **Usage** | A consumable, resettable allowance (e.g., this month's plan regenerations) | Included by current plan tier | One billing cycle | Resets automatically each cycle | Unused usage does not carry a penalty; usage above the ceiling degrades gracefully per Section 4, never abruptly | Visible on request, never hidden until exhausted |
| **Limits** | The ceiling a Usage allowance is measured against | Set by current plan tier | Ongoing, tied to active subscription | Adjusts automatically with any tier change | Changes take effect per the plan's own renewal rule (Section 2) | Stated plainly wherever the corresponding Usage is shown |
| **Temporary benefits** | A time-bound grant of a capability or usage boost outside the ordinary plan definition | A specific, stated event (e.g., a promotional campaign) | Fixed, stated window | Does not renew automatically | Reverts cleanly to the base plan's entitlement at expiry, with advance notice | Shown with an explicit end date at grant time |
| **Lifetime benefits** | A permanent grant made as part of a specific historical commitment (e.g., an early-adopter promise) | A specific, honored commercial commitment made at a stated time | Permanent, for as long as the person remains a customer in the relevant sense | Never expires on its own | Never silently revoked; any change to a lifetime benefit requires the same rigor as changing this document | Always visible and clearly labeled as a lifetime grant |
| **Early access** | Temporary, revocable preview of a new Intelligence Domain capability ahead of general availability | Tier (typically Elite) or explicit opt-in | Until general availability or program end | N/A | Reverts to standard availability, never silently removed without explanation | Labeled explicitly as early access, with honest caveats about maturity |
| **Trials** | Temporary access to a higher tier's capabilities to evaluate before committing | Explicit person-initiated action | Fixed, stated window | Does not renew automatically | Reverts cleanly to the prior plan (or Section 10's Free Experience) with clear advance notice before it ends | Countdown shown honestly, never used to manufacture urgency (Section 8) |
| **Promotions** | A temporary discount or bonus entitlement layered onto a plan, not a redefinition of the plan itself | A specific, stated offer | Fixed, stated window | Does not renew automatically at the promotional rate | Reverts to standard plan terms at the stated, disclosed time — never a silent price increase | Terms disclosed in full at the moment the promotion is accepted |
| **Grandfathered plans** | The terms of a plan version no longer sold, honored for people already on it | Being subscribed at the time a plan is changed or retired | Indefinite, for as long as the person remains continuously subscribed | Continues without requiring re-enrollment | Only ends if the person cancels or explicitly chooses to move to a current plan | Clearly labeled as a grandfathered plan whenever viewed |

Every entitlement above shares three permanent commitments regardless of category: it is **predictable** (its lifecycle is fixed and disclosed at grant time, never discovered after the fact), it is **never silently revoked** (any change is communicated in advance, per Phase 0.4's trust standard), and it **never lets a temporary or promotional grant quietly become the assumed baseline** — a person always knows which of their current entitlements is permanent and which has a stated end.

---

## 4. Usage Policy

Usage in Vytal Individual is governed by a philosophy, not a technical enforcement mechanism — the specific numeric ceilings are a pricing lever (Section 6); what follows is what must remain true regardless of where those numbers are set.

- **AI plan generations** (Training/Nutrition regeneration on demand) and **BCA analyses** are the primary metered capabilities, because they correspond to genuine computational and interpretive cost, not because they're the parts of the product most convenient to restrict.
- **Future intelligence features** (new Intelligence Domains, per Phase 0.5, Appendix C) are metered using the same philosophy as they roll out — a new capability earns its own usage category only if it carries genuinely new cost, never as a reflexive default.
- **Notifications** are never metered or tiered by volume — Phase 0.4, Section 9, Rule 9 already establishes notifications as earned attention respecting Settings, and a business model that charged for *more* notifications would directly contradict that rule.
- **Reports** (periodic syntheses, exports) are never metered in a way that restricts a person's ability to understand or retain their own history — Section 1 already places a person's own record outside what's ever monetized.
- **Credits** are not part of Vytal's current model. Should a credit-like mechanism ever be introduced for a genuinely new capability, it must follow every principle in this section — predictable, transparent, never designed to create anxiety about a depleting balance — rather than being adopted as a growth-hacking pattern common elsewhere in the category.
- **Monthly resets.** Usage allowances reset on a fixed, predictable cycle tied to the billing period, never on a schedule that's unclear or that resets early/late to the business's advantage.
- **Unused allowance** does not carry a penalty, guilt-based messaging, or pressure to "use it before you lose it" (Phase 0.4, Section 9, Rule 1's ban on punishing absence extends naturally to punishing under-usage). It also does not roll over between cycles by default — allowances are sized generously enough that this is rarely a real constraint, and a simple, predictable reset is preferable to a banked-credit system that would complicate the mental model for a marginal benefit (Phase 0.3's premium-simplicity principle applied to billing).
- **Grace periods.** A person approaching a usage ceiling is told in advance, plainly, before they hit it — never surprised by a sudden hard stop mid-action. Exceeding a ceiling degrades gracefully (e.g., a clear explanation and an easy upgrade or wait-for-reset choice), never by silently returning degraded-quality guidance without saying so.
- **Fair use.** Ceilings exist to prevent abuse of genuinely costly capabilities, not to punish ordinary heavy use by an engaged person — a ceiling that a typical, even enthusiastic, user routinely hits is a sign the ceiling is miscalibrated, not a sign the person is misusing the product.
- **Future scalability.** New usage types are added as new, clearly-scoped categories following this same philosophy — never by quietly reinterpreting an existing category's meaning to cover something new without disclosure.

---

## 5. Billing Lifecycle

```
TRIAL  →  SUBSCRIPTION  →  RENEWAL  →  UPGRADE  →  DOWNGRADE  →  CANCELLATION  →  EXPIRATION  →  REACTIVATION
```

**Trial.** A person experiences a stated set of capabilities for a fixed, disclosed window, with a clear, honest countdown — never a manufactured-urgency countdown (Section 8) — and clear notice before the trial ends about exactly what happens next and when.

**Subscription.** The ordinary, steady state: the person understands what tier they're on, what it includes, and when they'll next be billed, all visible on request without needing to search for it (Phase 0.3's Subscription screen).

**Renewal.** Billing recurs on a predictable schedule; a person is never surprised by a charge, an amount, or a timing they weren't told to expect (Phase 0.4's Trust Moments table: predictable billing is a trust-gaining event, a surprise charge is a trust-losing one).

**Upgrade.** Initiated by the person, takes effect immediately (a person who upgrades should feel the benefit right away, not wait for an arbitrary boundary), and is billed transparently for the change, with the new entitlement and its effective date shown before confirmation (Section 8 governs when this should even be suggested).

**Downgrade.** Initiated by the person, takes effect at the next renewal boundary (Section 3) — never mid-cycle clawback of something already paid for — with a clear statement of exactly what changes and when.

**Cancellation.** Initiated by the person, confirmed simply, and effective at the end of the current paid period unless the person explicitly wants it sooner; governed in full by Section 9.

**Expiration.** The subscription's paid period ends without renewal (whether from cancellation or a failed renewal); the person transitions into Section 10's Free Experience, with full clarity about what's now paused versus what remains permanently theirs (their own history, data, and account).

**Reactivation.** A person returns and resubscribes at any time, with prior history and account state fully intact (Memory is never affected by billing state, per Phase 0.2 and Phase 0.5) — reactivation should feel like resuming, never like starting over.

---

## 6. Pricing Evolution

This architecture is built so pricing itself can evolve freely without ever requiring the plan *shape* defined in Section 2, or any principle in this document, to be redesigned.

- **New plans** slot in as new tier definitions using the same Purpose/Ideal customer/Value proposition/Included capabilities/Usage limits/Upgrade/Downgrade/Cancellation structure as Section 2 — never bolted on ad hoc outside that structure.
- **Legacy plans** are retired from new sign-up without being retired from people already on them — see Grandfathered plans (Section 3).
- **Grandfathering** is the default response whenever pricing or plan structure changes for existing subscribers, per Section 3's entitlement lifecycle — never applied selectively or unpredictably.
- **Regional pricing** adjusts the price charged for identical entitlement, never the entitlement itself — a person in one region never receives a materially different (less honest, less deep, less safe) version of Vytal because of where they're billed from.
- **Student pricing** and other eligibility-based pricing adjust price, not entitlement, for the same reason.
- **Promotions** follow Section 3's Promotions entitlement lifecycle exactly — fixed, disclosed, never a silent reversion to a higher price without notice.
- **Annual plans** are offered as a genuine value exchange (typically a modest discount for commitment) and are never the only path to a reasonable price, per Appendix B's ban on forced annual billing — a monthly option at fair, if less discounted, terms always exists alongside it.
- **Enterprise** (should it ever be introduced) would be a genuinely new offering built with the same rigor as Section 2's three tiers — a new Purpose, new Ideal customer, and its own entitlement lifecycle — never a repurposing of an existing tier's definition to mean something different for a different audience.

The permanent test for any future pricing change: does it change what a person receives for what they pay (a change requiring Section 2's rigor), or does it only change the price attached to an unchanged entitlement (a pricing-lever change, fully anticipated by this section)? Every item above is the second kind.

---

## 7. Feature Gating Principles

- **Gate by depth, cadence, and access timing — never by safety, honesty, or explainability.** Section 1 already makes this a permanent boundary; this section is where it becomes an operating rule for every future feature decision.
- **Never split one feature across multiple plans artificially.** A single, coherent answer to one of Phase 0.3's user questions ("what should I train, and why") is never truncated mid-answer by a tier boundary — if Training Intelligence has a recommendation and its explanation, both are shown in full, never the recommendation on a lower tier and the explanation reserved for a higher one.
- **Never create a frustrating upsell.** A tier boundary is communicated as a value proposition, not encountered as a wall — Section 8 defines exactly how and when this happens.
- **Gate by value, not annoyance.** A limit exists because a capability has real depth or cost worth paying for, never because making a lower tier mildly worse is an effective way to motivate upgrades. If a proposed gate's only justification is "it'll nudge people to upgrade," it fails this principle regardless of the revenue case behind it.
- **A capability's core honesty never varies by tier.** Confidence (Phase 0.5, Section 4), evidence, and constraint-respect (allergies, injuries) are identical at every tier — what varies is how often fresh guidance is generated and how far a forecast can responsibly reach, never whether either is done truthfully.
- **New capability is scoped to a tier deliberately, with the same rigor as Section 2, or made available at every tier by default** — never gated informally as an afterthought when it ships.

---

## 8. Upgrade Experience

**When upgrades should be suggested:** when a person's own usage pattern shows a genuine, repeated, real need — consistently reaching a usage ceiling in the course of ordinary engaged use, or a stated goal that would concretely benefit from a capability (a longer forecasting horizon, faster iteration) the current tier doesn't provide. The suggestion is always evidence-based, mirroring Phase 0.5, Section 5's explainability discipline: "you've used your full regeneration allowance three months running" is a legitimate upgrade prompt; a generic "upgrade for more" is not.

**When upgrades should never be suggested:** immediately after a vulnerable or difficult moment (a missed-workout recalibration, a Human Oversight deference, a difficult Weekly Intelligence Review); in a way that implies core guidance quality is being deliberately withheld to pressure payment (Phase 0.4's Trust Moments explicitly names this as close to unrecoverable); through a manufactured deadline, countdown, or scarcity claim that isn't genuinely true; more than the person's own Settings-configured tolerance for this kind of prompt allows.

**How value should be communicated:** concretely and specifically, tied to the person's own real usage and goals — never through generic marketing language about the higher tier in the abstract. The explanation of "why upgrade" is held to the same evidentiary standard as any other explanation in this product.

**How upgrades should feel:** like a natural conclusion the person reaches themselves, prompted by an honest observation about their own use — never like a nag, a paywall encountered mid-task, or a decision engineered to feel urgent. No dark patterns: no fake scarcity, no artificially time-limited offers presented as more limited than they actually are, no pre-selected "recommended" tier chosen to bias the decision rather than to genuinely fit the person's stated usage.

---

## 9. Cancellation Philosophy

- **Easy cancellation.** Cancelling takes the same number of steps, and the same visibility, as any other Settings/Subscription change (Phase 0.3) — never buried, obscured, or made to require contacting support when no other Subscription action does.
- **No guilt.** Cancellation flows never use language designed to make the person feel bad about leaving — no "are you sure you want to give up your progress" framing, which would also misrepresent the facts, since progress and history are never lost (Phase 0.4's Trust Moments).
- **No hidden buttons, no dead ends.** The cancel action is exactly where a person would expect it, and completes with a clear, final confirmation — never a maze of screens designed to cause drop-off before completion.
- **No retention traps.** No forced multi-step flow, no mandatory phone call, no dark-pattern "are you sure" loop repeated until the person gives up (Phase 0.4, Appendix A explicitly rejects these as a category, at measurable revenue cost, in favor of trust).
- **Alternatives may be offered, never forced.** A pause option or a downgrade suggestion may be presented once, honestly, alongside the cancel action — but never in place of it, and never positioned so the actual cancel button is harder to find than the alternative.
- **The decision is respected immediately.** Once confirmed, cancellation takes effect exactly as described (Section 5) — no further prompts, no repeated re-asks, no lingering nag campaigns during the remaining paid period.
- **A clean cancellation preserves the door back.** Because nothing about the experience punished the decision to leave, a returning person re-enters cleanly through Reactivation (Section 5) rather than starting over or being treated warily for having left.

---

## 10. Free Experience

Regardless of subscription status — including someone who has never paid, and someone whose subscription has expired — the following is always available, at zero cost, without exception:

- **Full access to one's own historical record.** Every past reading, workout, meal, check-in, and prior recommendation remains visible in Progress and history (Phase 0.3) — a lapsed subscription pauses new guidance, it never revokes the past.
- **Full data export and deletion**, per Phase 0.1, Section 7 — always free, always complete, regardless of tier or billing state.
- **Human Oversight and safety deference** (Phase 0.5, Section 9) — never conditioned on an active subscription.
- **Explainability for anything already received.** Past recommendations remain fully explainable on request even after a subscription lapses — the record of "why" never disappears along with active guidance.
- **Account, Profile, Goals, Settings, and Privacy management** — a person can always update their facts, manage consent, and control their account regardless of billing state.

**What an expired or never-subscribed person experiences:** a clear, honest view of their own history with no new plan regeneration or fresh BCA analysis until they subscribe or reactivate; an explicit, accurate statement of what's paused (new guidance) versus what's permanent (their data, their account, their past explanations); and an easy, unpressured path back in, per Section 5's Reactivation stage. Nothing is ever framed as "gone" unless it is the result of the person's own explicit deletion request — expiration pauses generation, it never erases history.

---

## 11. Business Design Rules

Permanent, and binding on every future commercial decision.

1. **Revenue never overrides trust.** Where the two are in tension, trust wins, every time, per Phase 0.1, Section 8.
2. **Safety is never paywalled.** Human Oversight and deference (Phase 0.5, Section 9) are free at every tier and at no tier at all.
3. **Users understand exactly what they are paying for.** Every entitlement, at grant time, states plainly what it includes and for how long (Section 3).
4. **Entitlements are predictable.** No entitlement's lifecycle changes silently after the fact.
5. **Limits are transparent.** A usage ceiling is visible on request before it's ever hit, never discovered only by hitting it.
6. **No feature is fragmented across tiers artificially.** A single coherent answer is never split by a tier boundary (Section 7).
7. **Explainability is never a premium feature.** Every tier receives the complete, honest "why" for what it does receive (Phase 0.5, Section 5).
8. **A person's own data is never monetized.** Not sold, not licensed, not held hostage by billing state (Section 1, Section 10).
9. **Cancellation is exactly as easy as subscribing.** No asymmetry in friction between joining and leaving (Section 9).
10. **No dark patterns, anywhere, ever** — in trials, promotions, upgrades, downgrades, or cancellation (Phase 0.4, Section 9, Rule 12, extended here to the full commercial architecture).
11. **Grandfathered commitments are honored, indefinitely, for as long as the person remains subscribed.** A plan change never silently revokes what an existing subscriber was promised (Section 3, Section 6).
12. **Regional and eligibility-based pricing changes price, never entitlement.** Nobody receives a materially different product because of where or who they are (Section 6).
13. **Usage ceilings exist for genuine cost reasons, never as engineered friction.** A ceiling whose only justification is nudging upgrades fails this rule regardless of its revenue case (Section 4, Section 7).
14. **Downgrades never claw back what's already been paid for within the current billing period.** Every downgrade takes effect at the next renewal boundary (Section 3, Section 5).
15. **Upgrade suggestions are evidence-based, never manufactured.** A suggestion cites the person's own real usage or goals, never a generic or urgency-manufactured pitch (Section 8).
16. **Subscription state never influences Intelligence substance.** Phase 0.5, Design Rule 14 and Phase 0.2's Subscription contract are absolute — this document only ever describes what's gated, never what's reasoned about differently.
17. **Every commercial mechanic must survive being explained publicly, in full, without embarrassment.** Section 12's final validation question is a standing test for every rule above it, not only for new proposals.

---

## 12. Business Validation Checklist

Mandatory before introducing any new commercial mechanic, plan, promotion, or pricing change.

1. **Does this improve customer value?** If the honest answer is that it only improves a revenue metric with no corresponding value to the person, it fails here.
2. **Does it increase trust?** Per Phase 0.1, Section 8 and Phase 0.4's Trust Moments — if it risks trust for a revenue gain, it fails regardless of the size of that gain.
3. **Would users understand it?** If explaining the mechanic plainly would require caveats, fine print, or a "well, actually" — it isn't ready.
4. **Does it create artificial friction?** A mechanic whose main effect is inconvenience engineered to motivate a purchase fails Section 7's gating principles.
5. **Does it violate our principles?** Checked explicitly against Section 11's Business Design Rules and every prior phase's relevant principle.
6. **Can existing users keep what they paid for?** Per Section 3's entitlement lifecycle and Section 6's grandfathering default — if not, this is not a minor implementation detail, it's a rule violation.
7. **Would we proudly explain this decision publicly?** If the honest answer is that it would need to be downplayed, buried in terms of service, or explained defensively, it fails regardless of how well it performs.

A mechanic that clears all seven is ready to move toward implementation. One that fails even one is not — the failing question is the actual finding.

---

## 13. Commercial Decision Hierarchy

### Why this framework exists

Section 12's Validation Checklist tests a proposed commercial mechanic in the round. But some decisions are not proposals to be checked once — they are live tensions between what would help the business right now and what the product's own principles require. A pricing team optimizing for near-term revenue, a growth initiative that would nudge more upgrades, a cost-saving measure that would quietly narrow a capability — none of these are hypothetical; they are the ordinary daily pressure any subscription business faces. Without a fixed, permanent order for resolving that pressure, a business under strain, or simply under ambition, could reason its way past a principle one reasonable-sounding exception at a time.

This section is the commercial equivalent of Phase 0.5's Intelligence Priority Framework (Section 15 of that document) — the same discipline of "some considerations categorically outrank others," applied to business decisions rather than to Intelligence Domain conflicts. The two hierarchies never compete with each other and never need to be reconciled against one another: Phase 0.5's Design Rule 14 already establishes that commercial state never enters Intelligence's reasoning at all, so a conflict between "what Recovery Intelligence recommends" and "what would help this quarter's revenue" is structurally impossible — the Commercial Decision Hierarchy governs decisions made *about* the business (pricing, plans, promotions, cost, growth), never decisions made *by* the Intelligence Architecture about a person's body or training.

### The precedence hierarchy

```
HUMAN TRUST  →  USER SAFETY  →  PRODUCT INTEGRITY  →
LONG-TERM CUSTOMER VALUE  →  BUSINESS SUSTAINABILITY  →  REVENUE OPTIMIZATION
```

**1. Human Trust**
*Purpose:* Protect the single asset every other tier, and the entire business, ultimately depends on.
*Why it exists:* Phase 0.1, Section 8 already establishes revenue as a lagging consequence of trust, never a target pursued on its own terms; this tier makes that a permanent commercial precedence rather than only a stated value.
*What it may override:* Every tier beneath it — a decision that would benefit Product Integrity, Long-Term Customer Value, Business Sustainability, or Revenue Optimization is rejected outright if it costs Human Trust.
*What it can never override:* Nothing sits above Human Trust. Where a decision seems to require sacrificing trust for safety (rare, and usually a sign the decision has been framed wrong), the correct response is to find the trust-preserving path to the safety outcome, per the tie-break guidance below — not to treat trust as negotiable even in service of the tier beneath it.

**2. User Safety**
*Purpose:* Ensure no commercial decision creates pressure, incentive, or gap that compromises a person's physical or psychological wellbeing.
*Why it exists:* Phase 0.5, Section 9's Human Oversight and Phase 0.6, Section 1's "never gate safety" already establish this boundary at the product and monetization level respectively; this tier makes it a permanent commercial precedence a specific decision can be checked against.
*What it may override:* Product Integrity, Long-Term Customer Value, Business Sustainability, Revenue Optimization — a decision that would otherwise clear every tier beneath Safety is abandoned if it risks it.
*What it can never override:* Human Trust. A safety-motivated decision still must be carried out honestly and transparently — Safety justifies the substance of a decision (what is done), never a deceptive manner of enacting it (how it's communicated). The two are almost always aligned in practice; where they appear to diverge, the manner of the decision is what must change, never the honesty owed to the person.

**3. Product Integrity**
*Purpose:* Preserve what Vytal Individual actually *is* — the architecture defined across Phases 0.1 through 0.5 — against commercial pressure to quietly reshape it.
*Why it exists:* A commercial decision that would change what the product fundamentally does (letting Subscription influence Intelligence substance, degrading Insights' explainability to cut cost, narrowing Human Oversight's deference) is not a pricing lever at all — it is a different, worse product being sold under the same name. This tier exists to make that distinction categorical.
*What it may override:* Long-Term Customer Value, Business Sustainability, Revenue Optimization.
*What it can never override:* Human Trust, User Safety.

**4. Long-Term Customer Value**
*Purpose:* Optimize for what actually keeps a person subscribed, adherent, and better off across years — Phase 0.1, Section 8's long-horizon retention, adherence, and outcome metrics — as the primary commercial objective beneath integrity, safety, and trust.
*Why it exists:* A subscription business can be tempted to over-monetize early engagement (aggressive trial-conversion pressure, front-loaded upsells) in a way that measurably helps a cohort's near-term numbers while measurably harming the durable relationship Phase 0.1 actually values. This tier exists to say plainly that the durable relationship wins that trade every time.
*What it may override:* Business Sustainability, Revenue Optimization.
*What it can never override:* Human Trust, User Safety, Product Integrity.

**5. Business Sustainability**
*Purpose:* Keep Vytal a viable, ongoing business capable of continuing to serve anyone at all.
*Why it exists:* This tier exists specifically to state that sustainability is a real, legitimate, permitted commercial concern — reasonable pricing, healthy margins, and operational stability are not embarrassments to be minimized in this document, they are a precondition for every principle above this tier to keep being deliverable to anyone, for years, at all.
*What it may override:* Revenue Optimization only — a sustainability-motivated decision (a fair, transparently-disclosed price adjustment; cost-conscious plan design) takes priority over squeezing incremental short-term revenue.
*What it can never override:* Long-Term Customer Value, Product Integrity, User Safety, Human Trust. "We need the revenue" is never, on its own, a justification for compromising any tier above this one — sustainability is pursued *within* what those tiers permit, never used as an excuse to reach outside them.

**6. Revenue Optimization**
*Purpose:* Maximize revenue within a specific channel, cohort, plan, or moment.
*Why it exists:* Growing the business further is a legitimate goal, deliberately placed last — this is where it belongs once every higher consideration is already satisfied, not because revenue doesn't matter, but because a revenue decision made without everything above it already secured is exactly how a business drifts away from the product it meant to build.
*What it may override:* Nothing — it is the lowest tier, pursued only within whatever space every higher tier leaves available.
*What it can never override:* Every tier above it. Revenue Optimization must never override Human Trust, User Safety, or Product Integrity, under any framing, at any projected financial value.

### When two priorities genuinely conflict

Most tensions resolve cleanly: a higher tier simply wins, and the decision is not made. The harder case is a genuine, same-tier conflict — two considerations at comparable precedence, in real tension, with no principled reason to prefer one outright (for example, a Business Sustainability question about whether a cost-saving change to infrastructure would also, incidentally, marginally affect Long-Term Customer Value in a way that's genuinely ambiguous). In that case:

1. **Default to the higher-trust, higher-safety side of the ambiguity** — where a tie is genuinely unresolved, the decision that better protects Human Trust and User Safety is taken, even if the case for the alternative is also reasonable, mirroring Phase 0.5, Section 15's identical conservative-default rule for Intelligence conflicts.
2. **Document the tension explicitly**, per Appendix A's Decision Log format, rather than resolving it quietly — a genuinely close call is exactly the kind of decision this document's Decision Log exists to make inspectable later.
3. **Escalate to Section 12's Validation Checklist** as the deciding test where the hierarchy alone doesn't produce a clear answer — "would we proudly explain this decision publicly" is often the fastest way to discover which side of a same-tier tie actually reflects Vytal's principles.

**Lower tiers never compromise higher ones.** This is not a soft guideline weighed against other factors — it is the permanent structural rule this entire section exists to state. A Revenue Optimization initiative that would cost User Safety or Human Trust is not a difficult trade-off to be debated on its financial merits; it is already rejected by this hierarchy before the financial case is even examined.

---

# Appendix A — Business Decision Log

| Decision | Reasoning | Alternatives considered | Why rejected |
|---|---|---|---|
| Three tiers differentiated by depth, cadence, and early access — never by safety, honesty, or explainability | Phase 0.5's Design Rule 14 and Phase 0.2's Subscription contract already forbid tier from influencing Intelligence substance; the commercial architecture has to be built so it's structurally impossible to violate that rule by accident | Gating entire Intelligence Domains (e.g., withholding Recovery Intelligence) behind a tier | Would have made a lower-tier recommendation less safe or less honest than a higher-tier one for the same person — a direct violation of Phase 0.5's core promise, not a defensible pricing lever |
| No rollover for unused monthly usage allowance | Phase 0.3's premium-simplicity principle favors one predictable reset mechanism over a banked-credit system whose marginal fairness benefit doesn't offset the added complexity to the person's mental model | A rollover or banking system for unused usage | Would introduce a second thing to track and worry about, in tension with "premium simplicity," for a benefit only relevant to the minority of cycles where a person doesn't use their full, already-generous allowance |
| Downgrades take effect at the next renewal boundary, never mid-cycle | A person has already paid for the current period's entitlement; revoking it mid-cycle would functionally claw back something already purchased | Immediate mid-cycle downgrade with a partial refund | More operationally complex for no trust benefit, and still risks the person losing access to something they already paid for in the interim if refund timing lags |
| Grandfathering is the default response to any future pricing or plan-structure change | Phase 0.1's trust-over-revenue principle and Phase 0.4's long-horizon retention metric both favor honoring existing commitments over maximizing revenue from a plan change | Migrating all existing subscribers to new plan terms at the next renewal | Would break the "entitlements are predictable" rule (Section 11) for people who committed under different, disclosed terms — a direct trust cost for a marginal revenue gain |
| No dark patterns in any commercial flow, even at measurable short-term revenue cost | Directly inherited from Phase 0.4, Appendix A's identical decision for journey design — the reasoning doesn't change when applied to billing specifically | Standard industry retention and pricing patterns (forced annual billing, countdown-pressure promotions, obscured cancellation) | These patterns optimize exactly the short-term metrics Phase 0.1 explicitly de-prioritizes, at the direct expense of the trust metric it prioritizes explicitly |

---

# Appendix B — Commercial Anti-Patterns

Practices Vytal will never adopt, regardless of how standard they are elsewhere in the subscription-software category, or how measurably they might lift a short-term revenue metric:

- **Hidden fees.** Any charge not disclosed clearly before it's incurred.
- **Forced annual billing.** A monthly option, at fair (if less discounted) terms, always exists alongside any annual offer.
- **Fake discounts.** A "discount" measured against an inflated reference price that was never genuinely charged.
- **Countdown timers** used to manufacture urgency that isn't genuinely true to the offer's actual terms.
- **Dark patterns of any kind** — pre-checked upsells, confirm-shaming cancellation copy, visually de-emphasized "no thanks" options.
- **Feature fragmentation** — splitting one coherent capability across tiers so that no single tier delivers a complete, honest answer (Section 7).
- **Confusing pricing** — tiers, add-ons, or promotions whose actual cost or entitlement requires more than a plain reading to understand.
- **Punitive cancellation** — friction, guilt, or retention traps at the moment a person chooses to leave (Section 9).
- **Selling user data** — in any form, to any party, under any framing (Section 1).
- **Manipulative upgrade prompts** — urgency, scarcity, or guilt used to motivate a purchase decision rather than genuine, evidence-based value communication (Section 8).

---

# Appendix C — Example Customer Lifecycles

**A student.** Discovers Vytal Individual while budget-constrained; subscribes to Starter, or a disclosed student-pricing variant of it (Section 6 — same entitlement, adjusted price). Uses the product standalone, with a beginner-appropriate regeneration cadence that rarely binds. As their own training history accumulates over a semester, Body Intelligence's confidence and Prediction's forecasting begin to matter more than they did on day one; an evidence-based upgrade prompt (Section 8) — citing their own accumulated history, not a generic pitch — introduces Pro as a genuine next step, never a requirement to keep using what they already have.

**A casual gym-goer.** Subscribes to Starter to see whether continuous intelligence is worth the commitment; usage stays comfortably under the ceiling most months. Never receives an upgrade prompt, because their own usage pattern doesn't warrant one (Section 8) — the product doesn't manufacture a reason to upsell someone whose actual use doesn't need more depth. Remains on Starter indefinitely, receiving the same honest, explainable guidance as any other tier, at the cadence that fits their real usage.

**A serious athlete.** Outgrows Starter's cadence within weeks — consistently reaching the regeneration ceiling through genuine, frequent adaptive need. Receives an honest, evidence-based Pro upgrade suggestion citing their own usage. Later, as they begin wanting the newest Intelligence Domain capabilities as soon as they roll out, moves to Elite specifically for early access (Section 2) — not because Pro became artificially worse, but because Elite's actual value proposition (priority access, highest cadence) now genuinely fits how they use the product.

**A long-term subscriber.** Has been on Pro for over a year when Vytal introduces a new plan structure with different pricing. Because of Section 3's grandfathering entitlement and Section 6's default, they continue on their original Pro terms indefinitely, clearly labeled as such, for as long as they remain subscribed — never silently migrated to new terms, never asked to re-justify a commitment they already made in good faith.

**A returning customer.** Cancels during a busy season, experiencing Section 9's cancellation philosophy exactly as designed — no guilt, no retention maze, immediate effect at the end of the paid period, and full retention of their historical record per Section 10. Months later, reactivates (Section 5) and finds their account, history, and prior Insights fully intact, resuming rather than restarting — the clean exit they experienced when leaving is precisely what makes the return this simple.

---

# Appendix D — Future Business Evolution

Every future commercial expansion below is built as a new, deliberately-scoped offering following Section 2's own rigor — never a quiet reinterpretation of an existing tier, and never a departure from any principle in Sections 1–13.

- **Family plans.** A new entitlement structure covering multiple individual accounts under one billing relationship, with each person's own Vytal Individual experience — including their own private data boundary (Phase 0.1, Section 7) — fully intact; family membership changes billing grouping, never data-sharing defaults between family members.
- **Gym bundles.** Reuses the Identity-link-and-Privacy-consent pattern Phase 0.2 already establishes for a Vytal Gym relationship — a bundled offering changes how it's billed, never what data flows between Individual and Gym by default, which remains governed entirely by Phase 0.1, Section 7's consent rules regardless of billing arrangement.
- **Coach add-ons.** Follow the coach-marketplace pattern already anticipated in Phase 0.2 and Phase 0.5 (Appendix C) — an add-on to an existing subscription, scoped by its own entitlement lifecycle (Section 3), never a restructuring of the base tiers.
- **Marketplace** (should Vytal ever mediate third-party coach or content relationships) would be a distinct commercial relationship with its own entitlement and revenue-sharing structure, layered on top of — never replacing — the direct subscription model this document defines as Vytal's primary revenue mechanism (Section 1).
- **Corporate wellness.** A new buyer relationship (an employer purchasing access on behalf of employees) with its own entitlement category, while every individual's actual product experience, privacy boundary, and data ownership remain exactly as defined in Phase 0.1 regardless of who pays the bill.
- **Insurance partnerships.** Would require the same category of care Phase 0.2 already applies to medical integrations — a new, stricter consent category (Phase 0.1, Section 7), not a change to the commercial philosophy in this document; an insurer paying for or subsidizing access never gains a different or broader view of a person's data than any other third party would under Vytal's standard consent rules.

The permanent test for any future business model addition: does it change what a person is actually paying for, or what they receive for it (a change requiring this document's own rigor to make deliberately), or does it only change who pays, how many people are covered, or what's bundled alongside the same core subscription (an evolution this architecture already anticipates)? Every item above is the second kind.

---
---

# Appendix F — Entitlement Lifecycle Examples

Practical walkthroughs of Section 3's Entitlement Architecture in motion. Each example states what changes, what remains, which entitlements persist, which pause, and why the behavior follows directly from this document's philosophy — none introduce a new rule; each is an application of one already stated.

**Starter → Pro (upgrade)**
*What changes:* Regeneration and BCA analysis cadence increase immediately; Prediction Intelligence's forecasting horizon and scenario exploration extend; Insights synthesis deepens.
*What remains:* Every Starter capability continues as a strict subset of Pro's; nothing is removed.
*Entitlements that persist:* All of Starter's Capabilities entitlements, plus the person's full history, Goals, and past explanations, unaffected by the change.
*Entitlements that pause:* None — an upgrade adds, it never pauses anything.
*Why it aligns:* Section 5's Upgrade stage requires the benefit to be felt immediately, and this refinement's clarification of Prediction Intelligence (Section 1) confirms the change is depth and horizon only — never a change in reasoning honesty between what Starter already had and what Pro now adds.

**Pro → Elite (upgrade)**
*What changes:* Cadence and Prediction Intelligence's forecasting horizon extend to their highest offered level; priority early access to new Intelligence Domain rollouts (Phase 0.5, Appendix C) is granted.
*What remains:* Every Pro capability continues unchanged.
*Entitlements that persist:* All prior Capabilities, Usage, and Limits, now widened; full history.
*Entitlements that pause:* None.
*Why it aligns:* Identical reasoning to Starter → Pro — immediate effect, additive only, no change to reasoning quality (Section 1).

**Monthly renewal**
*What changes:* The billing cycle rolls over; Usage allowances reset to the full tier allowance (Section 4).
*What remains:* Tier, Capabilities, and Limits, entirely unchanged from the prior cycle.
*Entitlements that persist:* Every Capabilities and Limits entitlement, without interruption.
*Entitlements that pause:* None — renewal is the least eventful entry in this appendix by design.
*Why it aligns:* Section 5's Renewal stage requires predictability — the person is never surprised by the amount, the timing, or a change they weren't told to expect.

**Cancellation**
*What changes:* Future billing stops; the person is told plainly what happens next and when.
*What remains:* Full access continues through the remainder of the already-paid period (Section 5); after that period ends, the person transitions into Section 10's Free Experience.
*Entitlements that persist:* History, data, account, and explainability for every past recommendation — permanently, regardless of what happens next (Section 10).
*Entitlements that pause:* New plan regeneration and new BCA analysis, only once the already-paid period actually ends — never at the moment of cancelling itself.
*Why it aligns:* Section 9's cancellation philosophy in full — easy, no guilt, immediately respected, and no clawback of time already paid for.

**Downgrade**
*What changes:* At the next renewal boundary, cadence, forecasting horizon, and any tier-exclusive early access step down to the new, lower tier's definition.
*What remains:* Everything already paid for in the current billing period remains fully available through its end — never a mid-cycle clawback (Section 3, Section 5).
*Entitlements that persist:* Every Capabilities entitlement belonging to the new, lower tier, indefinitely; history and account, regardless of tier.
*Entitlements that pause:* Only the capabilities exclusive to the higher tier (extra cadence, longer forecasting horizon, early access), and only at the renewal boundary, never immediately.
*Why it aligns:* Section 11, Rule 14 — downgrades never claw back what's already been paid for.

**Subscription expiration**
*What changes:* The paid period ends without renewal; the person transitions into Section 10's Free Experience, identically to a completed cancellation.
*What remains:* The full historical record, export and deletion rights, safety deference, and account/Profile/Goals/Privacy management — all of Section 10's permanent floor.
*Entitlements that persist:* Everything Section 10 guarantees, unconditionally.
*Entitlements that pause:* New plan generation and new BCA analysis, until the person subscribes again.
*Why it aligns:* Section 10 explicitly bans framing anything as "gone" except by the person's own explicit deletion request — expiration pauses generation, it never erases history.

**Grandfathered customer**
*What changes:* Nothing, for as long as the person remains continuously subscribed — even after the plan version they originally joined is retired or re-priced for new subscribers.
*What remains:* The complete original plan definition — price, Capabilities, Usage, and Limits — exactly as originally agreed.
*Entitlements that persist:* The entire original plan, clearly labeled as grandfathered whenever the person views their Subscription (Section 3's Visibility column).
*Entitlements that pause:* None, while continuously subscribed. If the person ever cancels and later returns, they re-enter under then-current plan terms rather than their old grandfathered terms — a disclosed, honest boundary, not a silent one.
*Why it aligns:* Section 6's grandfathering default and Section 11, Rule 11 — a plan change never silently revokes what an existing subscriber was promised.

**Returning subscriber (reactivation)**
*What changes:* Billing resumes; the Capabilities, Usage, and Limits of the newly (re)selected tier become active again.
*What remains:* All history, account state, and past explanations, fully intact through the entire gap (Section 5's Reactivation stage; Memory is never affected by billing state, per Phase 0.2 and Phase 0.5).
*Entitlements that persist:* Everything in Section 10's free floor was already persisting through the gap.
*Entitlements that pause:* Nothing further pauses — reactivation is the un-pausing event itself.
*Why it aligns:* Section 5 states reactivation should feel like resuming, never like starting over.

**Promotion ending**
*What changes:* The promotional discount or bonus entitlement ends at its previously disclosed date; standard plan terms and pricing resume.
*What remains:* The underlying base plan itself, entirely unaffected by the promotion's end.
*Entitlements that persist:* The plan's ordinary Capabilities, Usage, and Limits, unchanged.
*Entitlements that pause:* Only the promotional benefit itself — never reframed or experienced as a price increase, since the promotional rate was always disclosed as temporary (Section 3's Promotions entitlement).
*Why it aligns:* Appendix B's ban on fake discounts and hidden fees, and Section 3's requirement that promotional terms be disclosed in full at the moment they're accepted.

**Annual → Monthly transition**
*What changes:* Billing cadence and price switch to the standard monthly rate at the next renewal boundary.
*What remains:* The same tier and entitlement in full — this is a change in how and how often payment is collected, never a downgrade in capability.
*Entitlements that persist:* Every Capabilities entitlement of the tier, unchanged.
*Entitlements that pause:* Nothing — this is a billing-cadence change, not an entitlement change.
*Why it aligns:* Section 6's requirement that a monthly option always exist alongside any annual offer, and Appendix B's ban on forced annual billing — moving off annual billing is never penalized, obstructed, or made to feel like a loss.

---

# Appendix G — Revenue Ethics Charter

The principles below are permanent commercial invariants — immutable in the same sense Phase 0.5, Appendix F's Intelligence Principles are immutable. They must remain true regardless of which payment methods, pricing models, or growth strategies Vytal adopts in the future. Where any future decision would require violating one of these to proceed, the correct response is to not proceed.

1. **Revenue never overrides trust.** The single non-negotiable rule of this entire document (Section 13, Tier 1).
2. **Revenue never overrides safety.** Human Oversight and safety deference are never weighed against a financial outcome (Section 13, Tier 2; Phase 0.5, Section 9).
3. **Users always understand exactly what they are paying for.** Every plan and entitlement states its terms plainly, at the moment they're granted (Section 2, Section 3).
4. **No manipulative pricing.** Price and entitlement are always exactly what is disclosed — never inflated for the appearance of a discount, never obscured by structure (Section 6, Appendix B).
5. **No hidden fees.** Every charge is disclosed clearly before it is ever incurred (Appendix B).
6. **No deceptive discounts.** A discount is only ever measured against a price genuinely charged before, never a fabricated reference point (Appendix B).
7. **No artificial urgency.** Countdowns, scarcity, and limited-time framing are used only when genuinely true to the underlying offer's actual terms (Section 8, Appendix B).
8. **No dark patterns**, in any commercial flow, without exception — trials, promotions, upgrades, downgrades, and cancellation alike (Section 9, Section 11 Rule 10, Appendix B).
9. **No confusing feature fragmentation.** A single, coherent capability or answer is never split across a tier boundary to manufacture upsell pressure (Section 7).
10. **No silent removal of purchased value.** An entitlement already granted is never revoked without advance, disclosed notice and a defined, honest transition (Section 3, Section 11 Rule 4).
11. **No monetization of personal health data,** in any form, to any party, under any framing, at any tier (Section 1).
12. **Subscriptions exist to deliver more value — never to manufacture artificial scarcity** of something that should already be available at the person's current tier (Section 1, Section 7).
13. **Every paid capability must provide obvious, meaningful value** to the person paying for it — never merely a plausible-sounding differentiator invented to justify a price point (Section 2, Section 7).
14. **Pricing changes are communicated transparently, in advance, in plain language** — never discovered at the moment of a charge (Section 6).
15. **Existing customers are treated fairly when plans evolve.** Grandfathering is the default response to change, not a courtesy extended selectively or negotiated case by case (Section 6, Section 11 Rule 11).
16. **If Vytal makes a billing mistake, restoring the person's trust takes priority over protecting the revenue the mistake would otherwise have captured** (Section 13, Tier 1).
17. **Cancellation is exactly as easy as subscribing.** The business never engineers asymmetric friction between joining and leaving (Section 9, Section 11 Rule 9).
18. **Every Intelligence Domain, including Prediction Intelligence, reasons identically regardless of what a person pays.** Payment governs access, depth, cadence, and timing — never honesty, safety, confidence, or accuracy (Phase 0.5, Design Rule 14; Section 1, as made unmistakable in this document's most recent refinement).

---

# Consistency Review

Completed before final approval, as requested:

- **Terminology cross-check against Phase 0.1–0.5:** "trust over revenue," "material change," "confidence," "explainability," "user autonomy," "no dark patterns," and every module and domain name are used identically in meaning and phrasing to their originating documents. Phase 0.1's Section 7 (privacy) and Section 8 (success metrics), Phase 0.2's Subscription module contract, Phase 0.3's Subscription screens and flows, Phase 0.4's Subscription journeys and Trust Moments, and Phase 0.5's Design Rule 14 are referenced by name rather than restated, so this document cannot drift from their wording over time.
- **Module ownership:** unchanged and fully respected. Every commercial mechanic in this document is described strictly within Phase 0.2's existing Subscription module charter — tracking tier and billing state, and gating access to capability only. No mechanic here grants Subscription influence over Intelligence substance, and Section 11, Rule 16 restates this as an explicit, permanent boundary.
- **No implementation content:** confirmed by re-read — no payment processor, API, tax, or accounting detail appears anywhere in this document. Every plan, entitlement, and lifecycle is described at the level of what a person receives and experiences, never how it is technically enforced or billed.
- **No architecture, module, or principle from Phase 0.1–0.5 was changed.** This document adds a commercial specification on top of Phase 0.2's existing Subscription module and Phase 0.5's existing "gates access, never substance" rule — it does not redraw either.

### Final review — Section 13, Prediction clarification, Appendix F, Appendix G

Completed specifically for this refinement pass, per the request:

- **The Commercial Decision Hierarchy introduces no conflict with Phase 0.1–0.5.** Section 13 governs decisions made *about* the business (pricing, plans, cost, growth); it never governs what an Intelligence Domain reasons or recommends. Its introductory subsection states explicitly that it cannot conflict with Phase 0.5's Intelligence Priority Framework, because Phase 0.5's Design Rule 14 already makes commercial state invisible to Intelligence reasoning — the two hierarchies operate on entirely separate decision spaces by construction, not by coincidence.
- **No changes to Product Architecture (Phase 0.2) ownership.** Section 13 does not reassign any of Phase 0.2's 18 modules; it adds a precedence order for business decisions layered above the existing Subscription module's unchanged charter (tracking tier and billing state, gating access only).
- **No changes to Intelligence Architecture (Phase 0.5).** No section, domain, or rule in Phase 0.5 is modified. The Prediction clarification in Section 1 and throughout Section 2 restates Phase 0.5, Design Rule 14 more explicitly for a commercial audience — it does not add to or alter what that rule already required.
- **Subscription tiers still differ only by depth, cadence, and early access.** Re-read and confirmed across the revised Section 2: every instance of "full depth," "full Prediction Intelligence depth," or similar phrasing that could have implied a lower tier receives lesser reasoning quality has been replaced with explicit horizon/cadence/scenario-richness language, paired with an explicit statement that reasoning quality, confidence, and safety standards are identical at every tier (Section 1, Section 2, Section 3's entitlement table).
- **No payment-provider assumptions, no implementation details, no pricing numbers.** Confirmed by re-read of Section 13 and both new appendices — every example in Appendix F is described at the level of what changes for the person, never how it is technically enforced; Appendix G's principles are stated as permanent commitments, not technical controls.
- **Terminology remains consistent.** Section 13 reuses "trust," "confidence," "explainability," "material change," and "no dark patterns" exactly as defined in Phase 0.1–0.5 and earlier in this document; Appendix F reuses Section 3's exact entitlement categories (Capabilities, Usage, Limits, Temporary benefits, Lifetime benefits, Early access, Trials, Promotions, Grandfathered plans) without introducing new ones; Appendix G cross-references the specific section behind each principle rather than restating it.
- **The document remains future-proof.** Section 13's hierarchy, like Phase 0.5's Intelligence Priority Framework, is stated at a level that survives any future pricing model, plan structure, or payment method — nothing in this refinement pass ties any principle to a number, a provider, or a specific implementation choice.

No existing section was rewritten, restructured, or reversed. Every addition in this pass is either a new, clearly-scoped section/appendix or a clarifying strengthening of existing wording that was already ambiguous on exactly the point this refinement was asked to close.

Phase 0.6, with Section 13 and Appendices F and G, is ready for approval.
