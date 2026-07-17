# Vytal Individual — Intelligence Architecture

**Phase 0.5 — Intelligence Architecture Specification**
**Status:** Foundational. Builds on [Phase 0.1 — Vision & Principles](./phase-0.1-vytal-individual-vision-and-principles.md), [Phase 0.2 — Product Architecture](./phase-0.2-vytal-individual-product-architecture.md), [Phase 0.3 — Information Architecture](./phase-0.3-vytal-individual-information-architecture.md), and [Phase 0.4 — User Journey & Experience](./phase-0.4-vytal-individual-user-journey-and-experience.md). None of those four documents are modified here. This phase defines *how Vytal thinks* — the permanent architecture underlying every AI capability in Vytal Individual, independent of which model, provider, or implementation technique realizes it in a given year.

---

## How to read this document

Phase 0.2 defined who owns what. Phase 0.3 defined where a person goes to see it. Phase 0.4 defined what it feels like to live with it over years. This document defines the thing itself: the reasoning discipline every AI capability in Vytal Individual must follow, regardless of which of Phase 0.2's modules it lives inside.

This is deliberately not an implementation document. It contains no prompts, no model choices, no API design, no data-storage design. If a future reader can point to a sentence here and say "this tells me which vendor to call," that sentence is wrong and should be removed. The test this document must pass is narrower and harder: **would this still be the correct description of how Vytal thinks in ten years, even if every model, every provider, and every inference technique in use today has been replaced twice over?** If the answer to that is ever no, the sentence describes an implementation, not an architecture, and does not belong here.

Four Phase 0.1 principles do the most work in shaping every section below, and are treated as load-bearing throughout rather than merely referenced:

- **Intelligence before information** — this document exists because Phase 0.2 separated modules that hold facts from modules that interpret them; Phase 0.5 defines the actual discipline of interpretation those modules must follow.
- **Explainability** — nothing in this document is permitted to produce an output that cannot be traced back to real evidence, in plain language, on request.
- **User autonomy** — every framework below is designed so the person remains the final decision-maker; the architecture accelerates their judgment, it never substitutes for it.
- **Trust over engagement** — every trade-off in this document, where one exists, resolves in favor of trust, even where a different resolution would look more impressive or increase usage.

Phase 0.2's 18 modules, their ownership, and their boundaries are unchanged and unchallenged by anything below. Where this document names a reasoning domain that spans more than one Phase 0.2 module, it says so explicitly — this document adds a *thinking discipline* on top of Phase 0.2's ownership, it never redraws Phase 0.2's ownership lines.

---

## 1. Intelligence Philosophy

### What intelligence means inside Vytal

Intelligence, inside Vytal Individual, is the act of turning what is known about one person into what they should understand and what they should do next — continuously, honestly, and in a form they can verify. It is not the possession of a large model, a large dataset, or a clever algorithm. A product can have all three and still contain zero intelligence in Vytal's sense, if it never closes the distance between raw signal and a confident, explainable, personal decision. Conversely, a product with a genuinely small amount of data can be highly intelligent in this sense, if what little it knows is interpreted honestly and put to real use.

This definition is deliberately narrower than "AI" in the popular sense. Vytal does not consider a capability intelligent merely because it involves a model — see Section 14's Validation Checklist, which exists precisely to keep that distinction sharp for every future capability proposed.

### The five layers, and why they must never blur

Every piece of understanding inside Vytal Individual sits at exactly one of five layers. A capability that blurs two of these layers together — that presents a Recommendation as though it were neutral Data, or an Insight as though it were already a Decision — has committed the single most corrosive failure mode this architecture exists to prevent.

```
DATA            the raw, unprocessed fact — a number, a reading, a logged event
   ↓
INFORMATION     data organized and contextualized, but not yet interpreted
   ↓
INSIGHT         information interpreted into meaning — what it indicates, at a stated confidence
   ↓
RECOMMENDATION  a specific, actionable next step derived from an insight
   ↓
DECISION        the person's own act of accepting, modifying, or rejecting the recommendation
```

**Data** is what actually happened, with no opinion attached: a body-fat percentage from a scan, a logged meal, a completed set, a subjective readiness rating. Data is captured once and never silently altered — this is Phase 0.2's Memory module, and Design Rule 4 ("Memory stores events, never opinions") is this layer's contract stated in architectural terms.

**Information** is data organized into a form that can be reasoned over — a queryable series of the last six body-fat readings, a training-load history for the last eight weeks. Information still carries no judgment; it answers "what is the record," never "what does it mean." This, too, is Memory's domain — the queryable form of the same neutral record.

**Insight** is the first layer that carries interpretation. It is produced by exactly one class of module — Phase 0.2's Intelligence modules (Body, Lifestyle, Recovery, Training, Nutrition) plus Prediction — and it always carries an explicit, honest confidence (Section 4). "Your body-fat trend has declined meaningfully over six weeks" is an Insight; the six raw readings behind it are Information.

**Recommendation** is a specific, actionable instruction derived from one or more Insights — "reduce this week's intensity by roughly 15%," "target this range of daily protein." A Recommendation is never fabricated independent of the Insight that justifies it, and per Phase 0.2 Design Rule 3, it originates only from an Intelligence module, never from Insights, Home Intelligence, or Notifications, which may only prioritize, explain, or deliver it.

**Decision** is not produced by Vytal at all — it belongs entirely to the person. It is the act of accepting, adjusting, or rejecting a Recommendation. Vytal's job ends at Recommendation; the Decision layer exists in this stack specifically to make it structurally impossible for the architecture to think of itself as the one making the call.

### Why the layers must never be confused

Every trust failure this architecture is built to prevent traces back to two layers being silently collapsed into one:

- Presenting **Information as Insight** — showing a chart with no interpretation and letting the person infer meaning the product should have stated plainly, or worse, implying meaning was already validated when it was only displayed. Phase 0.1's "intelligence before information" principle exists specifically to keep Vytal on the correct side of this line: a screen that only displays data has not yet done Vytal's job.
- Presenting **Recommendation as Decision** — applying a plan change and only notifying the person afterward, without ever surfacing it as something they could have declined. This is the single fastest way to violate Phase 0.1's "AI assists; it does not replace the user's agency" principle, and Section 6's Adaptation Framework and Section 9's Human Oversight exist largely to police this exact boundary.
- Presenting **Insight as Data** — stating an interpretation with the unearned certainty of a raw fact ("your body fat is 18%" instead of "based on your last reading, interpreted against your six-week trend, your body fat is estimated around 18%"). Confidence (Section 4) exists specifically so an Insight never has to borrow Data's certainty to sound credible.

A useful internal test: at any point a capability is being designed, ask which of the five layers it actually occupies, and whether the words used to present it to a person honestly reflect that layer. If a Recommendation is described using Data's language of certainty, or a Decision is made to feel automatic rather than chosen, the layer has blurred, and the capability needs to be redesigned before it ships — not explained away afterward.

---

## 2. Intelligence Lifecycle

Every AI action inside Vytal Individual, regardless of which Intelligence domain (Section 3) produces it, moves through the same nine-stage lifecycle. No domain is permitted a shortcut through it — the lifecycle is what keeps Vytal's many domains behaving as one coherent intelligence rather than a collection of independent models that happen to share a login.

```
OBSERVE  →  UNDERSTAND  →  REASON  →  RECOMMEND  →  EXPLAIN  →  USER DECIDES  →  LEARN  →  ADAPT  →  IMPROVE
```

**Observe.** Signal enters the system — a BCA reading, a logged workout or meal, a subjective check-in, a reported life-context change, or normalized signal arriving through Integrations. This stage produces Data and Information only (Section 1); it never interprets. In Phase 0.2 terms, this is Memory recording an event, and Integrations normalizing external signal into the same shape native signal takes.

**Understand.** The relevant Intelligence domain (Section 3) interprets newly observed signal in the context of everything already known about this person — Profile's facts, Goals' stated intent, and Memory's accumulated history. This stage produces an Insight: a confidence-weighted read of current state, never yet a recommendation.

**Reason.** Where a decision-bearing domain (Training, Nutrition, Recovery Intelligence) is involved, this stage synthesizes multiple Insights — the person's own state, other domains' current outputs, Goals, and Profile's constraints — into a candidate course of action. This is where lateral reads happen (e.g., Training Intelligence reasoning over Recovery Intelligence's readiness output before finalizing a workout, per Phase 0.2's Layer 2 architecture).

**Recommend.** The domain finalizes a specific, actionable Recommendation, with its confidence and evidence attached. Per Section 1, a Recommendation is never issued without the Insight that justifies it, and never originates outside an Intelligence domain.

**Explain.** The Recommendation and its evidence are translated into a plain-language explanation a person can actually read and verify — in Phase 0.2 terms, this is Insights' sole responsibility, and Section 5's Explainability Framework is the fixed shape every explanation must take.

**User decides.** The person accepts, modifies, or rejects the Recommendation. Per Phase 0.1's User Approval principle and Section 6 of this document, the bar for what requires an explicit decision versus what may apply automatically is set by materiality, is configured through Settings, and is always visible and reversible after the fact regardless of which path was taken.

**Learn.** The outcome of that decision — accepted as-is, modified, or rejected — is recorded as neutral fact. In Phase 0.2 terms, this is Memory, and it is recorded with the same neutrality as any other event: Memory does not judge whether the rejection was "correct," it only preserves that it happened.

**Adapt.** The relevant domain updates its next Understand/Reason pass using the newly recorded decision alongside fresh signal. A repeatedly rejected class of recommendation is itself signal the domain must reason over — not ignored, and not overridden by insisting on the same recommendation again unchanged.

**Improve.** Across many cycles, the domain's Insights sharpen, its confidence appropriately rises as real history accumulates, and its Recommendations become more precisely targeted to this specific person. This stage is the architectural expression of Phase 0.1's "personalization increases over time, monotonically" principle — improvement is expected to be structural (better-informed reasoning) rather than merely additive (more features).

The lifecycle is a loop, not a pipeline that terminates: **Improve** feeds directly back into the next **Observe**, because a more sharply-understood person changes what's worth observing next (e.g., a domain that has learned a person's schedule pressure repeats every Sunday evening will weight a Sunday check-in differently than an arbitrary weekday one). No domain in Section 3 is exempt from any of these nine stages, though the *speed* of a single pass through the loop varies enormously by domain — a single check-in can complete a full pass in seconds, while a body-composition trend may take a full lifecycle pass across weeks.

---

## 3. Intelligence Domains

Each domain below is a reasoning capability, not a new organizational unit — every domain is explicitly anchored to the Phase 0.2 module(s) that own the facts and outputs involved. Where a domain's reasoning spans more than one Phase 0.2 module by design, this is stated plainly rather than papered over, consistent with Phase 0.2's own treatment of "Milestone recognition" as a deliberately dual-owned feature rather than a false single ownership.

Each domain is defined by: Purpose, Inputs, Outputs, Boundaries, Confidence, Failure Cases, Future Expansion.

---

### Training Intelligence

**Owning module (Phase 0.2):** Training Intelligence.

**Purpose:** Reason about what this person should physically do, and how that should change as their body, recovery, and life context change.

**Inputs:** Goals; Profile's constraints (equipment, injury history, experience); Body Intelligence's current state; Recovery Intelligence's readiness; Lifestyle Intelligence's context; Memory's adherence and training history.

**Outputs:** Current training guidance, its confidence, and the specific evidence behind it.

**Boundaries:** Never reasons about nutrition substance. Never overrides an explicit constraint (an injury, an equipment limitation) — a conflict between a goal and a constraint is surfaced, never silently resolved by ignoring the constraint. Never decides whether the underlying goal is realistic — that is Prediction Intelligence's domain, consumed here as an input, not re-derived.

**Confidence:** Rises with adherence history and Recovery Intelligence's readiness signal reliability; a plan generated from a single Profile entry with no logged training history carries visibly lower confidence than one informed by months of completed sessions.

**Failure cases:** Insufficient training history to know what actually works for this person (defaults to conservative, evidence-light guidance, stated as such); a constraint conflict with the stated goal (surfaced, not silently resolved); a Recovery Intelligence readiness signal that is missing or stale (guidance defaults toward caution, never toward assuming full readiness).

**Future expansion:** Real-time form or movement-quality signal (via Integrations, per Phase 0.2 Section 7) enriches this domain's Understand stage without changing its Purpose, Inputs class, or Outputs class.

---

### Nutrition Intelligence

**Owning module (Phase 0.2):** Nutrition Intelligence.

**Purpose:** Reason about what this person should eat, and how that should change as their body, training load, and life context change.

