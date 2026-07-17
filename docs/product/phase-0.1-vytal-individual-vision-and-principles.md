# Vytal Individual — Product Vision & Principles

**Phase 0.1 — Product Constitution**
**Status:** Foundational. This document does not expire with a release cycle — it is the standard every future phase of Vytal Individual is evaluated against.

---

## How to read this document

This is not a feature spec, a design brief, or marketing copy. It is the internal reference every engineer, designer, AI engineer, and product manager reads *before* touching Vytal Individual. When a future decision is ambiguous, this document — not precedent, not convenience, not a competitor's roadmap — is the tiebreaker.

Vytal Individual is not an extension of Vytal Gym. It shares backend infrastructure (AI, authentication, billing, notifications, BCA processing) because that infrastructure is genuinely generic — not because the products are the same thing wearing different skins. A person who uses Vytal Individual and also trains at a Vytal-powered gym should experience two products built for two different purposes, the way a doctor's own personal health app and the hospital's clinical system serve the same underlying facts about a body for entirely different audiences and goals.

**Gym = trainer & gym intelligence.** Vytal Gym exists to help a trainer or gym owner understand and act on what is happening across many members.
**Individual = personal fitness intelligence.** Vytal Individual exists to help one person understand and act on what is happening in their own body.

Everything below follows from that distinction.

---

## 1. Mission

> **Vytal Individual turns a person's own body composition, training, recovery, and daily behavior into continuous, explainable intelligence — so they always know what to do next, and why.**

Not a logging tool. Not a content library. Not a chatbot. An interpreter of one person's own signal, standing between raw data and a confident daily decision.

---

## 2. Vision (5–10 years)

In five to ten years, Vytal Individual should be the durable intelligence layer a person carries across their entire fitness life — independent of which gym they join, which trainer they hire, which wearable they buy, or which app is currently trending. The way a longitudinal medical record follows a patient regardless of which doctor they see next, Vytal Individual's model of a person should follow them regardless of which gym, coach, or tool they are currently using.

Concretely, that means:

- The product gets **structurally smarter every year** a person uses it, not just incrementally more featureful. Year five's guidance should be visibly, provably better-informed than year one's — because the model has more signal, not because the UI has more screens.
- Vytal Individual should be **useful on day one with zero external inputs**, and should become *more* valuable, not newly functional, as a person adds a gym relationship, a wearable, or a trainer. Optional integrations deepen the model; they never gate it.
- It should never become something a person "graduates from." A beginner and a ten-year veteran should both find it indispensable, because the product's value is in interpretation of *their* data, which never stops accumulating.
- It should be spoken of in the same breath as category-definers, not as "a fitness app with AI in it." The long-term ambition is to define the category of continuous personal fitness intelligence, not to compete inside the categories others already own (logging, wearables, content).

---

## 3. Product Statement

Vytal Individual is a personal fitness intelligence platform that continuously interprets an individual's body composition, training history, recovery patterns, and daily inputs to generate adaptive, explainable guidance across workouts, nutrition, and recovery — functioning as a private, always-available intelligence layer for one's own body, independent of whether that person trains at a gym, works with a trainer, or trains entirely on their own.

---

## 4. Positioning

### What Vytal Individual IS

- A **continuous intelligence layer** over a person's own fitness data — the product's core act is interpretation, not display.
- **Adaptive by construction**: the underlying model of the person updates as new signal arrives; guidance today is provably informed by everything known up to today.
- **Explainable by default**: every output can be traced back to the evidence that produced it.
- **Personal and private by default**: the relationship belongs to the individual, not to a gym, trainer, or employer.
- **Standalone-complete**: fully functional with no gym, no trainer, no wearable, no third-party integration.

### What Vytal Individual IS NOT

- Not a **logging product** whose value is the completeness of the log itself.
- Not a **hardware or wearable company** — it consumes whatever signal a person has (BCA scans, manual entries, optionally third-party devices), but builds and sells no sensor.
- Not a **general-purpose conversational AI** wearing a fitness costume — it does not reason from a blank context window each session; it reasons over one continuously-maintained, structured model of one person.
- Not a **social network or content feed** — no public profiles, feeds, likes, or follower graphs.
- Not **Vytal Gym** — no gym operations, no multi-member management, no trainer workflows. Those are a different product for a different job.