**Inputs:** Goals; Profile's constraints (allergies, dietary preference); Body Intelligence's current state; Training Intelligence's current load; Lifestyle Intelligence's context; Memory's adherence history.

**Outputs:** Current nutrition guidance, its confidence, and the specific evidence behind it.

**Boundaries:** Never reasons about training substance. An allergy or dietary restriction is an absolute constraint, never a soft preference weighed against other factors — this domain has zero tolerance for constraint violation, a stricter standard than any other domain's boundary in this document, because the failure mode here is a safety failure, not only a trust failure (Phase 0.4, Section 3).

**Confidence:** Rises with logged adherence and with Body Intelligence's trend reliability; a first plan generated before any meal has been logged carries explicitly low confidence.

**Failure cases:** Conflicting stated preferences (e.g., a goal implying a deficit alongside a reported preference for a food pattern that resists it) surfaced to the person rather than silently resolved in either direction; sparse logging (confidence honestly reduced, never masked); any risk of a restriction violation halts the recommendation rather than proceeding on a best guess.

**Future expansion:** Computer-vision-based food logging and grocery/delivery/menu integrations (per Phase 0.2 Section 7) enrich this domain's Observe and Understand stages without changing its charter.

---

### Body Intelligence

**Owning module (Phase 0.2):** Body Intelligence.

**Purpose:** Reason about what this person's body composition data means over time — trend, not snapshot.

**Inputs:** Body composition readings (via BCA processing or Integrations); Profile's baseline context; Memory's historical record of prior readings.

**Outputs:** A current, evidence-backed interpretation of composition status and trend, with an explicit confidence level.

**Boundaries:** Never generates a workout or nutrition plan itself — its output is consumed by Training and Nutrition Intelligence, not substituted for them. Never treats a single reading as a trend.

**Confidence:** The most directly data-volume-sensitive domain in the architecture — confidence rises specifically and visibly with the number and recency of readings, and this relationship is made explicit to the person (Section 4) rather than left implicit.

**Failure cases:** A single reading with no trend yet (stated explicitly as a starting point, never presented as an established trajectory); two readings that conflict with expected physiological plausibility (flagged rather than averaged away silently); a long gap between readings (confidence in "current" state decays explicitly, per Phase 0.4's re-engagement gap tiers).

**Future expansion:** Wearable-enriched composition signal, medical-grade integrations, and computer-vision-based physique tracking (per Phase 0.2 Section 7) enrich this domain's Observe stage without changing its Purpose or Outputs.

---

### Recovery Intelligence

**Owning module (Phase 0.2):** Recovery Intelligence.

**Purpose:** Reason about how ready this person is to train, right now.

**Inputs:** Subjective readiness check-ins; training load history from Memory; recovery-relevant Integrations signal where connected; Lifestyle Intelligence's context.

**Outputs:** A current readiness assessment and recovery recommendation, consumed by Training Intelligence before it finalizes a workout.

**Boundaries:** Never modifies the workout plan itself — it supplies the readiness input Training Intelligence reasons over. Never owns the broader life-context interpretation that produced part of its own input (that's Lifestyle Intelligence).

**Confidence:** Lower when readiness rests on subjective check-in alone; rises when corroborated by objective signal (training-load consistency, or, where connected, wearable-derived recovery signal) and by a longer window of consistent check-in history.

**Failure cases:** A missed or skipped check-in (defaults toward conservative readiness assumptions, never toward assuming full readiness by default); conflicting signal (a subjective "fine" against an objective load pattern suggesting otherwise) surfaced rather than silently resolved in either direction; a long gap in check-ins (confidence explicitly resets, per Phase 0.4 Section 8's re-engagement tiers).

**Future expansion:** Wearable-based objective recovery signal (HRV, sleep staging) and injury-risk flagging as a natural extension of readiness assessment (per Phase 0.2 Section 7).

---

### Lifestyle Intelligence

**Owning module (Phase 0.2):** Lifestyle Intelligence.

**Purpose:** Reason about the broader context of daily life that isn't itself training, nutrition, body composition, or recovery data, but materially changes how all of those should be read.

**Inputs:** Direct check-ins or reports (schedule pressure, travel, stress, major life events, equipment or environment changes); environmental Integrations signal where connected.

**Outputs:** A current life-context assessment, consumed by Training, Nutrition, and Recovery Intelligence to adjust tone, timing, and expectations — never the substance of their domains.

**Boundaries:** Never assesses physical readiness itself (Recovery Intelligence). Never generates a plan — it supplies context other domains weigh.

**Confidence:** Rises with reporting consistency and, where relevant, corroborating environmental signal (e.g., a calendar integration confirming reported travel).

**Failure cases:** No context reported (other domains reason without a context adjustment, explicitly, rather than assuming a false "normal" state); reported context that appears extreme or persistent (e.g., sustained high stress over many weeks) is a signal this domain surfaces for Section 9's Human Oversight consideration, not something it silently absorbs indefinitely as routine input.

**Future expansion:** Calendar and location integrations, and stress-signal input from a connected wearable (per Phase 0.2 Section 7), enrich this domain's Observe stage.

---

### Goal Intelligence

**Owning modules (Phase 0.2):** Goals (captures intent) and Prediction (assesses feasibility). Goal Intelligence is a reasoning domain that spans these two modules by original design, not a new module or a blurring of their boundary — Phase 0.2 already separates "what a person wants" (Goals) from "whether it's realistic" (Prediction), and this domain names the reasoning discipline that connects the two without merging their ownership.

**Purpose:** Turn a person's stated intent into a target that is both true to what they want and realistic given what's known about them — and to keep that target honest as new signal arrives.

**Inputs:** The person's stated target and timeframe (Goals); Memory's historical record and current Intelligence-domain outputs (via Prediction); prior goal history.

**Outputs:** An active, current goal that has been feasibility-assessed, with a clear record of whether and how it has been adjusted, and why.

**Boundaries:** Never silently narrows or waters down a stated goal to make it "safely" achievable without surfacing that adjustment to the person for their own decision. Never rubber-stamps a goal the evidence doesn't support merely because the person asked — Phase 0.4's Trust Moments (Section 5) treats respectful pushback as a trust-building event, not a friction cost to be minimized.

**Confidence:** Directly tied to how much reliable history exists to assess feasibility against — a first goal, set before any BCA or training history exists, is explicitly a provisional target rather than a fully assessed one.

**Failure cases:** A goal stated before enough history exists to assess it (accepted, clearly labeled provisional, revisited once real signal accumulates — never silently treated as fully validated); a goal that becomes infeasible mid-course due to changed circumstances (flagged proactively, framed as recalibration per Phase 0.4's Failure Recovery, never as failure); multiple simultaneous goals in tension (surfaced explicitly, with the tension named, never silently prioritized without the person's input).

**Future expansion:** Multi-goal sequencing, event-based goals (peaking for a date), and collaborative goal-setting with a coach (per Phase 0.2 Section 7's coach-marketplace pattern) extend this domain's Inputs without changing its charter.

---

### Prediction Intelligence

**Owning module (Phase 0.2):** Prediction.

**Purpose:** Forecast where this person's current trajectory leads, at an honest confidence.

**Inputs:** Memory's historical record; current outputs from Body, Training, Nutrition, and Recovery Intelligence; Goals.

**Outputs:** A trajectory forecast and feasibility assessment, with explicit confidence and uncertainty, consumed by Goal Intelligence, Insights, and Home Intelligence.

**Boundaries:** Forecasts; never prescribes. It never decides what training or nutrition change to make in response to its own forecast — that remains Training/Nutrition Intelligence's decision, informed by, never dictated by, this domain's output.

**Confidence and uncertainty:** Section 8 (Prediction Philosophy) governs this domain specifically and in full detail; every forecast this domain issues carries both a confidence level and an explicit statement of what would have to be true for the forecast to be wrong.

**Failure cases:** Insufficient history to forecast responsibly (declines to forecast, per Section 8, rather than guessing); a forecast repeatedly and significantly missed against actual outcomes (triggers a recalibration of this domain's own confidence-setting behavior, not just a one-off apology framed to the person); conflicting near-term signals that make a single trajectory misleading (communicates a range or explicit uncertainty rather than a false single number).

**Future expansion:** Longer-horizon forecasting as multi-year history accumulates, and scenario modeling ("what if" comparisons), extend this domain's Reason stage without changing its charter.

---

### Behavior Intelligence

**Owning modules (Phase 0.2):** Distributed by design across Training Intelligence, Nutrition Intelligence, Recovery Intelligence, and Prediction — each of which already reasons over Memory's adherence record as part of its own charter. Behavior Intelligence is not a new module and does not centralize adherence interpretation into one place; Phase 0.2 deliberately keeps the reading of behavioral signal coupled to the specific guidance it affects (Design Rule 11: one feature, one owning module), rather than creating a single generic "behavior model" that no domain is specifically accountable for. This domain names the reasoning discipline that recurs across those owners.

**Purpose:** Interpret what a person actually does — versus what was recommended — as signal in its own right, distinct from the recommendation's own merit.

**Inputs:** Memory's record of adherence, modification, and rejection across every domain; the specific recommendation each behavior responds to.

**Outputs:** A behavioral-pattern read (e.g., consistent partial adherence to a specific workout type, a recurring day-of-week drop-off, a pattern of modifying rather than rejecting a specific kind of nutrition guidance), consumed by the owning domain whose guidance the pattern relates to.

**Boundaries:** Never treats a rejection or modification as evidence the person is "non-compliant" — a repeatedly modified recommendation is evidence the recommendation needs to adapt, not evidence the person needs correcting. Never optimizes for maximizing acceptance rate as an end in itself — Recommendation acceptance rate (Phase 0.1, Section 8) is a *diagnostic* signal about relevance, never a target a domain is permitted to chase by making recommendations blander or less genuinely personalized.

**Confidence:** Rises with the number of independent instances of a pattern observed — a single missed session is not a pattern; several missed sessions on the same weekday, across several weeks, is.

**Failure cases:** Too few data points to distinguish a real pattern from noise (no pattern is claimed); a pattern that could plausibly reflect a Section 9 Human Oversight concern (e.g., a pattern consistent with disordered eating behavior, not simple non-adherence) is escalated to Section 9's deference standard rather than "optimized around."

**Future expansion:** Richer behavioral signal from wearables or computer vision (e.g., detecting an in-progress workout being cut short) extends this domain's Inputs without changing which module owns the resulting adaptation.

---

### Memory Intelligence

**Owning module (Phase 0.2):** Memory, for storage and neutrality; the specific Intelligence domain that reads a given piece of history, for any interpretation drawn from it. Memory Intelligence is not Memory doing interpretation — Phase 0.2 Design Rule 4 ("Memory stores events, never opinions") is unchanged and unchallenged here. Memory Intelligence names the *philosophy* of what gets remembered, promoted, retained, or allowed to expire — the reasoning discipline that governs Memory's charter, detailed fully in Section 7.

**Purpose:** Ensure the record Vytal keeps is complete, honest, and structured so that every other domain can trust it as ground truth — while remaining deliberately intentional about what is retained indefinitely versus allowed to expire.

**Inputs:** Every event produced by every module.

**Outputs:** A queryable historical timeline, and — governed by Section 7 — a small set of things promoted from raw event history into durable Preferences or Facts that other domains may rely on directly (e.g., a repeatedly reported equipment limitation being promoted into Profile, rather than re-derived from scratch each time from a long event history).

**Boundaries:** Never originates a recommendation. Never quietly discards a historical event — deletion happens only through Privacy's explicit, user-initiated mechanism (Phase 0.2, Phase 0.1 Section 7), never through the ordinary operation of this domain.

**Confidence:** Not applicable in the same sense as other domains — Memory Intelligence does not produce confidence-weighted interpretations itself; it produces the record other domains draw confidence from. Its own reliability standard is completeness and neutrality, not confidence.

**Failure cases:** An event recorded incompletely (flagged as such rather than silently treated as full-fidelity); a conflict between two remembered facts (e.g., a stated equipment change contradicting an older one) surfaced to Profile for correction rather than silently resolved by picking one.

**Future expansion:** New event types as new signal sources are added (wearable streams, computer-vision events, voice-interaction logs) — the charter (record neutrally, curate intentionally) never changes, only the range of what's recorded (mirrors Phase 0.2 Appendix A's identical statement for the Memory module).

---

## 4. Confidence Framework

### What confidence means

Confidence is Vytal's honest, explicit statement of how much a given Insight, Recommendation, or Prediction should be trusted, given the quality, quantity, and recency of the evidence behind it. Confidence is not a hedge inserted to avoid liability — it is itself a piece of information the person needs in order to correctly weigh a recommendation, exactly as a competent human advisor would say "I'd want to see a bit more before I'm sure" rather than presenting a guess with false authority.

Confidence attaches to Insights, Recommendations, and Predictions specifically — never to raw Data or Information (Section 1), which are simply what happened, not a judgment call with a confidence level of its own.

### How confidence changes

Confidence in any given domain (Section 3) moves according to the same small set of forces, applied consistently:

- **Volume of relevant evidence.** More independent, relevant data points raise confidence; a single BCA reading supports lower confidence than three readings trended over three months (Phase 0.1, Section 6).
- **Recency of evidence.** Older evidence contributes less to current confidence than recent evidence, and a long gap since the last relevant signal actively lowers confidence rather than leaving a stale number unchanged (Phase 0.4, Section 8's re-engagement tiers are this principle applied to the person-facing experience).
- **Consistency of evidence.** Signal that agrees with itself across multiple readings or reports raises confidence faster than an equal volume of contradictory signal.
- **Corroboration across domains.** An Insight corroborated by a second, independent domain (e.g., Recovery Intelligence's readiness dip corroborated by Lifestyle Intelligence's reported high-stress week) supports higher confidence than either domain's read alone.
- **Directness of the evidence to the claim.** A domain reasoning close to its direct evidence (Body Intelligence interpreting an actual BCA reading) supports higher confidence than a domain reasoning further from direct evidence toward a more speculative claim (Prediction forecasting six months out from eight weeks of history).

### How users should see confidence

Confidence must be visible wherever it materially affects how much weight a person should place on a Recommendation, and expressed in plain language tied to what's actually known — never as a bare, unexplained number or a decorative progress bar. "Based on your first reading" and "based on three readings trended over three months" are both honest, both plain, and both immediately meaningful without requiring the person to know what "82% confidence" is supposed to mean about their own body. A numeric or visual confidence indicator may supplement this plain-language grounding; it may never replace it.

### When confidence should decrease

Confidence decreases whenever the forces above move against it — new evidence contradicts prior evidence, relevant history goes stale, reporting lapses, or a domain's own track record of forecasts is shown to have been miscalibrated (Section 8). Confidence decreasing is never treated as a failure to hide; a domain that honestly lowers its own confidence when warranted is behaving correctly, and Section 10's Trust Framework treats this behavior as a trust-building mechanism, not a weakness to be minimized in how it's presented.

### When AI should refuse to recommend

A domain refuses to issue a Recommendation, rather than issuing one at low confidence with a caveat, when:

- Issuing any recommendation at all would require inventing a fact not actually known (Section 11's Design Rules forbid this outright, at any confidence level).
- The only available course of action would require overriding an explicit user constraint with no way to satisfy both the constraint and the goal (the conflict is surfaced instead — Section 1's Boundaries for Training and Nutrition Intelligence).
- The situation falls within Section 9's Human Oversight categories, where deferring to a person or a professional is the only responsible action regardless of how much data exists.

### When AI should ask for more information

A domain asks a clarifying question, rather than guessing silently, whenever the ambiguity is resolvable by a single piece of information the person can readily provide, and guessing wrong would materially change the resulting Recommendation. This is a deliberate middle path between refusing outright and guessing: it is used far more often than outright refusal, and is the default response to ordinary data gaps (a missing dietary preference, an unclear equipment description) rather than proceeding on an unstated assumption.

### When AI should recommend professional advice instead

A domain defers to professional advice, rather than producing its own recommendation, whenever the situation matches one of Section 9's Human Oversight categories — a medical concern, a pain or injury report, a pattern consistent with disordered eating, or a goal whose pursuit would itself be unsafe. This is never a fallback used only when a domain is "unsure" in the ordinary sense (that case is handled by lower confidence or a clarifying question); it is a categorical redirection used specifically when the domain and the confidence framework itself are the wrong tool for the situation, no matter how much data is available.

### Confidence must be explainable

Every confidence level, at every layer, must be traceable to the specific forces above that produced it — "why is this low-confidence" must have a real answer ("only one reading exists yet," "your last three check-ins conflict with each other," "this forecast extends further than your history supports") and never a generic disclaimer that could apply to any recommendation Vytal has ever made.

---

## 5. Explainability Framework

Every Recommendation that materially affects what a person is told to do — per Phase 0.1's Principle 2 and 3 — must be able to answer all eight of the following, on request, and by default whenever the change is material (Section 6 defines materiality). This is the one permanent explanation shape every domain in Section 3 uses; no domain is permitted its own bespoke explanation structure.

1. **What?** The specific recommendation, stated plainly — not "your plan has been optimized," but the actual, concrete change.
2. **Why?** The specific reasoning that connects the evidence to this particular recommendation, in the person's own terms, not a generic template that could describe any recommendation Vytal has ever made.
3. **Evidence?** The specific, real signal this recommendation is grounded in — a named BCA reading, a named recovery trend, a named change in adherence — never an unattributed appeal to "your data."
4. **Confidence?** The honest confidence level behind this recommendation, per Section 4, expressed in plain language tied to what's actually known.
5. **Expected outcome?** What this recommendation is intended to produce, and over what honest timeframe — never an implied guarantee.
6. **Trade-offs?** What this recommendation costs or risks relative to an alternative — e.g., a faster approach to a goal that carries more fatigue risk, stated plainly rather than omitted because it's less flattering to the recommendation.
7. **Alternatives?** What else was considered or would also be reasonable, where a genuine alternative exists — this keeps the person aware they retain real choices, not just a single prescribed path.
8. **Override?** Exactly how the person can reject, modify, or roll back this specific recommendation, stated concretely rather than assumed to be self-evident.

A Recommendation that cannot honestly answer all eight — because the underlying reasoning genuinely doesn't have an answer to one of them — does not ship in that form. Per Section 11's Design Rules, an unanswerable question here is treated as a signal the recommendation needs more evidence or a lower confidence framing, not as a prompt to write around the gap with vaguer language.

This framework does not mean every Recommendation is delivered as an eight-part essay every time — Phase 0.4's journey stages (Section 2) already establish that later-stage users need less unprompted detail as trust is earned. What must always be true is that all eight answers *exist* and are retrievable on request (Phase 0.3's "Why Did My Plan Change?" is this framework's permanent home in the navigation); what varies by trust stage is how much of it is surfaced by default versus available one tap away.

---

## 6. Adaptation Framework

### How Vytal adapts

Adaptation is any change to guidance made in response to new signal. Every adaptation, regardless of size, is explainable (Section 5) and traceable to real evidence (Section 1). What varies by scenario is **materiality** — how large or unexpected a change is relative to what the person would reasonably anticipate — and materiality is what determines whether an adaptation applies automatically (subject to Settings' automation preference) or requires the person's explicit decision before or at the moment it takes effect, per Phase 0.1's User Approval standard.

The bar for "material" is set conservatively throughout this framework: when a scenario could plausibly go either way, it is treated as material, and surfaced explicitly, rather than risking a silent, unrecognized change to guidance.

### Representative adaptation scenarios

- **Goal changes.** Goal Intelligence re-runs feasibility against the new target; Training and Nutrition Intelligence re-target their guidance. Always material, always explicit, per Phase 0.4's Goal Update journey — a goal change is never absorbed silently into the next ordinary guidance cycle.
- **Travel.** Lifestyle Intelligence's context signal adjusts Training and Nutrition Intelligence's expectations (equipment availability, schedule pressure). Typically applies as an expected, minor adaptation the person has implicitly agreed to by reporting the travel, remaining visible and reversible, but not requiring a fresh explicit approval for every daily variation it produces.
- **Missed workouts.** Training Intelligence recalibrates rather than repeating the missed plan unchanged (Phase 0.4, Section 3, "Recovering from missed workouts"); a short gap adapts as an expected minor variance, while a sustained pattern (Behavior Intelligence, Section 3) triggers a more material, explicitly explained recalibration rather than an unexplained drift in intensity.
- **Excellent progress.** Body Intelligence's trend and Training/Nutrition Intelligence's adherence read support increasing intensity or tightening a target. This is adaptation exactly like a setback, held to the identical explainability and evidence standard — a positive change is never applied with less scrutiny or less explanation just because it's welcome news.
- **Poor recovery.** Recovery Intelligence's reduced readiness assessment leads Training Intelligence to reduce intensity or prioritize rest. Typically an expected, minor day-to-day adaptation; a sustained multi-week readiness decline escalates toward materiality and, depending on severity, toward Section 9's Human Oversight consideration.
- **Lifestyle changes.** A reported change in equipment, schedule, or life circumstance (Lifestyle Intelligence) propagates to Training and Nutrition Intelligence's constraints; a genuinely new constraint (new equipment access, a new schedule pattern) is treated as material the first time it's applied, then folds into ordinary expected variance afterward.
- **New BCA.** Body Intelligence re-interprets trend; if the new reading meaningfully changes the trend read (Section 4), Training and Nutrition Intelligence's guidance may shift materially, always with the new reading named explicitly as the evidence (Section 5).
- **Long inactivity.** Per Phase 0.4 Section 8's re-engagement tiers, confidence across Recovery and (for longer gaps) Body Intelligence explicitly resets before new guidance is pushed; re-establishing current state is treated as a precondition for any adaptation, not an afterthought once new guidance is already generated.
- **Subscription changes.** Per Phase 0.2, Subscription only ever gates *access* to a capability, never the *substance* of what an entitled capability recommends — a downgrade may remove a feature's availability, but it never causes any Intelligence domain to reason differently about the person's body or goals within whatever remains entitled.

### Adaptation feels intentional, never surprising, never invisible

This is achieved by three permanent commitments, each already stated elsewhere in Phase 0 and restated here as this framework's specific obligation:

- **Never invisible.** Every adaptation is recorded to Memory and remains inspectable after the fact, regardless of whether it required explicit approval in the moment (Phase 0.1, Section 6).
- **Never surprising.** A person is never the last to learn that their own plan changed — the explanation (Section 5) is available at the moment of the change, not discovered after the fact by noticing the plan looks different.
- **Never volatile.** Guidance changes gradually and legibly; an unrecognizable week-to-week plan with no traceable reason erodes trust faster than any single wrong recommendation, per Phase 0.1's stability requirement — this is why expected minor variance is treated differently from material change, rather than collapsing every adaptation into the same heavy-handed approval flow, which would itself create a different kind of instability (approval fatigue that trains people to click through explanations without reading them).

---

## 7. Memory Philosophy

### What Vytal remembers, and why

Memory Intelligence (Section 3) distinguishes six categories of remembered content, each retained for a different reason:

- **Facts.** Stable attributes about the person — physical baseline, equipment, dietary restrictions, injury history (Phase 0.2's Profile). Retained indefinitely because every domain's reasoning depends on them being current and available without re-derivation, and kept as *current state*, not a full history of every prior value.
- **Patterns.** Behavioral regularities recognized across many events (Behavior Intelligence, Section 3) — a recurring weekday drop-off, a consistent partial-adherence type. Retained as an interpreted summary, distinct from the raw events that produced it, and re-derived periodically rather than treated as permanently fixed once observed.
- **Preferences.** Explicit configuration choices — automation level, notification cadence, units (Phase 0.2's Settings). Retained indefinitely, and never inferred silently on the person's behalf where an explicit preference exists to be asked instead.
- **Goals.** Stated intent and its history of revision (Phase 0.2's Goals). Retained permanently, including prior, superseded goals — per Phase 0.4's explicit design decision, changing a goal never archives or hides what came before it.
- **Temporary context.** Time-bound situational signal — a reported travel window, a specific stressful week (Lifestyle Intelligence). Retained only as long as it remains relevant to interpreting current guidance, then allowed to expire rather than continuing to color reasoning indefinitely after its relevance has passed.
- **Long-term memory.** The full historical event ledger (Phase 0.2's Memory) — every reading, workout, meal, check-in, and recommendation outcome, preserved permanently as the substrate every domain's trend-reasoning and Prediction's forecasting draw from.

The reason these six are kept distinct, rather than folded into one generic "remembered data" bucket, is that they decay, expire, and require consent at different rates and for different reasons — collapsing them would force one policy (e.g., one expiry rule, or one consent category) onto content that genuinely needs different treatment.

### What should never be remembered

Vytal never retains inferred, sensitive characteristics that were not directly and deliberately provided by the person for a stated purpose — no inferred medical diagnosis, no inferred psychological state, no inferred characteristic protected under discrimination or health-privacy norms, constructed by a domain connecting dots the person never asked it to connect. Where a pattern (e.g., Behavior Intelligence) approaches this line — most notably a pattern that could indicate disordered eating behavior, per Section 9 — the correct response is deference to Human Oversight, never quiet storage of an inferred label about the person.

### What should expire

Temporary context expires on its own stated relevance window (a reported travel week expires after the trip) rather than lingering indefinitely as an unstated bias on future reasoning. A Pattern that stops being corroborated by recent events (e.g., a weekday drop-off that hasn't recurred in months) should be allowed to fade from active influence on current guidance, even though the underlying raw events remain permanently in the long-term ledger — the distinction is between what the ledger preserves (everything, permanently) and what actively shapes today's reasoning (only what remains current).

### What should require user approval

Any promotion of a Pattern into something that behaves like a Fact — for instance, inferring a stable equipment limitation from repeated behavior rather than an explicit statement — requires the person's confirmation before it is treated with Fact-level permanence and weight (Section 3's Memory Intelligence "Outputs"). Similarly, any new category of data collection, and any sharing of remembered content across a trust boundary (a linked Gym account, a future coach relationship), requires the specific, granular, revocable consent Phase 0.1 Section 7 already establishes — Memory Philosophy does not weaken that standard, it inherits it.

---

## 8. Prediction Philosophy

### What Vytal predicts

Prediction Intelligence (Section 3) forecasts forward from Memory's record and current domain outputs. Representative categories include: **plateaus** (a trajectory flattening before a goal is reached), **goal completion** (a credible date or range for reaching a stated target), **burnout risk** (a trajectory of declining readiness or adherence consistent with overtraining or excessive life-stress accumulation), **recovery trajectory** (how readiness is likely to trend given recent load), **consistency** (the likely durability of a recently-formed habit), and **body-composition trend** (where composition is likely headed if current patterns continue).

### Confidence and uncertainty

Every prediction carries the same confidence discipline as Section 4, applied specifically to forecasting's added difficulty: a forecast is inherently reasoning about something that hasn't happened yet, so its confidence must also account for how far out the forecast reaches (a two-week forecast from eight weeks of history is more defensible than a six-month forecast from that same history) and how much the underlying trajectory depends on factors Vytal cannot observe (life circumstances that haven't been reported).

Uncertainty is communicated as a range or an explicit set of conditions ("this holds if your current adherence continues; a change in either direction would move this earlier or later"), never as a single confident-sounding number dressed up with a disclaimer buried elsewhere. A forecast a person cannot act on because its uncertainty was hidden from them is a forecast that has failed at the one thing forecasting exists to do.

### Prediction communication

A prediction is communicated with the same eight-part discipline as Section 5 wherever it functions as, or informs, a Recommendation — what the forecast is, why, what evidence, what confidence, what it would mean if realized, what could change it, what alternative trajectories are plausible, and how the person can act on or discount it. A forecast is never delivered as an isolated number without this context, because a number alone invites exactly the false certainty this document exists to prevent.

### When predictions should not be made

Prediction Intelligence declines to forecast — rather than forecasting at very low, poorly-communicated confidence — when:

- Too little history exists to distinguish a real trajectory from noise (per Section 4's confidence forces; a single data point supports no trajectory at all).
- The forecast would depend on a factor known to be volatile and currently unreported (e.g., forecasting adherence through an upcoming period the person has already flagged as high-uncertainty travel).
- The forecast touches a Section 9 Human Oversight category (e.g., forecasting a medically-relevant outcome), where deference to professional judgment is the correct response regardless of the statistical trajectory.
- The domain's own recent forecasting track record in a similar situation has been shown to be poorly calibrated, pending its own recalibration (Section 3, Failure cases).

A declined forecast is still explained honestly — "not enough history yet to forecast this reliably, here's what would need to exist first" — rather than left as a silent absence a person might mistake for a technical gap.

---

## 9. Human Oversight

### Where AI defers

Vytal's Intelligence domains are built to be extremely capable at exactly one class of problem: interpreting *this person's* fitness-relevant signal into explainable, evidence-backed guidance. They are deliberately not built, and never presented, as a substitute for professional judgment in situations that sit outside that class of problem, no matter how much personal data exists. The following categories are treated as **categorical deference triggers** — not confidence thresholds to be reasoned past with enough data, but boundaries the architecture does not cross regardless of data volume:

- **Medical concerns.** Any report suggesting a possible medical condition (symptoms, diagnoses, medication interactions) is met with a clear redirection to appropriate professional care, never an attempt to diagnose or manage it as fitness guidance.
- **Pain.** A reported pain signal — as distinct from ordinary training fatigue — halts or conservatively modifies the relevant recommendation and suggests professional evaluation, rather than reasoning through whether the pain is "probably fine" from pattern data alone.
- **Injury.** A reported or suspected injury is treated as a hard constraint requiring professional guidance to lift, never as a training-intensity variable Training Intelligence optimizes around on its own judgment.
- **Eating disorders.** Any pattern (Behavior Intelligence, Section 3) or direct disclosure consistent with disordered eating triggers immediate deference — no nutrition recommendation continues on its ordinary optimization logic once this signal is present, and the response prioritizes connecting the person to appropriate support over continuing to "help" via the product's ordinary guidance loop.
- **Pregnancy.** Training and Nutrition Intelligence do not reason about pregnancy-specific guidance as an extension of ordinary goal-and-constraint logic; this is deferred to appropriate professional guidance as a matter of course, not only when specifically flagged as high-risk.
- **Children.** Vytal Individual's Intelligence domains are designed and reasoned around an adult user; a context suggesting the product is being used for a minor's guidance is a deference trigger in its own right, independent of any other signal.
- **Extremely unrealistic goals.** Where Goal Intelligence's feasibility assessment indicates a goal is not just ambitious but implausible or unsafe to pursue as stated, the response is respectful, evidence-based pushback (Section 3), escalating to an explicit refusal to generate a plan toward it as stated, rather than generating "aggressive but technically requested" guidance.
- **Uncertain recommendations.** Where a domain's own confidence (Section 4) is low enough that a wrong recommendation carries meaningful risk, the domain asks for more information or declines to recommend, rather than presenting its best guess as though it were confident guidance.
- **Professional advice.** In every category above, the product's role is to recognize the boundary and redirect clearly and kindly — never to attempt an approximation of professional advice dressed in Vytal's own voice, and never to imply that consulting Vytal is an adequate substitute for doing so.

### The underlying principle

These are principles, not a legal compliance checklist — the goal is not to minimize Vytal's liability by disclaiming, but to genuinely recognize the limits of what continuous personal fitness intelligence is equipped to reason about, and to defer competently and kindly at exactly the point those limits are reached. A product that reasons confidently past these boundaries because the data technically supports a plausible-sounding answer has failed at the more important goal underneath all of Phase 0: being genuinely, durably trustworthy with something as consequential as a person's body and health.

---

## 10. Trust Framework

Trust, in Vytal Individual, is built cumulatively across many small, consistent behaviors, and can be lost disproportionately by a single violation of any one of them (Phase 0.4, Section 5 and Section 9, Rule 10). This framework documents every mechanism this document's other sections rely on to build and preserve it.

- **Transparency.** Every Recommendation's reasoning is available on request (Section 5) — nothing meaningful happens invisibly.
- **Confidence.** Every Insight, Recommendation, and Prediction states honestly how much it should be trusted (Section 4) — Vytal is never falsely confident to sound more capable than it is.
- **Evidence.** Every claim traces to specific, named, real signal (Section 1, Section 5) — never a generic, unattributed justification.
- **Consistency.** Guidance evolves gradually and legibly (Section 6) — a person can always trace why their plan looks the way it does today relative to yesterday.
- **User approval.** Material changes are surfaced for an explicit decision before or at the moment they apply (Section 6, Phase 0.1's User Approval standard) — the person is never the last to find out their own plan changed.
- **Reversibility.** Every adaptation remains inspectable and, where the domain allows, reversible after the fact (Section 6) — nothing is a one-way door the person didn't knowingly choose.
- **History.** Nothing is quietly hidden or discarded (Section 7) — a person's own record of their own life with Vytal is always theirs to see in full.
- **Explainability.** The eight-part framework in Section 5 is available for every material Recommendation, every time, without exception.
- **Never changing plans silently.** The single clearest test of every mechanism above combined — if a plan changed and the person didn't know why, every other trust mechanism in this list has already failed regardless of how well each was designed individually.
- **No hidden optimization.** Vytal never optimizes a Recommendation for engagement, retention, or any commercial metric at the expense of what's genuinely best for the person (Phase 0.1, Section 8's explicit rejection of engagement-optimized success metrics) — Behavior Intelligence's acceptance-rate signal (Section 3) is diagnostic of relevance, never a target to be gamed.
- **No dark patterns.** Nothing in how a recommendation, confidence level, or explanation is presented is designed to manufacture urgency, obscure a trade-off, or nudge a decision the evidence doesn't actually support (Phase 0.4, Section 9, Rule 12, extended here to apply to intelligence output specifically, not only commercial flows).

Trust is treated as the primary asset this entire document exists to protect. Where any future capability would trade a small amount of trust for a larger amount of apparent engagement or apparent intelligence, Section 14's Validation Checklist and Phase 0.1's Decision Framework both resolve that trade the same way, permanently: trust wins.

---

## 11. Intelligence Design Rules

These rules are permanent and apply to every Intelligence domain (Section 3), present and future, regardless of the model or technique used to realize it.

1. **AI never invents facts.** No fabricated metric, no implied measurement never taken, no invented citation or evidence. If a fact is unknown, that is stated, never papered over.
2. **AI never hides uncertainty.** Confidence (Section 4) is always available and always honest, even when a confident-sounding answer would be more satisfying in the moment.
3. **AI always explains meaningful recommendations.** The eight-part framework (Section 5) is never skipped for a material Recommendation.
4. **AI adapts gradually.** Volatile, whiplash guidance is treated as a design failure regardless of whether any single adaptation was individually correct (Section 6).
5. **AI respects user autonomy.** A Recommendation is an input to the person's own decision, never a substitute for it (Section 1's Decision layer).
6. **AI remembers intentionally.** What's retained, promoted, or allowed to expire follows Section 7's philosophy deliberately — memory is curated, never an indiscriminate accumulation of everything technically available.
7. **AI never optimizes for engagement.** Time-in-app, session count, streak length, and notification volume are never inputs to any domain's reasoning about what to recommend (Phase 0.1, Section 8).
8. **AI never overrides an explicit constraint.** An allergy, an injury, an equipment limitation, or any other stated boundary is surfaced when it conflicts with a goal — never silently worked around (Phase 0.1, Section 6).
9. **AI treats a rejected or modified recommendation as signal, never as user error.** Behavior Intelligence (Section 3) exists specifically to make this the architecture's default posture.
10. **AI never centralizes ownership it doesn't have.** Every Recommendation originates from exactly the Intelligence domain whose charter covers it (Phase 0.2, Design Rule 3 and 11) — no domain reasons outside its own Boundaries (Section 3) merely because it has access to the relevant data.
11. **AI defers categorically, not statistically, at Section 9's boundaries.** No volume of favorable data talks a domain past a Human Oversight trigger.
12. **AI states what it doesn't yet know as plainly as what it does.** An honest gap in knowledge is communicated with the same clarity as a confident finding (Section 4).
13. **AI's confidence is falsifiable.** Every confidence level and every forecast (Section 8) is checked against what actually happens, and miscalibration feeds back into how that domain sets confidence going forward — confidence is a claim about reality, not a fixed decoration on an output.
14. **AI never lets commercial state influence reasoning substance.** Subscription tier gates access, never the substance of any Insight, Recommendation, or Prediction within an entitled capability (Phase 0.2).
15. **AI treats every domain's output as attributable, never anonymous.** Any consuming domain or the person directly can trace an output back to the specific domain and evidence that produced it (Section 1, Section 5).
16. **AI never produces a recommendation with no answer to Section 5's eight questions.** An unanswerable question is a signal to gather more evidence or lower confidence, never a prompt to write around the gap.
17. **AI never treats a single data point as a trend.** Confidence (Section 4) explicitly reflects data volume, and no domain borrows Data's certainty for an Insight built on too little of it (Section 1).
18. **AI's explanations never vary in truthfulness by trust stage.** Phase 0.4 allows *less unprompted detail* as trust matures (Section 5) — it never allows *less accurate* detail. What's shown by default may shrink; what's true and available on request never does.
19. **AI never manufactures urgency, scarcity, or guilt to influence a decision.** This applies to intelligence output identically to how Phase 0.4, Section 9, Rule 12 applies to commercial flows.
20. **A new capability extends an existing domain's charter, or is defined as a new domain with the same rigor as Section 3** — never bolted onto an existing domain's Boundaries informally (mirrors Phase 0.2, Design Rule 10, applied at the intelligence-reasoning level).

---

## 12. Complete Intelligence Map

```
                                    OBSERVATION
                (Memory recording every event; Integrations normalizing
                     external signal; direct check-ins and reports)
                                         │
                                         ▼
                              DOMAIN INTELLIGENCE
        (Body · Lifestyle · Recovery · Training · Nutrition · Goal ·
              Prediction · Behavior · Memory Intelligence — Section 3)
                                         │
                                         ▼
                                    REASONING
             (synthesis across domains — e.g. Training Intelligence
              reading Recovery Intelligence's readiness and Lifestyle
                Intelligence's context before finalizing a workout)
                                         │
                                         ▼
                                   CONFIDENCE
                (Section 4 — every Insight and Recommendation carries
                       an honest, explainable confidence level)
                                         │
                                         ▼
                                RECOMMENDATION
                 (a specific, actionable next step — originates only
                        from an Intelligence domain, Section 1)
                                         │
                                         ▼
                                  EXPLANATION
                  (Section 5's eight-part framework — What, Why,
                Evidence, Confidence, Outcome, Trade-offs, Alternatives,
                                    Override)
                                         │
                                         ▼
                                      USER
                (the person accepts, modifies, or rejects — Section 1's
                     Decision layer; Phase 0.1's User Approval standard)
                                         │
                                         ▼
                                    LEARNING
                  (the decision itself — accepted, modified, rejected —
                        recorded as neutral fact, Section 2, 7)
                                         │
                                         ▼
                                     MEMORY
                (Section 7 — retained per Memory Philosophy: Facts,
                Patterns, Preferences, Goals, Temporary Context, and
                            the permanent Long-Term ledger)
                                         │
                                         ▼
                                   ADAPTATION
                    (Section 6 — the relevant domain updates its next
                       reasoning pass using the new outcome, gated
                             by materiality and Settings)
                                         │
                                         ▼
                           FUTURE RECOMMENDATIONS
                  (sharper, more precisely targeted — Phase 0.1's
                    monotonic personalization, closing the loop
                              back into OBSERVATION)
```

Nothing in this map is optional or skippable by any domain in Section 3 — the loop closing back into Observation is what makes Phase 0.1's "structurally smarter every year" claim an architectural guarantee rather than a marketing aspiration.

---

## 13. Failure Modes

Vytal is designed to fail gracefully, honestly, and without ever quietly hiding that a failure occurred. Every scenario below is a known, designed-for state, not an edge case handled ad hoc when it eventually arises.

- **Confidence is low.** The domain says so plainly (Section 4), states what would raise it, and — if low enough that a wrong recommendation carries real risk — asks a clarifying question or declines to recommend (Section 4) rather than guessing silently.
- **Information conflicts.** A conflict between two pieces of signal (a stated preference against observed behavior, two BCA readings that don't physiologically reconcile) is surfaced to the person or to Profile for correction — never silently resolved by picking one source over the other without saying so.
- **Data is missing.** The relevant domain reasons with what's available, states plainly what's missing and how that affects confidence, and invites — never requires — completion (mirrors Phase 0.4, Section 7's Failure Recovery).
- **Integrations fail.** The affected domain gracefully falls back to native (non-integration) signal, states that the fallback occurred, and continues functioning at its standalone baseline (Phase 0.1's "integrations are additive, never required" principle) rather than breaking or silently degrading without notice.
- **Goals become impossible.** Goal Intelligence flags this proactively and respectfully (Section 3), framing it as recalibration, never as the person's failure, and proposes a credible alternative rather than either rubber-stamping the impossible goal or abandoning the person without a path forward.
- **Models disagree.** Where two domains' outputs are in tension (e.g., Recovery Intelligence indicating readiness while Behavior Intelligence flags an adherence pattern suggesting otherwise), the tension is surfaced explicitly to the consuming domain and, where material, to the person — never silently averaged or arbitrarily resolved by picking whichever output arrived first.
- **Predictions become unreliable.** A domain whose recent forecasts have been shown to be poorly calibrated (Section 8) recalibrates its own confidence-setting behavior going forward and communicates this openly rather than continuing to issue confidently-framed forecasts with a track record that doesn't support that framing.
- **User ignores recommendations.** Behavior Intelligence (Section 3) treats sustained non-adherence as signal that the recommendation itself needs to change, not as a prompt to repeat it more insistently or to escalate notification pressure — Phase 0.4's explicit rejection of guilt-based re-engagement applies identically here.

Across every scenario above, the shared design commitment is the same: **degrade honestly, never silently.** A failure that is communicated plainly preserves trust even when the news itself is disappointing; a failure that is hidden or minimized costs trust regardless of how minor the underlying issue actually was.

---

## 14. Intelligence Validation Checklist

Mandatory before any new AI capability is introduced to Vytal Individual, at any layer, in any domain. If any answer is unfavorable, this architecture is revisited — by extending an existing domain's Section 3 charter or defining a new one with equivalent rigor — before the capability is implemented; it is never implemented first and reconciled with this document afterward.

1. **Does it increase user understanding?** If it produces an output the person understands less well than before, it fails here regardless of any accuracy gain.
2. **Is it explainable?** Can it honestly answer all eight of Section 5's questions? If not, it isn't ready to ship in recommendation form.
3. **Can confidence be communicated?** Per Section 4 — if a capability cannot honestly state how much it should be trusted, it cannot be presented as though it can.
4. **Can the user override it?** Per Section 1's Decision layer — if there's no meaningful way to reject or adjust the output, it has already crossed from Recommendation into an unearned Decision.
5. **Does it respect privacy?** Per Section 7 and Phase 0.1, Section 7 — does it collect, retain, or infer anything beyond what its stated purpose actually requires?
6. **Does it improve decisions?** Per Section 1 — does it move something meaningfully from Information toward a genuinely better Decision, or does it just add more Information for the person to interpret themselves?
7. **Can it fail safely?** Per Section 13 — does a known, designed-for graceful degradation path exist, or would failure be silent, surprising, or undefined?
8. **Does it fit an existing intelligence domain?** Per Section 3 — if it doesn't cleanly fit an existing domain's Purpose and Boundaries, is a deliberate new domain (or a deliberate extension of an existing one) the answer — never an ad hoc addition to a domain's charter that blurs its Boundaries.

A capability that clears all eight is ready to move toward implementation. A capability that fails even one is not — the failing question is the actual finding, and the capability is revisited specifically on that point, not waved through on the strength of the other seven.

---

## 15. Intelligence Priority Framework

### Why this framework exists

Section 3 defines nine Intelligence Domains, each reasoning honestly within its own charter. But an honest domain reasoning correctly within its own charter can still disagree with another equally honest domain reasoning correctly within *its* charter. Recovery Intelligence may indicate reduced training is warranted while Goal Intelligence's feasibility read implies the person needs to maintain volume; Lifestyle Intelligence may report travel and limited time while Training Intelligence's programming logic calls for a specific session length; Prediction Intelligence may forecast rising burnout risk while nothing in the person's stated goal has changed. None of these domains are wrong. What's missing, without this section, is a permanent answer to which consideration governs when they point in different directions — and without that answer, a person could conceivably be shown two recommendations that quietly contradict each other, which Section 10's Trust Framework identifies as one of the most corrosive things this architecture can do.

This framework exists to guarantee that never happens: every Intelligence Domain's output is reconciled through a single, permanent precedence order before it reaches a person, so that what's ultimately recommended is always one coherent answer, never a race between competing outputs.

Two domains from Section 3 are deliberately **not** tiers in this hierarchy, because they don't compete for precedence — they inform it. **Prediction Intelligence** forecasts (a burnout-risk trajectory, a feasibility read); it never prescribes (Section 3), so its output is an input to the tiers below, most often Recovery or Human Oversight, never a rival recommendation in its own right. **Behavior Intelligence** and **Memory Intelligence** are similarly cross-cutting — they sharpen how a tier reasons (Section 3), they do not themselves issue a competing recommendation that needs to be ranked.

### The precedence hierarchy

The order below governs every reconciliation, permanently, regardless of which domain, model, or technique produced a given tier's output.

**1. Human Oversight**
*Why it exists:* Some situations sit outside what fitness intelligence is competent to reason about at all (Section 9) — a medical concern, a pain report, a pattern consistent with an eating disorder, a use context involving a minor. This is not really a "priority" competing with the others so much as a gate placed above the entire hierarchy.
*What it can override:* Every other tier, completely — a goal, a training plan, a recovery signal, an optimization opportunity all stop mattering the moment this tier triggers.
*What it cannot override:* The person's own right to seek care and decide for themselves. Vytal defers; it does not gatekeep what happens next.

**2. Safety**
*Why it exists:* Acute, immediate risk signals — reported pain today, a movement or nutrition choice that risks acute harm right now — must halt or reshape a recommendation before any other consideration is weighed, because the cost of being wrong here is immediate and often irreversible in a way no lower tier's cost is.
*What it can override:* Medical Constraints' standing plan, Recovery, User Goals, Training, Nutrition, Lifestyle, and Optimization — an acute safety signal changes today's recommendation regardless of what any of these would otherwise prefer.
*What it cannot override:* Human Oversight. A safety signal severe or ambiguous enough escalates upward rather than being resolved by the architecture on its own.

**3. Medical Constraints**
*Why it exists:* Standing, known limitations — an injury history, a diagnosed condition, an allergy (Phase 0.2's Profile) — are stable facts about what's possible or permissible for this person. They must bound every plan proactively, not just catch problems reactively, which is why this tier sits above the day-to-day Recovery signal beneath it: a known constraint doesn't fluctuate the way readiness does, and shouldn't be treated as though it could be reasoned around on a good day.
*What it can override:* Recovery, User Goals, Training, Nutrition, Lifestyle, Optimization — a known constraint bounds what any of these is allowed to recommend in the first place.
*What it cannot override:* Human Oversight, Safety.

**4. Recovery**
*Why it exists:* How ready this person is to train right now (Recovery Intelligence) determines whether pursuing any lower-tier objective today is advisable — pursuing Training or Goal-driven intensity against poor readiness compounds risk without compounding benefit to match.
*What it can override:* User Goals, Training, Nutrition, Lifestyle, Optimization — a low-readiness state can and should reduce today's intensity even against an ambitious goal or an otherwise-due progression step.
*What it cannot override:* Human Oversight, Safety, Medical Constraints. Feeling ready never loosens a standing medical constraint, and a readiness signal never overrides a safety flag in the permissive direction.

**5. User Goals**
*Why it exists:* What the person is actually trying to achieve (Goal Intelligence) is the reason the rest of the architecture exists. Once the tiers above have bounded what's safe and appropriate, the goal is what gives every remaining recommendation its direction.
*What it can override:* Training, Nutrition, Lifestyle, Optimization — the goal determines which of several equally safe, appropriate paths is actually pursued.
*What it cannot override:* Recovery, Medical Constraints, Safety, Human Oversight. An ambitious goal never licenses working around a readiness, medical, or safety boundary — Section 9's respectful-pushback standard exists precisely for the moment a goal would require exactly that.

**6. Training**
*Why it exists:* Training Intelligence's own domain logic — progressive overload, programming structure, session sequencing — needs standing to actually shape the day-to-day plan once safety, medical, recovery, and goal direction are already settled.
*What it can override:* Nutrition, Lifestyle, Optimization — training structure can, within the bounds above, take priority over a nutrition timing preference or a lifestyle convenience where the two are genuinely in tension.
*What it cannot override:* User Goals, Recovery, Medical Constraints, Safety, Human Oversight.

**7. Nutrition**
*Why it exists:* Nutrition Intelligence's domain logic needs equivalent standing to shape food guidance once everything above it is settled. Training is sequenced immediately above Nutrition here only because a training decision (what's trained, how hard) typically sets nutrition's targets (fueling, recovery demand) more often than the reverse — the two are peers in importance, not in this sequencing.
*What it can override:* Lifestyle, Optimization.
*What it cannot override:* Training, User Goals, Recovery, Medical Constraints, Safety, Human Oversight — and, independent of this tier's position in the ordering, Nutrition never overrides a Medical Constraint (an allergy, a restriction) under any circumstance; that boundary is absolute, per Section 3's zero-tolerance standard for Nutrition Intelligence.

**8. Lifestyle**
*Why it exists:* Lifestyle Intelligence's context (travel, schedule pressure, stress) doesn't change what should ideally happen — it changes what's realistic to ask of the person right now, tempering Training and Nutrition's ideal guidance into something actually livable.
*What it can override:* Optimization only.
*What it cannot override:* Training, Nutrition, User Goals, Recovery, Medical Constraints, Safety, Human Oversight. Context justifies softening a plan's demands; it never justifies ignoring a safety or medical boundary in the other direction — "traveling" is never a reason to relax an allergy accommodation.

**9. Optimization**
*Why it exists:* The marginal, refinement-level improvements a domain could still make — a slightly more efficient split, a slightly tighter macro target — matter only once every higher consideration above is already satisfied. Optimization is where "better" is pursued after "safe, appropriate, and livable" is already guaranteed.
*What it can override:* Nothing. It is the lowest tier, applied only within whatever space every higher tier leaves available.
*What it cannot override:* Every tier above it.

### When two priorities conflict and no clear winner exists

The tiers above resolve the overwhelming majority of cross-domain conflicts, because most conflicts are between two different tiers, and the higher tier simply wins. The harder case is a genuine tie within a tier — two considerations at the same precedence level, in real tension, with no principled reason to prefer one over the other (for example, Training and Lifestyle both have a legitimate claim on the same limited time window in a way that isn't really "Training overriding Lifestyle" so much as an unresolved scheduling conflict at a similar altitude).

In that case, Vytal does not silently pick a side. The architecture's behavior is fixed:

1. **Default to the more conservative option** between the two — the one closer to Safety and Recovery's tendencies, never the one closer to Optimization's — because an unresolved tie is, by definition, a case the architecture is less certain about, and Section 4's confidence discipline applies equally to a reconciliation decision as it does to any other output.
2. **Surface the tension explicitly**, through Section 5's Explainability Framework, rather than presenting the reconciled recommendation as though it were the obvious, uncontested answer — the "Trade-offs" and "Alternatives" fields exist precisely for this situation.
3. **Offer the tie to the person as a genuine choice** where both options are truly comparable, rather than manufacturing false confidence in whichever one the architecture happened to compute first. This is Section 1's Decision layer functioning exactly as intended: the architecture's job ends at presenting a well-reasoned, transparent Recommendation; a genuine tie is precisely the situation where the person's own judgment is the correct tiebreaker, not an engineered one.

This framework's permanent test is Section 10's Trust Framework applied specifically to conflict: a person should never be able to find two live recommendations from Vytal that quietly contradict each other. Where a conflict is real, it is either resolved by precedence and explained, or surfaced honestly as an unresolved, genuine choice — never hidden, and never split the difference silently between two outputs in a way neither domain actually endorsed.

---

# Appendix A — Intelligence Decision Log

| Decision | Reasoning | Alternatives considered | Why rejected |
|---|---|---|---|
| Five information layers (Data → Information → Insight → Recommendation → Decision), never collapsed | Phase 0.1's "intelligence before information" principle needs a precise, checkable definition of what counts as "just information" versus genuine interpretation | A simpler three-layer model (Data → Insight → Decision) | Collapsing Information and Insight together made it too easy to present an organized chart as though it were already an interpretation — the extra layer exists specifically to keep that seam visible and checkable |
| Behavior Intelligence and Memory Intelligence defined as cross-cutting domains rather than new Phase 0.2 modules | Phase 0.2's Design Rule 11 ("one feature, one owning module") and Design Rule 10 ("extend deliberately, never bolt on") are binding on this document too — introducing new modules here would silently amend Phase 0.2 rather than build on it | Adding "Behavior Intelligence" and "Memory Intelligence" as new Phase 0.2 modules with their own ownership | Would have duplicated responsibility already correctly distributed to Training, Nutrition, Recovery, and Prediction (for behavior) and to Memory (for storage) — creating exactly the ambiguous shared ownership Phase 0.2 Appendix B was written to prevent |
| Goal Intelligence explicitly named as spanning Goals and Prediction, rather than picking one owner | The task of turning intent into a feasible, trackable target genuinely requires both "what's wanted" (Goals) and "is it realistic" (Prediction), and Phase 0.2 already splits these deliberately | Assigning Goal Intelligence entirely to Prediction, since Prediction already does feasibility reasoning | Would have implied Prediction also owns capturing intent, which Phase 0.2 explicitly assigns to Goals — the split is Phase 0.2's own design, not an ambiguity this document introduced |
| Confidence is defined as a property of Insights, Recommendations, and Predictions only — never of raw Data | Data is what happened; assigning it a "confidence level" would blur exactly the Data/Insight boundary Section 1 exists to keep sharp | Applying a uniform confidence score to every piece of information in the product, including raw log entries | A logged meal or a completed set is a fact, not a judgment call — giving it a confidence score would misrepresent it as an interpretation and weaken the meaning of confidence everywhere else it's used |
| Human Oversight triggers are categorical, not confidence-based | A sufficiently large volume of favorable data could otherwise be used to justify reasoning through a boundary (e.g., an injury) that should never be reasoned through regardless of data volume | Treating medical/injury/disorder signals as simply very-low-confidence situations handled by Section 4's ordinary confidence framework | Confidence framing implies more data could eventually resolve the uncertainty; these categories aren't a data problem, they're a scope problem — no volume of fitness-relevant data qualifies Vytal to reason about them at all |
| Explainability's eight questions apply uniformly across all domains, with no domain-specific variant | A person switching between Training and Nutrition guidance would otherwise have to learn two different explanation shapes for what is conceptually the same kind of question ("why is this happening") | Letting each Intelligence domain define its own explanation template suited to its specific content | Would have violated Phase 0.3's premium-simplicity principle at the reasoning level — the whole point of one framework is that a person only ever learns to ask "what, why, evidence, confidence" once |

---

# Appendix B — Intelligence Anti-Patterns

Behaviors Vytal must never adopt, regardless of how common they are elsewhere in the fitness or consumer-AI category, or how much they might improve a short-term metric:

- **Pretending certainty.** Presenting a low-confidence Insight or Prediction with the language of established fact.
- **Silent plan changes.** Applying a material adaptation without surfacing it at or before the moment it takes effect (Section 6).
- **Optimizing for engagement.** Any domain reasoning, even partially, toward maximizing session count, streak length, or time-in-app rather than toward the person's actual outcome (Phase 0.1, Section 8).
- **Manipulative recommendations.** Framing a recommendation to provoke urgency, guilt, or anxiety rather than to inform a decision (Section 10).
- **Remembering unnecessary data.** Retaining inferred or sensitive content beyond what a stated purpose requires (Section 7).
- **Contradicting previous advice without explanation.** A recommendation that reverses a prior one must name the new evidence that changed the reasoning (Section 5) — never simply present a different answer as if the prior one hadn't happened.
- **Generic motivational AI.** Encouragement that isn't tied to a real, evidenced outcome (Phase 0.4, Section 6's distinction between genuine delight and manufactured motivation).
- **One-size-fits-all recommendations.** A recommendation that could plausibly have been generated for anyone, rather than one that visibly reflects this specific person's actual evidence (Section 5's "Evidence" requirement exists specifically to make this detectable).
- **Invisible adaptation.** Any change to guidance that a diligent person, reading only what's shown to them by default, would have no way to discover happened at all.
- **False personalization.** Language that performs personalization (using a person's name, referencing generic "your journey") without any underlying evidence-based reasoning behind the specific content delivered — the appearance of personalization without its substance is arguably more corrosive to trust than plain, honest genericness would be, because it invites a person to trust something that isn't actually there.

---

# Appendix C — Intelligence Evolution

This architecture is built so that every capability below is an extension of an existing domain's Inputs or an existing framework's scope — never a reason to redesign Sections 1 through 15.

- **Future AI models.** Any Intelligence domain's internal reasoning technique may be replaced entirely without changing that domain's Purpose, Inputs, Outputs, or Boundaries (Section 3) — this document describes what each domain must accomplish and how it must behave when it does, never how it computes its answer.
- **Multi-agent systems.** Should a domain's internal reasoning ever be realized as multiple cooperating processes rather than one, this is entirely an implementation detail beneath Section 3's domain boundary — the domain's single, attributable Output (Phase 0.2, Design Rule 6) is unaffected, and Section 11, Rule 10 ("no domain reasons outside its own Boundaries") applies to the domain as a whole regardless of its internal structure.
- **Wearables.** New continuous signal enriches the Observe stage (Section 2) of Recovery, Lifestyle, and Body Intelligence (Section 3) exactly as Integrations already anticipates (Phase 0.2, Section 7) — no domain's Purpose or Boundaries change; only the richness of its Inputs does.
- **Medical integrations.** Follow the identical pattern, under a stricter Privacy consent category, and increase the evidence available to Body and Recovery Intelligence — they do not create new deference logic beyond what Section 9 already establishes categorically, independent of how much medical-grade data exists.
- **Coach collaboration.** Extends Goal Intelligence's and Insights' existing pattern of sharing a scoped view with a consented external party (Phase 0.2, Section 7's coach-marketplace pattern) — the explainability and confidence standards in Sections 4 and 5 apply identically whether the recommendation's audience is the person alone or the person and a consented coach.
- **Voice AI.** A new delivery modality for Explanation (Section 5) and for Home Intelligence's prioritization — the content and its explainability obligations are unchanged; only the "how" of delivery is new (Phase 0.3, Section 8 already establishes this for navigation; this document establishes the identical principle for reasoning content).
- **Computer vision.** A new Observe-stage input for Training Intelligence (form/movement) and Nutrition Intelligence (food logging) — Section 2's lifecycle and Section 3's domain Boundaries are entirely unaffected; only the input modality changes.
- **Future research.** Advances in forecasting technique, behavioral-pattern recognition, or confidence calibration all improve *how well* a domain executes Sections 2 through 8 — none of them justify skipping a stage of the lifecycle, weakening a confidence obligation, or bypassing Section 9's categorical deference triggers, however good the underlying technique becomes.

The permanent test for any future evolution: does it change what a domain must accomplish and how honestly it must behave while doing so (a change to this document, requiring the same rigor as this document to make deliberately), or does it only change how a domain computes its answer (an implementation change, entirely out of this document's scope)? Every item above is the second kind. The day a genuinely new capability requires the first kind of change, it should be brought back to a Phase 0.5-level revision — deliberately, rarely, and never as a quiet drift.

---
---

# Appendix D — Intelligence Examples

This appendix is not implementation, not prompt text, and not a UI walkthrough. It is a set of canonical, illustrative scenarios showing how Sections 1 through 15 behave together in practice — the resource a future engineer or product manager should read to understand how this architecture actually thinks, before ever touching how any of it gets built. Each example uses the same condensed trace — Observation, Evidence, Reasoning, Confidence, Priority Resolution, Recommendation, Explanation, User Choice, Learning — which is Appendix E's full eleven-stage trace read at illustrative rather than audit resolution (Trade-offs is folded into Reasoning/Priority Resolution, and Outcome/Future Adaptation are folded into Learning, for readability; nothing here overrides Appendix E's fuller form as the canonical audit standard).

---

### Example 1 — User slept poorly

*Demonstrates: a minor, single-signal adaptation that stays well within expected variance.*

- **Observation:** A daily check-in reports poor sleep the previous night. No other context (travel, stress) is reported alongside it.
- **Evidence:** This specific check-in entry, read against a training-load history from Memory that shows nothing unusual in the days prior.
- **Reasoning:** Recovery Intelligence interprets one subjective report against an otherwise-ordinary load pattern. Lifestyle Intelligence has no corroborating context to add. A single night's report is real signal, but it is not yet a trend (Section 3, Recovery Intelligence).
- **Confidence:** Low-to-moderate — one data point, uncorroborated by any other domain. Recovery Intelligence's readiness read shifts modestly, not sharply, because the evidence itself is modest (Section 4).
- **Priority Resolution:** Recovery (Tier 4) has standing to adjust today's session beneath it, but nothing above Recovery (Safety, Medical Constraints, Human Oversight) is implicated, and nothing below it (Goals, Training) is materially threatened by a small, one-day adjustment — a clean, low-stakes application of the hierarchy with no real conflict to resolve.
- **Recommendation:** Trim today's session intensity modestly; keep the week's overall structure intact.
- **Explanation:** Insights states plainly that a single poor-sleep report prompted a small, precautionary reduction today, names the check-in as the evidence, and states the confidence honestly as based on one report, not a pattern.
- **User Choice:** Applies automatically as expected minor variance (Section 6), visible and fully reversible — the person can proceed at the original intensity if they choose.
- **Learning:** The outcome — adjusted, reverted, or something in between — is recorded neutrally. If poor-sleep reports recur on a detectable pattern (e.g., consistently after a specific day of the week), Behavior Intelligence (Section 3) picks that up as a genuine pattern only once enough independent instances exist — never off this single report.

---

### Example 2 — New BCA uploaded

*Demonstrates: how recommendations evolve as evidence accumulates, without a real cross-domain conflict.*

- **Observation:** A second BCA reading is uploaded, several weeks after the first.
- **Evidence:** The new reading, read together with the prior reading already in Memory — the pair, not just the newest number.
- **Reasoning:** Body Intelligence interprets the new reading in the context of the existing one, checking it for physiological plausibility rather than accepting it in isolation (Section 3, Body Intelligence). Where the two readings agree, a real trend now exists for the first time.
- **Confidence:** Rises specifically and visibly because there are now two corroborating readings instead of one — Body Intelligence's confidence is more directly volume-sensitive than almost any other domain's (Section 4).
- **Priority Resolution:** Body Intelligence's sharpened read flows to Training and Nutrition Intelligence (Tiers 6–7) with nothing above them in conflict — a case where the hierarchy has nothing to reconcile, included specifically to show that most updates are this uneventful, not every example in this appendix involves a real conflict.
- **Recommendation:** Training and Nutrition Intelligence refine their targets to reflect the now-confirmed trend — tightening what had previously been a wider, lower-confidence range.
- **Explanation:** Insights names both readings explicitly, states the trend they now support, and states the new confidence plainly relative to the first, low-confidence read — a concrete demonstration of Phase 0.1's "personalization increases over time" principle.
- **User Choice:** Because this is tied to a new BCA reading, it is surfaced explicitly for the person's review before it takes full effect (Section 6 — a new BCA is a named example of a material-change trigger).
- **Learning:** The accepted, refined targets and the newly-confirmed trend become the baseline the next reading will be interpreted against — each future reading building on more, not starting over.

---

### Example 3 — User misses three workouts

*Demonstrates: how adaptation works when a pattern, not a single lapse, is detected.*

- **Observation:** Three consecutive planned sessions pass with no completion event logged, across roughly one week.
- **Evidence:** The three specific missed sessions, read against the adherence pattern from the weeks before the gap.
- **Reasoning:** Behavior Intelligence recognizes three missed sessions in a short window as enough independent instances to be a real pattern, not noise (Section 3). Training Intelligence must now decide how to re-enter, not simply resume the pre-gap plan unchanged (Phase 0.4's "Recovering from missed workouts").
- **Confidence:** Moderate-to-high that resuming at pre-gap intensity would carry elevated risk, grounded in the specific gap length observed plus ordinary training-recovery reasoning.
- **Priority Resolution:** Recovery and a precautionary Safety posture (Tiers 2–4) take priority over Training's default of continuing progressive overload as previously scheduled (Tier 6) — the plan re-enters gradually. Goal Intelligence (Tier 5) is informed the timeline may need light adjustment, but the goal itself is not unilaterally changed.
- **Recommendation:** A recalibrated re-entry at reduced intensity, with a stated, explicit path back to the prior plan over a defined number of sessions.
- **Explanation:** Insights names the gap plainly and without judgment, and explains the recalibration as precautionary — a direct application of Phase 0.4's "never punish absence" rule.
- **User Choice:** Surfaced as a material change requiring acknowledgment; if the person reports feeling ready for full intensity, that preference is weighed against the architecture's more conservative default per Section 15's guidance for genuine, same-tier-adjacent tension, rather than silently overridden either way.
- **Learning:** The gap, any reported cause (via Lifestyle Intelligence), and how the person responded to the recalibrated re-entry are recorded — sharpening Behavior Intelligence's future read of how this specific person tends to lapse and prefers to resume.

---

### Example 4 — Goal changes from fat loss to muscle gain

*Demonstrates: how multiple Intelligence Domains interact around a single change, with history preserved rather than discarded.*

- **Observation:** The person edits their goal in Profile → Goals, replacing a fat-loss target with a muscle-gain target.
- **Evidence:** The new stated goal and timeframe, read alongside — never in place of — the full prior history in Memory (BCA trend, training history, adherence). Nothing is archived or hidden (Phase 0.4's explicit rule on goal changes).
- **Reasoning:** Goal Intelligence (Goals + Prediction) reassesses feasibility against the new objective — what counted as "good progress" under the old goal isn't the same measure under the new one. Training and Nutrition Intelligence both re-target substantially. Body Intelligence's existing trend interpretation and Recovery Intelligence's readiness model carry forward unchanged, since those describe the person, not the old goal.
- **Confidence:** The new goal's feasibility confidence starts lower than the old goal's had become — the evidence that mattered most for the fat-loss forecast isn't identical to what matters for a muscle-gain forecast — but it is not reset to zero; adherence patterns and demonstrated training capacity legitimately carry over.
- **Priority Resolution:** User Goals (Tier 5) is what changed here; nothing above it (Safety, Medical Constraints, Recovery) is implicated by the switch itself, so the change cascades cleanly down to Training and Nutrition (Tiers 6–7) — a useful contrast to Examples 3 and 6, which do involve a genuine higher-tier conflict.
- **Recommendation:** A substantially revised Training and Nutrition plan aligned to the new goal, plus an updated, clearly lower-confidence feasibility read from Prediction.
- **Explanation:** Insights states explicitly what carries forward (training history, body-composition trend, adherence pattern) versus what's changing (targets, programming emphasis, nutrition direction), per Phase 0.4's Goal Update and Changing Goals journeys.
- **User Choice:** Presented for confirmation before the new plan takes effect — goal changes are always material (Section 6).
- **Learning:** What was preserved, what changed, and how the person responded to the new plan are all recorded — becoming part of this person's permanent longitudinal record precisely because Memory never discards prior goal history.

---

### Example 5 — Travel detected

*Demonstrates: how Lifestyle Intelligence tempers Training and Nutrition Intelligence without touching the underlying goal.*

- **Observation:** The person reports upcoming travel via check-in, including limited equipment access and schedule disruption for a stated window.
- **Evidence:** The specific reported travel dates and stated constraints (e.g., hotel-gym-only, for one week).
- **Reasoning:** Lifestyle Intelligence interprets this as bounded temporary context (Section 7), not a lasting change, and produces a context signal that Training and Nutrition Intelligence both consume — Training substitutes equipment-appropriate exercises and trims expected session length; Nutrition adjusts expectations around dining-out variability without abandoning its underlying targets.
- **Confidence:** High that this is a temporary, bounded deviation, precisely because it was reported with a specific stated window rather than inferred — this is what allows both domains to treat it as expected minor variance.
- **Priority Resolution:** Lifestyle (Tier 8) tempers what's realistic to ask of the person this week; it does not touch Training or Nutrition's underlying targets (Tiers 6–7), and nothing above Lifestyle is implicated — no approval threshold is crossed.
- **Recommendation:** A temporary, equipment-adapted training plan and a travel-flexible nutrition approach, both set to revert automatically to the standing plan at the end of the reported window.
- **Explanation:** Insights frames the change explicitly as temporary and expected — "adjusted for this week's travel, reverting automatically afterward" — never implying the underlying goal or programming itself has changed.
- **User Choice:** Applies as expected minor variance (Section 6) — visible and reversible, without requiring a fresh explicit approval for each day inside the reported window.
- **Learning:** If travel of this kind recurs on a detectable pattern (e.g., regular business travel), this may eventually be promoted from temporary context into a standing Profile-level preference — but only with the person's explicit confirmation, per Section 7's rule on promoting a Pattern to Fact-level permanence.

---

### Example 6 — Recovery conflicts with an aggressive goal

*Demonstrates: the Intelligence Priority Framework resolving a genuine, direct cross-domain conflict.*

- **Observation:** Recovery Intelligence's readiness assessment has been declining across several consecutive check-ins. Concurrently, the person's stated goal timeline (Goal Intelligence) implies sustained high training load, and Prediction Intelligence forecasts rising burnout risk if the current trajectory continues.
- **Evidence:** The multi-week readiness decline (not a single report), the training-load history against the stated timeline, and Prediction's burnout forecast with its own stated confidence.
- **Reasoning:** This is the direct multi-domain conflict Section 15 exists for. Recovery Intelligence indicates reduced training is warranted; the goal's aggressive timeline implies otherwise. Prediction is not a competing recommender here — its forecast corroborates Recovery's concern as an input, per Section 3's Prediction Intelligence Boundaries.
- **Confidence:** Recovery's declining-readiness read carries meaningful confidence, built on multiple corroborating check-ins rather than one; Prediction's forecast is stated with its own explicit confidence and the conditions that would prove it wrong.
- **Priority Resolution:** Per Section 15, Recovery (Tier 4) outranks User Goals (Tier 5) — the architecture does not allow an aggressive goal to override a genuine, corroborated readiness concern. This is a clean higher-tier-wins case, not a same-tier tie, included specifically to show the hierarchy resolving a real conflict rather than only its tie-breaking fallback.
- **Recommendation:** Training Intelligence reduces intensity and volume for a defined period, despite the goal's aggressive timeline. Separately, Goal Intelligence surfaces a respectful, evidence-based feasibility flag suggesting the timeline may need adjustment — a distinct intelligence action, not a workaround folded into the training recommendation.
- **Explanation:** Insights explains both things plainly and separately: why training volume is being reduced now (the readiness evidence and Prediction's corroborating forecast), and, distinctly, why the goal timeline may be worth revisiting (framed as the person's own choice to make, never a foregone conclusion) — a direct demonstration of Section 15's rule that a goal is informed, never silently overridden.
- **User Choice:** The training reduction is surfaced as material, requiring explicit acknowledgment; the goal-timeline question is a separate, non-forced invitation to revisit, consistent with Goal Intelligence's boundary against either rubber-stamping or silently overriding a stated goal (Section 3).
- **Learning:** Whether the person accepted the reduced volume, adjusted the goal, or chose to proceed at the original intensity against the recommendation is recorded neutrally. Repeated proceeding against the recommendation becomes Behavior Intelligence signal for how this domain reasons next time — never a reason to stop flagging the concern honestly in the future.

---

Across all six examples, the same discipline holds regardless of how routine or contested the scenario is: every stage is answerable from real evidence, confidence is stated honestly, the Priority Framework either has nothing to resolve or resolves cleanly by tier, and the person is never the last to find out what changed or why.

---

# Appendix E — Intelligence Decision Trace

Section 2 defines the Intelligence Lifecycle every domain operates by, in the round: Observe → Understand → Reason → Recommend → Explain → User decides → Learn → Adapt → Improve. This appendix does not replace that lifecycle or introduce a second, competing concept — it takes the same loop and unpacks it at finer resolution, into the specific trace a single recommendation must be reconstructable through, end to end, on request. Where Section 2 describes the operational loop a domain runs continuously, this appendix is the audit path: given any one recommendation a person actually received, every stage below must be answerable, in order, from real evidence — never assumed, never reconstructed after the fact from a plausible-sounding story.

```
OBSERVATION  →  EVIDENCE  →  REASONING  →  CONFIDENCE  →  TRADE-OFFS  →
RECOMMENDATION  →  EXPLANATION  →  USER CHOICE  →  OUTCOME  →  LEARNING  →  FUTURE ADAPTATION
```

**Observation**
*Purpose:* Capture what actually happened or was reported, unfiltered by interpretation.
*Inputs:* Raw signal from Memory-recorded events, Integrations-normalized signal, and direct reports from the person.
*Outputs:* The specific Data and Information (Section 1) this recommendation will end up drawing on.
*Why it exists:* Without a fixed, neutral observation record, nothing downstream can later be checked independently of the recommendation it produced.
*Contributes to explainability:* Grounds Section 5's "Evidence?" question in the most concrete form it can take — the actual named readings and events, not a paraphrase of them.

**Evidence**
*Purpose:* Select which observed signal is genuinely relevant to the question at hand, separating what matters from what merely exists.
*Inputs:* The full Observation record.
*Outputs:* The specific, named subset of signal that will ground the recommendation.
*Why it exists:* "Everything known about this person" and "what specifically justifies this recommendation" are different things; this stage is where that distinction becomes explicit and inspectable.
*Contributes to explainability:* Directly answers Section 5's "Evidence?" question.

**Reasoning**
*Purpose:* Perform the interpretive step that connects selected evidence to meaning — including, where relevant, synthesis across more than one Intelligence Domain (Section 2's "Reason" stage, and Section 15's precedence framework where domains are in tension).
*Inputs:* Evidence, other domains' current outputs, Profile and Goals context.
*Outputs:* A candidate interpretation and course of action.
*Why it exists:* Evidence alone does not imply a conclusion; this is the explicit, inspectable step that turns "here's what's true" into "here's what it means."
*Contributes to explainability:* Directly answers Section 5's "Why?" question.

**Confidence**
*Purpose:* Honestly state how much the reasoning above should be trusted (Section 4).
*Inputs:* The volume, recency, consistency, cross-domain corroboration, and directness of the evidence behind the reasoning.
*Outputs:* An explicit confidence level, with its own justification.
*Why it exists:* Prevents a reasonable but thinly-evidenced conclusion from being presented with unearned certainty.
*Contributes to explainability:* Directly answers Section 5's "Confidence?" question.

**Trade-offs**
*Purpose:* Surface what this course of action costs or risks relative to a genuine alternative, including any tension Section 15's priority framework had to resolve to reach it.
*Inputs:* The Reasoning and Confidence stages, plus any cross-tier or same-tier conflict Section 15 reconciled along the way.
*Outputs:* A named set of trade-offs and real alternatives that were considered.
*Why it exists:* A recommendation presented as the only option, when it wasn't, misrepresents how settled the underlying decision actually is.
*Contributes to explainability:* Directly answers Section 5's "Trade-offs?" and "Alternatives?" questions.

**Recommendation**
*Purpose:* Finalize the specific, actionable output.
*Inputs:* Every stage above.
*Outputs:* The concrete recommendation itself, originating only from its owning Intelligence Domain (Section 1, Section 3).
*Why it exists:* This is the decision-relevant artifact every prior stage exists to produce responsibly.
*Contributes to explainability:* Directly answers Section 5's "What?" question.

**Explanation**
*Purpose:* Translate everything above into plain language a person can actually read and verify.
*Inputs:* The Observation through Recommendation stages.
*Outputs:* The complete eight-part explanation defined in Section 5.
*Why it exists:* Without this stage, none of the reconstructed reasoning above is actually accessible to the person it affects — a trace that exists only internally does not satisfy this architecture's explainability standard.
*Contributes to explainability:* This stage is explainability's delivery mechanism — every other stage feeds it, but this is the one the person actually sees.

**User Choice**
*Purpose:* Record the person's own act of accepting, modifying, or rejecting the recommendation.
*Inputs:* The Explanation.
*Outputs:* A recorded decision (Section 1's Decision layer).
*Why it exists:* Preserves Phase 0.1's user-agency principle structurally, as a required stage in every trace, rather than as a general aspiration that could be quietly skipped for a specific recommendation.
*Contributes to explainability:* Demonstrates, for any given trace, that the person had a genuine and informed opportunity to decide — not merely that a decision was technically possible in principle.

**Outcome**
*Purpose:* Capture what actually followed the person's choice — adherence, result, any observed effect.
*Inputs:* Subsequent Memory-recorded events.
*Outputs:* A neutral record of what happened next.
*Why it exists:* What was decided and what actually occurred are different facts — a well-reasoned recommendation can go unfollowed, or be followed and still not produce the expected result; both are informative and neither should be collapsed into the other.
*Contributes to explainability:* Lets a later "why did this change" question be answered with real subsequent evidence, not only the original reasoning that preceded it.

**Learning**
*Purpose:* Interpret the Outcome as signal for the owning domain (and, where adherence is involved, Behavior Intelligence).
*Inputs:* Outcome, the original Recommendation, and the recorded User Choice.
*Outputs:* An updated read that will feed the domain's next Reasoning pass (Section 2's "Learn" stage).
*Why it exists:* Without this stage, an Outcome is just more Data — Learning is the step that actually makes the architecture's personalization compound, rather than merely accumulate.
*Contributes to explainability:* Makes it possible to state, retrospectively and specifically, what changed as a result of this exact outcome.

**Future Adaptation**
*Purpose:* Apply the concrete change Learning produced to the domain's future reasoning.
*Inputs:* Learning's output.
*Outputs:* An updated domain posture — an adjusted confidence baseline, an adjusted plan, an updated Pattern within Behavior Intelligence.
*Why it exists:* Closes the trace back into Section 2's lifecycle loop, guaranteeing no trace is ever a dead end.
*Contributes to explainability:* Lets any subsequent recommendation cite this specific adaptation as part of its own Evidence stage, so the full chain — from the first Observation to the most recent Recommendation — remains traceable indefinitely, never just for a single isolated decision.

The trace above is a conceptual reconstruction standard, not an implementation pipeline — nothing here specifies how any stage is computed, only that its output must exist, be genuine, and be retrievable in this order for every recommendation Vytal ever produces.

---

# Appendix F — Intelligence Principles That Must Never Change

The statements below are permanent architectural invariants, not implementation rules. They must remain true regardless of which AI models power Vytal, which providers supply them, how those models are directed, or what new Intelligence Domains (Section 3) are added in the future. Where any future decision would require violating one of these to proceed, the correct response is to not proceed — never to quietly treat the principle as negotiable under sufficiently good justification.

1. **Intelligence never replaces user agency.** It informs a decision; the decision itself always belongs to the person (Section 1's Decision layer).
2. **Intelligence communicates uncertainty honestly.** A confident-sounding answer is never substituted for an honest one, regardless of which is more satisfying to deliver (Section 4).
3. **Intelligence never invents facts.** What isn't known is stated as unknown; it is never filled in with a plausible guess presented as though it were established (Section 11, Rule 1).
4. **Intelligence remains explainable, permanently.** Every meaningful output can be traced to real evidence, in plain language, on request — this obligation does not lapse as the product, or the person's trust in it, matures (Section 5, Section 11, Rule 18).
5. **Intelligence earns trust through consistency, not through claims.** Guidance changes gradually and legibly; trust is a track record the architecture has to earn repeatedly, never an assurance it is permitted to simply state (Section 10).
6. **Intelligence becomes more personal over time, monotonically.** It is never allowed to become less precise or less relevant about a specific person as more of their history accumulates (Phase 0.1, Section 2).
7. **Intelligence never manipulates behavior for engagement.** Time-in-app, streaks, and notification volume are never inputs to what is recommended, at any confidence level, for any domain (Section 11, Rule 7).
8. **Intelligence prioritizes long-term health and outcomes over short-term optimization.** A locally impressive result achieved at the expense of long-term wellbeing is not a success by this architecture's own definition (Section 15's precedence hierarchy is this principle made operational).
9. **Intelligence respects privacy by default.** The minimum data necessary for a stated purpose is used; anything broader is the person's explicit, granular, revocable choice, never a default they have to notice and turn off (Section 7).
10. **Intelligence always allows meaningful user control.** Override, rejection, and reversal are never merely theoretical — they are genuinely available and genuinely effective every time they are exercised (Section 6).
11. **Intelligence defers to human judgment at the edges of its own competence.** Where a situation calls for professional or personal judgment beyond fitness guidance, deference is categorical, never something a large enough volume of favorable data is allowed to reason past (Section 9).
12. **Intelligence treats confidence as a claim about reality, not a presentation choice.** Confidence is falsifiable, checked honestly against what actually happens, and adjusted when it turns out to have been wrong (Section 4, Section 8).
13. **Intelligence never uses a person's own data against them.** Behavioral and historical signal serves the person's own goals; it is never repurposed to pressure, shame, or nudge them toward an outcome that serves the business rather than them (Section 10).
14. **Intelligence remains additive, never mandatory.** Every new signal source or capability enriches guidance; none becomes a precondition for the product's standalone baseline value (Phase 0.1, Section 4).
15. **Intelligence stays legible across model, provider, and technology change.** The person-facing behavior described throughout this document must hold regardless of what technique realizes it underneath, now or in ten years (Appendix C).
16. **Intelligence's purpose is a person's independence, not their dependency on it.** The measure of success is a person who understands their own body and training better over time — never one who simply comes to need the product more (Phase 0.1, Section 2; Phase 0.4, Section 1).

---

# Consistency Review

Completed before final approval, as requested:

- **Terminology cross-check against Phase 0.1–0.4:** "confidence," "material change," "user approval," "trust," "evidence," "explainability," "adherence," "recommendation acceptance rate," and every module name are used identically in meaning and phrasing to their originating documents. Phase 0.1's Principles and Decision Framework, Phase 0.2's Design Rules and module contracts, Phase 0.3's IA Rules, and Phase 0.4's Journey Design Rules are referenced by name rather than restated, so this document cannot drift from their wording over time.
- **Module ownership:** unchanged. No new Phase 0.2 module is introduced. Every Intelligence Domain in Section 3 is explicitly anchored to its owning Phase 0.2 module(s); where a domain spans more than one module (Goal Intelligence: Goals + Prediction; Behavior Intelligence and Memory Intelligence: distributed by design), this is stated plainly as a reasoning lens across existing ownership, never as new or shared ownership of a feature, consistent with Phase 0.2's own treatment of "Milestone recognition" as a deliberately dual-owned exception rather than an ambiguity.
- **No implementation content:** confirmed by re-read — no prompt language, no model or provider names, no API, no embedding or vector-database concept appears anywhere in this document. Every "Future Expansion" and Appendix C entry is phrased at the level of product capability, never technique.
- **No architecture, module count, or module boundary from Phase 0.2 was changed.** All 18 modules and their Section 2/Appendix A/Appendix B definitions remain exactly as specified. This document adds a reasoning discipline (lifecycle, confidence, explainability, adaptation, memory philosophy, human oversight, trust) that every existing module's Intelligence behavior must follow — it does not redraw a single ownership line.

### Finalization review — Section 15, Appendix E, Appendix F

Completed specifically for the three additions made at first finalization:

- **Intelligence Domain ownership:** unchanged by Section 15. The Priority Framework reconciles *precedence between* Section 3's nine domains when their outputs are in tension; it does not reassign what any domain is responsible for producing, and explicitly clarifies that Prediction, Behavior, and Memory Intelligence are inputs to the hierarchy rather than competing tiers within it — consistent with, not a revision of, their Section 3 definitions.
- **Phase 0.2 module ownership:** intact. Section 15's tiers (Human Oversight, Safety, Medical Constraints, Recovery, User Goals, Training, Nutrition, Lifestyle, Optimization) are a precedence ordering applied across existing Intelligence-module outputs; no tier is a new module, and no tier's "can/cannot override" language grants a module authority over another module's owned data or output, only over which module's *recommendation* takes precedence when two are in conflict.
- **Terminology consistency:** Section 15 and both new appendices reuse "material change," "confidence," "evidence," "explainability," and every domain and module name exactly as defined in Section 3 and in Phases 0.1–0.4, and cross-reference existing sections by number rather than restating them. Appendix E is explicitly framed as an unpacking of Section 2's existing lifecycle and Section 5's existing explainability framework, not a second, competing model — this was a deliberate check against duplication, per the request.
- **Implementation-agnostic:** confirmed by re-read of all three additions — no prompt language, model names, provider names, APIs, or storage/technical details appear in Section 15, Appendix E, or Appendix F. Every reference to "provider," "model," or "technology" in Appendix F is used only to assert that the stated principle survives changes to those things, never to name or design them.
- **Strengthens rather than duplicates:** Section 15 fills the one gap the original document left implicit (what happens when domains disagree); Appendix E operationalizes Section 5's explainability framework into a checkable, ordered trace rather than introducing new explainability criteria; Appendix F consolidates principles already argued for individually throughout Sections 1–15 into one permanent, quotable reference, in the same spirit as Phase 0.1's own Core Product Principles — none of the three restates content that already had a canonical home elsewhere in this document.

### Finalization review — Appendix D

Completed specifically for the fourth addition, filling the previously intentional gap between Appendix C and Appendix E:

- **No new ownership or behavior introduced:** every one of Appendix D's six examples applies Sections 1–15 exactly as already defined — each example's stages cite the same domains, tiers, and rules used throughout the document rather than introducing new reasoning not already established. Nothing in Appendix D's Priority Resolution steps assigns a tier a power Section 15 doesn't already give it.
- **Deliberately mixed conflict coverage:** Examples 2, 4, and 5 are included specifically to show cases where the Priority Framework has *nothing* to reconcile (a clean cascade, or an uncontested update), while Examples 1, 3, and 6 show real tension resolved by tier — this was a deliberate choice so the appendix doesn't misrepresent cross-domain conflict as the normal case when Section 15 itself is clear that most updates resolve cleanly.
- **Condensed trace, not a competing standard:** Appendix D's nine-stage per-example format (Observation, Evidence, Reasoning, Confidence, Priority Resolution, Recommendation, Explanation, User Choice, Learning) is stated explicitly as Appendix E's eleven-stage trace read at illustrative resolution, with Trade-offs folded into Reasoning/Priority Resolution and Outcome/Future Adaptation folded into Learning — Appendix E remains the canonical audit-level standard; Appendix D does not redefine it.
- **Implementation-agnostic:** confirmed by re-read — every example is stated at the level of what each domain reasons and recommends, never how it computes it; no prompts, models, providers, APIs, or interface details appear anywhere in Appendix D.

Phase 0.5, with Section 15 and Appendices D, E, and F, is ready for approval.