### Category positioning (not feature comparison)

The instinct to compare Vytal Individual feature-for-feature against named competitors produces the wrong roadmap, because those products largely compete in categories Vytal Individual does not intend to occupy:

| Product | Category it actually competes in | Why Vytal Individual is a different category |
|---|---|---|
| **MyFitnessPal** | Food/calorie **logging database**. Value = comprehensiveness and habit of manual entry. | For Vytal, logging is an input to intelligence, never the product. A person should feel the app understanding them, not feel the burden of feeding it. |
| **Strong / Hevy** | Workout **tracking and record-keeping** (sets, reps, PRs) as a siloed domain. | Vytal treats training history as one input among several (composition, recovery, nutrition, goals) synthesized into a single evolving model — not a standalone logbook. |
| **WHOOP** | Biometric **hardware + continuous physiological signal**. Value = "how ready is my body right now," sensor-driven. | Vytal is hardware-agnostic and reasons over a broader, structurally richer (if lower-cadence) picture — composition, training history, goals, adherence — to answer "what should I do," not only "how do I feel right now." |
| **Apple Fitness** | Workout **content + activity-ring motivation**, ecosystem-locked. | Vytal is not a content library and not a streaks/rings motivation product; it is a decision-support product, and it is not tied to any single hardware ecosystem. |
| **ChatGPT** (used for fitness questions) | **General-purpose conversational reasoning**, applied ad hoc, with no persistent structured model of the user and no accountability for the specific numbers involved. | Vytal only reasons over a grounded, continuously-updated, verifiable model of the person — never from a blank slate, never without evidence it can point to. |

**Vytal Individual's actual category has no incumbent yet: continuous personal fitness intelligence** — the synthesis of a person's composition, training, recovery, and goals into one evolving, explainable model that drives daily decisions. Every roadmap decision should be evaluated against *that* category, not against which of the above products shipped a similar-looking screen.

---

## 5. Core Product Principles

These are permanent. A feature that violates one of these needs the principle changed first — deliberately, rarely, and at this document's level — not quietly worked around in a ticket.

1. **Intelligence before information.** The product's job is to interpret data into a decision, not to present data and leave interpretation to the user. If a screen just displays numbers, ask what interpretation is missing.

2. **Transparency, explainability, and reversibility for anything that materially affects a user's health or training.** Any recommendation or feature that changes what a person is told to eat, how hard to train, how much to rest, or how to interpret their own body must be traceable, explainable in plain language, and — where the domain allows — reversible. This is not a nice-to-have; it is the same standard Vytal Gym already holds Trainer Intelligence to, and it is being established here first, for Individual, so it is never retrofitted under pressure. (See Section 6 for how this governs AI behavior specifically.)

3. **Every recommendation must be explainable.** No output should exist that the product cannot justify with the specific evidence behind it, on request, in plain language.

4. **Personalization increases over time, monotonically.** Day one is a reasonable starting point, never a ceiling. The model should never get "dumber" about a person as time passes — only more precise.

5. **The user owns their data.** Vytal is a custodian, never an owner. Full access, full export, full deletion, always available, never a paid feature.

6. **Privacy by design, not by policy.** Default to the minimum data sharing necessary for a feature to work. Broader sharing is opt-in, scoped, and revocable — never the default a user has to notice and turn off.

7. **Integrations are additive, never required.** A gym relationship, a trainer, a wearable, a third-party data source — each should make the model richer. None should be a precondition for the product to function or for a person to get value on day one.

8. **AI assists decision-making; it does not replace the user's agency.** The user remains the decision-maker. The product's job is to make that decision better-informed, not to make the decision disappear.

9. **Consistency over novelty.** A new feature must not destabilize the user's trust in, or mental model of, the product. Guidance should evolve gradually and legibly — a person should be able to trace why their plan looks different this week, never be surprised by it.

10. **One evolving profile, not a collection of disconnected feature silos.** Workouts, nutrition, recovery, and BCA history are facets of a single model of the person, not independent modules that happen to share a login.

11. **Every insight ties to an action.** An observation with no corresponding "so here's what to do" is incomplete — flag it as a gap, don't ship it as a feature.

12. **Never assume a gym, a trainer, or a coach.** The individual is fully served standalone. Any gym or trainer relationship is a layer added on top, never a dependency the base product quietly requires.

---

## 6. AI Principles

Vytal Individual's AI is a reasoning layer over one person's structured, continuously-updated model — not a general assistant, and not a decision-maker in its own right.

### What AI can do

- Interpret structured signal (BCA history, training history, recovery trend, adherence, stated goals) into a synthesized, personalized insight.
- Generate and adapt workout, nutrition, and recovery guidance as new signal arrives.
- Surface meaningful changes or risks in the person's trend data before they'd notice on their own.
- Explain its own reasoning, in plain language, on request and by default for material changes.
- Ask a clarifying question when the data available is ambiguous or insufficient, rather than guessing silently.

### What AI cannot do

- Cannot make a **material change to an active plan silently** — see the approval standard below.
- Cannot **diagnose a medical condition** or present itself as a licensed medical, nutrition, or training professional.
- Cannot **fabricate data** it does not have — no invented metrics, no implied measurements that were never taken.
- Cannot **override an explicit user constraint** (an allergy, an injury, an equipment limitation, a stated boundary) without surfacing the conflict to the user rather than silently working around it.
- Cannot produce a recommendation with **no evidence basis** it can point to if asked "why."

### Explainability

Every AI output must be traceable to the specific inputs that produced it. "Why is my calorie target changing this week" must have a real, inspectable answer referencing actual signal (e.g., a new BCA scan, a recovery trend, a logged change in training volume) — never a generic, templated justification.

### Confidence

Recommendations carry an implicit or explicit confidence tied to the quality and recency of the underlying data. A single BCA scan supports a lower-confidence, more conservative recommendation than three scans trended over three months. The product should be honest about what it doesn't yet know about a person, not paper over thin data with a confident-sounding output.

### Evidence

Guidance references the specific signals that drove it — "your recovery trend has been down for nine days, so this week's intensity is reduced" — rather than unattributed, generic advice that could have been written for anyone.

### User approval

Any **material** change to an active plan — a meaningfully different training intensity, a significant nutrition target shift, a change driven by a new BCA reading — must be surfaced to the user, with its reasoning, before or at the moment it takes effect, and the user must be able to reject or roll it back. Minor, expected, day-to-day adaptive tweaks (small daily variance the person has already implicitly agreed to by using an adaptive plan) may apply without an explicit approval click, but must always remain visible and reversible after the fact. The bar for "material" should be set conservatively; when in doubt, surface it.

### Adaptation

The underlying model updates continuously, but the guidance a person sees should change gradually and legibly. Volatile, whiplash recommendations — a plan that looks unrecognizable week to week without a clear reason — erode trust faster than any single wrong recommendation does. Stability of experience is itself a product requirement, not just a UX nicety.

---

## 7. Privacy Principles

### Consent

Consent is explicit, granular, and revocable per category of data use — BCA data, third-party integrations, sharing with a gym, marketing communications, and any future category are consented to independently. There is no single "I agree" that silently covers all of them.

### Data ownership

The individual owns their data outright. Vytal holds it as a custodian in service of the product's function, never as an asset of the business.

### Data portability

Full export, in a genuinely usable format, available on demand at any time. Portability is a right, not a retention lever — the product should never rely on export friction to keep a user.

### Deletion

Deletion is complete and verifiable on request, including from AI context and derived stores, subject only to legal retention obligations — which must be disclosed plainly, in advance, not discovered at the moment someone asks to leave.

### Integrations

Every third-party integration is opt-in, scoped as narrowly as the feature allows, and revocable at any time without degrading the core product below its standalone baseline.

### Gym sharing

If a person using Vytal Individual also trains at a Vytal-powered gym, there is **no automatic data sharing** between the Individual and Gym products in either direction. The two live in separate trust boundaries by default. Any sharing — a gym seeing an individual's BCA history, or an individual's gym activity informing their personal plan — requires the person's explicit, specific, revocable consent, scoped to exactly what is being shared. Shared backend infrastructure must never be mistaken, by engineers or by users, for shared data access.

---

## 8. Success Metrics

Revenue is a lagging consequence of the metrics below, not a target in its own right for this product.

- **User outcomes.** Measurable movement toward the person's stated goal — composition trend in the intended direction, safe and realistic progression, goals met or credibly re-scoped when they weren't realistic to begin with.
- **Long-horizon retention.** 90/180/365-day retention, not weekly-active-user counts. A product whose value compounds over years should be measured over years.
- **Adherence.** The proportion of recommended actions a person actually follows — the clearest available proxy for "is this guidance actually usable in someone's real life."
- **Recommendation acceptance rate.** The proportion of AI suggestions accepted versus overridden or rejected — a direct proxy for relevance and trust in the model's judgment.
- **Long-term engagement, not spiky engagement.** Sustained, low-friction return usage over a year is a success signal; engagement that depends on notification pressure or gamified loops is not, even if the raw session count looks identical.
- **Trust**, measured both explicitly (do users say they trust Vytal's recommendations) and implicitly (do users continue to let the AI adapt their plan automatically, rather than disabling automation and reverting to fully manual control).

**Explicitly not primary success signals:** session count, streak length, time-in-app, and notification click-through. These can all be manufactured by gamification without any of the outcomes above improving, and optimizing for them directly is how a product drifts into Section 9's boundaries.

---

## 9. Product Boundaries

Vytal Individual should deliberately never become:

- **Social media.** No public profiles, feeds, likes, or follower graphs. Fitness intelligence is a personal relationship with one's own data, not a performance for an audience.
- **A generic chatbot.** No free-form assistant persona detached from the person's actual structured model — every AI interaction is grounded in that person's real data, or it doesn't ship.
- **A calorie-logging-obsessed app.** Logging is a means to a model, never the primary loop. If the dominant daily interaction becomes manual food entry, the product has drifted from its category.
- **Gamified for its own sake.** Badges, streaks, and leaderboards are permissible only when they demonstrably improve adherence for a specific, measured reason — never as a growth-hacking layer bolted on to inflate engagement metrics disavowed in Section 8.
- **Feature-bloated.** No feature ships unless it measurably improves the quality of a decision the user has to make (see Section 10).
- **Hardware-locked.** Never dependent on proprietary hardware to function at its baseline.
- **A medical or diagnostic device.** Always educational and assistive; never diagnostic; never a substitute for licensed professional care, and always clear about that boundary to the user.
- **Dependent on any single gym or trainer relationship** to justify its own existence to the user.

---

## 10. Decision Framework

Every future feature request — from any team, at any seniority — passes through these gates before it is scoped, designed, or built. If the honest answer to any gate is **no**, the feature is not built until that specific concern is resolved; it is not waved through on the strength of the others.

1. **Does this improve the quality of a decision the user has to make?** If it's purely cosmetic or engagement-only with no decision-quality improvement, it fails here.
2. **Can its output be explained to the user in plain language, backed by real evidence?** If the honest answer is "not really," it fails, regardless of how good the underlying model is.
3. **Does it respect the user's ownership of and control over their data**, per Section 7? No exceptions for convenience or growth.
4. **Does it increase the person's independence and understanding, rather than their dependency on the app for its own sake?** A feature that makes someone more capable is different from one that just makes them log in more.
5. **Is the complexity it adds proportionate to the decision-quality it improves?** Every feature has a complexity cost — in the model, in the UI, in the support burden. A marginal insight is not worth a large complexity increase.
6. **If it materially affects health or training, is it transparent, explainable, and reversible** per Section 5, Principle 2 and Section 6? This gate cannot be traded off against speed to ship.
7. **Does it work standalone**, without requiring a gym, trainer, wearable, or other integration to deliver its core value? Integrations may enhance it, but must never gate it.
8. **Does it stay inside the boundaries in Section 9**, and align with the mission in Section 1? "Users are asking for it" is not sufficient justification on its own if the answer here is no.
9. **Would this still make sense inside the five-to-ten-year vision in Section 2**, or is it chasing a trend that a future team will have to quietly deprecate?

A feature that clears all nine gates is a candidate for the roadmap. A feature that fails even one is not — the gate that failed should be treated as the actual finding, and the feature revisited only once that specific concern is resolved.
