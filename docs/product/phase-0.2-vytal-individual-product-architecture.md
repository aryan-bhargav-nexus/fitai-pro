# Vytal Individual — Product Architecture

**Phase 0.2 — Product Architecture Specification**
**Status:** Foundational. Builds on [Phase 0.1 — Product Vision & Principles](./phase-0.1-vytal-individual-vision-and-principles.md). Every module defined here is evaluated against that document's mission, principles, and Decision Framework. This document is implementation-agnostic by design: it defines *what owns what*, not how anything is built.

---

## How to read this document

This is the permanent shape of the product. Every feature that will ever exist in Vytal Individual belongs to exactly one module defined below. If a future feature doesn't fit cleanly into an existing module's responsibilities, that is a signal to deliberately extend or add a module — at this document's level, through the same rigor as the rest of Phase 0 — never to quietly stretch an existing module's boundary or leave the feature floating outside the architecture.

Two of Phase 0.1's principles matter most here and shape every module boundary in this document:

- **Intelligence before information** — the architecture separates modules that *hold facts* (Profile, Goals, Memory) from modules that *interpret* those facts (the Intelligence modules), from modules that *communicate* that interpretation (Insights, Home Intelligence, Notifications, Progress). No module is allowed to blur across that separation.
- **Explainability & user ownership** — because interpretation and evidence must always be traceable, this architecture requires that recommendations only ever originate from one class of module (Intelligence), that history is preserved as neutral fact (Memory), and that nothing downstream can silently override what Privacy and Settings say the user has authorized.

---

## 1. High-Level Architecture Diagram

The architecture has three working layers and four cross-cutting modules that govern every layer rather than sitting inside the pipeline.

```
                         ┌───────────────────────────────────────┐
                         │         CROSS-CUTTING MODULES          │
                         │  Privacy · Settings · Subscription ·   │
                         │            Integrations                │
                         │  (govern and gate every layer below)   │
                         └───────────────────────────────────────┘


LAYER 1 — FOUNDATION  (who this person is, and what they're trying to do)

   Identity  →  Profile  →  Goals


LAYER 2 — INTELLIGENCE  (interpretation of signal — the product's core act)

   Body Intelligence   Lifestyle Intelligence   Recovery Intelligence
            │                    │                       │
            └─────────────┬──────┴───────────┬───────────┘
                           ▼                  ▼
                  Training Intelligence   Nutrition Intelligence

   (these five modules read Layer 1's facts, read each other's outputs
    where relevant, and are the only modules permitted to generate a
    recommendation)


LAYER 3 — TEMPORAL LAYER  (what happened, and where it's heading)

   Memory  (records everything Layer 1 and Layer 2 produce, as neutral fact)
      │
      ▼
   Prediction  (forecasts trajectory and goal feasibility from Memory + Layer 2)


LAYER 4 — SYNTHESIS & DELIVERY  (turning intelligence into a daily experience)

   Insights  →  Home Intelligence  →  Notifications
      │
      ▼
   Progress  (the backward-looking view of everything Memory has recorded)
```

**Reading the diagram:** data and interpretation flow generally downward and forward (Layer 1 → 2 → 3 → 4), but Layer 2's five Intelligence modules are peers that read from each other laterally (e.g., Training Intelligence reads Recovery Intelligence's current readiness output before finalizing a workout). The four cross-cutting modules do not sit "before" or "after" anything — they apply to every layer simultaneously: nothing in Layers 1–4 executes outside what Privacy permits, what Settings configures, what Subscription entitles, or what Integrations has normalized into consumable signal.

---

## 2. Module Definitions

Each module below follows the same structure: Purpose, Responsibilities, Inputs, Outputs, Dependencies, Explicit Non-Responsibilities.

---

### Identity

**Purpose:** Establish and protect *who* this person is, as a single continuous individual, across time and across any linked relationships (such as a Vytal Gym account).

**Responsibilities:**
- Account existence, authentication, and session continuity.
- Recognizing one person as the same person across every module, permanently.
- Managing the *existence* of a link between this Vytal Individual account and a Vytal Gym account, if the person chooses to create one.
- Account recovery and account closure.

**Inputs:** Credentials and account-recovery actions from the person; a request to link or unlink a Gym account.

**Outputs:** A verified, stable person-identity that every other module can rely on; the current state of any Gym-account link (linked / not linked).

**Dependencies:** Privacy (governs what, if anything, flows across a Gym link once it exists — Identity only owns whether the link exists, never what data moves through it).

**Explicit Non-Responsibilities:** Identity does not decide what data is shared once a link exists (that is Privacy). It does not store physical, behavioral, or preference data about the person (that is Profile). It does not interpret anything.

---

### Profile

**Purpose:** Hold the structured, evolving set of facts that describe *this specific person* — the baseline every Intelligence module reasons over.

**Responsibilities:**
- Physical baseline attributes (as reported or measured).
- Stable preferences and constraints: equipment access, dietary restrictions and allergies, injury history, training experience, sport or activity context.
- Keeping these facts current as the person updates them.

**Inputs:** Direct input from the person; updates surfaced by Integrations (e.g., a connected device reporting a stable attribute); corrections prompted by Body Intelligence when observed data conflicts with a stated fact.

**Outputs:** The current, versioned "facts about this person" that every Intelligence module and Goals consumes.

**Dependencies:** Integrations (for externally-sourced facts); Privacy (governs who else, if anyone, may see this profile).

**Explicit Non-Responsibilities:** Profile does not interpret its own data (it does not decide what a person's body-fat trend means — that's Body Intelligence). It does not store goals (that's Goals) or history of change over time in detail (that's Memory — Profile holds only the current state).

---

### Goals

**Purpose:** Capture what this person is explicitly trying to achieve, and by when.

**Responsibilities:**
- Structured goal-setting: target outcome, target timeframe, priority among multiple goals if more than one is active.
- Recognizing when a stated goal has been reached, abandoned, or replaced.

**Inputs:** Direct goal input from the person; a feasibility assessment from Prediction that may prompt the person to revise a goal.

**Outputs:** The current active goal(s) and timeframe(s), consumed by every Intelligence module (to target guidance) and by Prediction (to forecast against).

**Dependencies:** Prediction (Goals does not itself judge whether a goal is realistic — it only captures intent).

**Explicit Non-Responsibilities:** Goals does not assess feasibility (Prediction). Goals does not generate a plan to reach the target (Training/Nutrition Intelligence). Goals does not track progress toward itself (Progress, informed by Memory).

---

### Body Intelligence

**Purpose:** Interpret this person's body composition data over time into a meaningful, evolving understanding of their physical state.

**Responsibilities:**
- Interpreting body composition readings (however sourced) into trend, not just point-in-time snapshots.
- Flagging meaningful changes (positive or concerning) in body composition trend.
- Producing the confidence-weighted "current physical state" understanding that Training and Nutrition Intelligence build guidance on top of.

**Inputs:** Body composition readings (from BCA processing or Integrations); Profile facts; Memory's historical record of prior readings.

**Outputs:** A current, evidence-backed interpretation of body composition status and trend, with an explicit confidence level.

**Dependencies:** Memory (for historical trend); Profile (for baseline context).

**Explicit Non-Responsibilities:** Body Intelligence does not process the raw scan itself (that is a data-capture concern outside product architecture, not a module here — see note below). It does not generate a workout or nutrition plan (Training/Nutrition Intelligence). It does not decide whether a goal is feasible (Prediction).

> **Note:** The mechanics of turning a photo or device reading into structured composition data is a data-capture and processing concern, not a product-architecture module — Body Intelligence is where that structured data becomes *understanding*, regardless of how it was captured.

---

### Lifestyle Intelligence

**Purpose:** Interpret the broader context of this person's daily life that isn't itself training, nutrition, body composition, or recovery data, but materially affects how all of those should be read.

**Responsibilities:**
- Interpreting reported or observed context: schedule pressure, travel, stress, major life events, changes in equipment or environment access.
- Producing a "life context" signal that other Intelligence modules use to adjust tone, timing, and expectations — not the substance of their domain.

**Inputs:** Direct check-ins or reports from the person; environmental signals from Integrations (e.g., a calendar or travel signal, if connected).

**Outputs:** A current life-context assessment (e.g., "elevated life stress this week," "travel with limited equipment expected") consumed by Training, Nutrition, and Recovery Intelligence.

**Dependencies:** Integrations (for externally-sourced context, where connected).

**Explicit Non-Responsibilities:** Lifestyle Intelligence does not assess physical readiness to train (Recovery Intelligence). It does not generate a plan itself — it only supplies context that other Intelligence modules weigh.

---

### Recovery Intelligence

**Purpose:** Interpret this person's recovery and readiness state specifically — the module that answers "how ready is this person to train right now."

**Responsibilities:**
- Interpreting subjective readiness check-ins, training load history, and (where available) recovery-relevant signal from Integrations.
- Producing a current readiness assessment and recovery guidance (train as planned, reduce intensity, prioritize rest).

**Inputs:** Subjective check-ins from the person; training load history from Memory; recovery-relevant signal from Integrations, where connected; Lifestyle Intelligence's context signal.

**Outputs:** A current readiness assessment and recovery recommendation, consumed by Training Intelligence before it finalizes a workout.

**Dependencies:** Memory (training load history); Lifestyle Intelligence (context); Integrations (optional enrichment).

**Explicit Non-Responsibilities:** Recovery Intelligence does not own the broader life-context interpretation (Lifestyle Intelligence). It does not modify the workout plan itself — it supplies the readiness input that Training Intelligence acts on.

---

### Training Intelligence

**Purpose:** Generate and continuously adapt this person's workout guidance.

**Responsibilities:**
- Generating a training plan aligned to Goals, Profile constraints (equipment, injury history, experience), and current Body Intelligence understanding.
- Adapting the plan as Recovery Intelligence's readiness signal, Lifestyle Intelligence's context, and Memory's record of adherence change over time.
- Explaining, in evidence-backed terms, why the plan looks the way it does today.

**Inputs:** Goals; Profile; Body Intelligence output; Recovery Intelligence output; Lifestyle Intelligence output; Memory (adherence and training history).

**Outputs:** Current training guidance and the evidence behind it, surfaced through Insights and Home Intelligence; every plan change is recorded to Memory.

**Dependencies:** Body Intelligence, Recovery Intelligence, Lifestyle Intelligence, Goals, Profile, Memory.

**Explicit Non-Responsibilities:** Training Intelligence does not assess whether the underlying goal is realistic (Prediction). It does not decide whether a change is "material" enough to require explicit user approval versus applying automatically — that threshold is a Phase 0.1 AI Principle enforced consistently across all Intelligence modules, not a Training-specific rule. It does not decide notification timing (Notifications).

---

### Nutrition Intelligence

**Purpose:** Generate and continuously adapt this person's nutrition guidance.

**Responsibilities:**
- Generating nutrition guidance aligned to Goals, Profile constraints (allergies, dietary preference), and current Body Intelligence understanding.
- Adapting guidance as Body Intelligence trend, Training Intelligence's current training load, and Lifestyle Intelligence's context change.
- Explaining, in evidence-backed terms, why guidance looks the way it does today.

**Inputs:** Goals; Profile; Body Intelligence output; Training Intelligence's current load; Lifestyle Intelligence output; Memory (adherence history).

**Outputs:** Current nutrition guidance and the evidence behind it, surfaced through Insights and Home Intelligence; every change is recorded to Memory.

**Dependencies:** Body Intelligence, Training Intelligence, Lifestyle Intelligence, Goals, Profile, Memory.

**Explicit Non-Responsibilities:** Nutrition Intelligence does not assess goal feasibility (Prediction). It does not own recovery interpretation (Recovery Intelligence), even though nutrition affects recovery.

---

### Memory

**Purpose:** Preserve a complete, neutral historical record of everything that has happened — the single source of truth for "what occurred," never "what it means."

**Responsibilities:**
- Recording every event across every module: readings, workouts, meals, check-ins, goal changes, recommendation changes, and whether a recommendation was accepted, modified, or rejected by the person.
- Preserving this record permanently (subject only to Privacy's deletion rules) and making it available to any module that needs history, not just the module that produced the event.

**Inputs:** Events from every other module.

**Outputs:** A queryable historical timeline, consumed by Body/Recovery/Training/Nutrition Intelligence (for trend), Prediction (for forecasting), and Progress (for backward-looking visualization).

**Dependencies:** None upstream — Memory is a sink for events from every module, and a source for any module that needs history.

**Explicit Non-Responsibilities:** Memory never interprets what it stores — it does not decide whether a trend is good or concerning (that judgment belongs to the Intelligence module that reads Memory's record). Memory never originates a recommendation.

---

### Prediction

**Purpose:** Forecast where this person's current trajectory leads, and assess whether their stated goals are realistic within their stated timeframe.

**Responsibilities:**
- Projecting forward from Memory's historical record and current Intelligence-module outputs.
- Assessing goal feasibility and proposing a realistic alternative when a stated goal and timeframe don't align.
- Surfacing forecasted outcomes with an explicit confidence level, tied to how much reliable history exists.

**Inputs:** Memory's historical record; current Body, Training, Nutrition, and Recovery Intelligence outputs; Goals.

**Outputs:** A trajectory forecast and a feasibility assessment, consumed by Goals (to prompt a revision conversation), Insights (to explain), and Home Intelligence (to prioritize if a course-correction is warranted).

**Dependencies:** Memory, Goals, and every Intelligence module whose current output it forecasts from.

**Explicit Non-Responsibilities:** Prediction forecasts; it does not prescribe. It never decides what training or nutrition change to make in response to a forecast — that decision belongs to Training/Nutrition Intelligence, informed by Prediction's output.

---

### Insights

**Purpose:** Turn what Intelligence and Prediction have produced into a plain-language, explainable narrative a person can actually read and trust.

**Responsibilities:**
- Synthesizing outputs from the Intelligence modules, Memory, and Prediction into digestible explanations — "why did my plan change," "what does this trend mean," "what should I take away this week."
- Ensuring every piece of narrative it produces is traceable to real evidence from the module that generated the underlying interpretation.

**Inputs:** Outputs from Body, Lifestyle, Recovery, Training, and Nutrition Intelligence; Memory; Prediction.

**Outputs:** Explainable narrative content, consumed by Home Intelligence (for prioritized surfacing) and Progress (for narrative alongside trend visualization).

**Dependencies:** Every Intelligence module, Memory, Prediction.

**Explicit Non-Responsibilities:** Insights never originates a recommendation — per Design Rule 3 (Section 6), recommendations come only from Intelligence modules. Insights explains and synthesizes; it does not decide what to do.

---

### Home Intelligence

**Purpose:** Decide, out of everything currently true and knowable about this person, what matters most to surface right now.

**Responsibilities:**
- Prioritizing across all current Insights content, Intelligence outputs, and Prediction forecasts to determine the single most important thing (or short ordered list) a person should see today.
- Arbitrating attention the way a trusted advisor would — not surfacing everything at once, and not surfacing nothing.

**Inputs:** Insights' narrative content; current outputs from every Intelligence module; Prediction's forecasts; Settings (automation and prioritization preferences).

**Outputs:** A prioritized, ranked surfacing decision — "what does this person see when they open the product today" — consumed as input by Notifications (for anything urgent enough to warrant proactive delivery) and by the daily experience itself.

**Dependencies:** Insights, every Intelligence module, Prediction, Settings.

**Explicit Non-Responsibilities:** Home Intelligence does not generate new narrative content (Insights) or new recommendations (Intelligence modules). It does not decide delivery channel or timing beyond flagging urgency (Notifications).

---

### Notifications

**Purpose:** Deliver what Home Intelligence has flagged as worth surfacing, through the right channel, at the right time, respecting the person's preferences and attention.

**Responsibilities:**
- Owning delivery cadence, channel selection, and timing logic.
- Respecting Settings' notification preferences absolutely — never overriding a person's configured boundaries for the sake of engagement.

**Inputs:** Urgency-flagged content from Home Intelligence; delivery preferences from Settings.

**Outputs:** A delivered notification (or a deliberate decision not to deliver one).

**Dependencies:** Home Intelligence, Settings.

**Explicit Non-Responsibilities:** Notifications never decides *what* is important (Home Intelligence) or generates content (Insights). It owns delivery mechanics only, never substance.

---

### Progress

**Purpose:** Give the person a clear, honest, backward-looking view of how far they've come.

**Responsibilities:**
- Visualizing trend over time across body composition, training consistency, nutrition adherence, and goal trajectory, drawing on Memory's historical record.
- Surfacing milestones reached, in partnership with Insights' narrative framing.

**Inputs:** Memory's historical record; Body Intelligence and other Intelligence modules' historical interpretations; Insights' narrative content.

**Outputs:** The longitudinal "how far have I come" experience.

**Dependencies:** Memory, Insights, Body/Training/Nutrition Intelligence (for historical interpretation, not live recommendations).

**Explicit Non-Responsibilities:** Progress does not forecast forward (Prediction). It does not decide what's most important *today* (Home Intelligence) — it is specifically the backward-looking counterpart to Home Intelligence's forward-facing, present-moment role.

---

### Subscription

**Purpose:** Own commercial entitlement — what tier this person is on, and what that unlocks.

**Responsibilities:**
- Tracking subscription tier and billing state.
- Defining, per tier, which module capabilities are entitled versus gated.

**Inputs:** Billing and payment events; tier definitions.

**Outputs:** An entitlement state, consumed by every module that has tier-gated capability.

**Dependencies:** None upstream; consumed by any module with tiered capability.

**Explicit Non-Responsibilities:** Subscription never influences the *substance* of any recommendation or interpretation — it only gates *access* to capability. It must never cause an Intelligence module to reason differently about a person's body or goals based on tier; it can only widen or narrow which capabilities are available.

---

### Settings

**Purpose:** Hold every piece of explicit, user-controlled configuration.

**Responsibilities:**
- Notification preferences, units, display preferences, and automation-level preferences (e.g., "auto-apply minor adaptive changes" versus "ask me every time," per Phase 0.1's User Approval principle).
- Being the single source of truth every other module reads before applying a configurable behavior.

**Inputs:** Direct configuration changes from the person.

**Outputs:** Current preference values, consumed by any module with configurable behavior (notably Notifications and every Intelligence module's approval threshold).

**Dependencies:** None upstream; consumed broadly.

**Explicit Non-Responsibilities:** Settings never enforces its own preferences — enforcement belongs to the consuming module (Design Rule 8, Section 6). Settings does not store consent or data-sharing permissions (Privacy) — those are a distinct, higher-stakes category of control.

---

### Privacy

**Purpose:** Own consent, data ownership, and data-sharing boundaries across the entire product — the enforcement layer for every principle in Phase 0.1, Section 7.

**Responsibilities:**
- Granular, revocable consent per data category (BCA data, integrations, Gym sharing, marketing).
- Data export and deletion requests, and verifying their completion.
- Governing exactly what, if anything, flows across an Identity-established Gym link or any Integrations connection.

**Inputs:** Consent decisions from the person; export/deletion requests.

**Outputs:** The current consent and sharing-permission state, which every module (especially Identity's Gym link and Integrations' connections) must check before any cross-boundary data flow occurs.

**Dependencies:** None upstream; every module with a cross-boundary data flow depends on Privacy.

**Explicit Non-Responsibilities:** Privacy does not decide what data is useful or how it should be interpreted — it decides only whether a flow is permitted. It is not a data store itself (data lives in the modules that own it); it is the permission layer that gates access to that data.

---

### Integrations

**Purpose:** Connect external systems and signal sources to Vytal Individual, translating them into a form the rest of the architecture can consume — without ever interpreting them itself.

**Responsibilities:**
- Establishing and maintaining connections to external sources (wearables, third-party apps, and in the future, medical systems, computer vision, voice interfaces).
- Normalizing external signal into the same shape native signal takes, then routing it to the correct receiving module (Profile, Body Intelligence, Lifestyle Intelligence, Recovery Intelligence, as appropriate).

**Inputs:** External system connections and their raw signal.

**Outputs:** Normalized signal, routed to the appropriate receiving module; connection state (connected/disconnected/scope).

**Dependencies:** Privacy (every connection and its scope is consent-gated).

**Explicit Non-Responsibilities:** Integrations never interprets the signal it normalizes (Design Rule 12, Section 6) and never generates a recommendation. It is a translation and routing layer only.

---

## 3. Information Flow

Two representative flows illustrate how information moves through the architecture. Both are described purely as product logic.

### Flow A — First use (no history yet)

1. A person establishes their account. **Identity** confirms who they are.
2. They provide their baseline facts and constraints. **Profile** captures them.
3. They state what they're trying to achieve, and by when. **Goals** captures the target.
4. They provide their first body composition reading. **Body Intelligence** interprets it — with low confidence, since there is no trend yet, only a single point.
5. **Training Intelligence** and **Nutrition Intelligence** generate initial guidance from Profile, Goals, and Body Intelligence's first-read interpretation, at explicitly low confidence.
6. **Memory** records every one of these events as they happen.
7. **Prediction** offers an early, low-confidence feasibility read on the stated goal, noting that confidence will improve as history accumulates.
8. **Insights** explains, honestly, that this is a starting point — what's known, what isn't yet, and why guidance may shift meaningfully as more signal arrives.
9. **Home Intelligence** surfaces this explanation as the first thing the person sees, ahead of any specific workout or meal detail, because establishing trust in a low-confidence starting point matters more on day one than any single recommendation.

### Flow B — Ongoing adaptive use

1. A person completes a workout (or misses one), logs a meal, or completes a subjective readiness check-in. **Memory** records the event as it happens.
2. **Recovery Intelligence** reads recent training load from Memory and the person's check-in to update the current readiness assessment.
3. **Lifestyle Intelligence** factors in any reported context (a stressful week, travel).
4. **Training Intelligence** reads Recovery Intelligence's readiness output and Lifestyle Intelligence's context to adapt the next workout — a minor variance applies automatically per the person's Settings-configured automation preference; a material change is flagged for explicit approval per Phase 0.1's AI Principles.
5. **Nutrition Intelligence** similarly adapts, reading Training Intelligence's current load and Body Intelligence's latest trend.
6. Every adaptation, and whether the person approved, modified, or rejected it, is recorded back to **Memory**.
7. **Prediction** periodically re-forecasts trajectory and goal feasibility using the newly accumulated Memory record.
8. **Insights** synthesizes what changed and why into a plain-language explanation.
9. **Home Intelligence** decides whether today's most important surfaced item is this adaptation, a Prediction-driven course-correction prompt, or something else entirely — and **Notifications** decides, respecting **Settings**, whether and how to proactively deliver it rather than waiting for the person to open the product.
10. At any point, the person can open **Progress** to see the backward-looking trend that Memory's accumulated record now supports.

Across both flows: **Privacy** gates any point where data would cross into or out of a linked Gym account or a connected Integration, and **Subscription** gates which of these capabilities are active for this person's tier — neither ever changes the substance of what Intelligence concludes, only whether a given capability is switched on.

---

## 4. Ownership Matrix

Every feature belongs to exactly one module. Where a feature has an obvious "front end" and an obvious "underlying interpretation," the row names the specific responsibility, not the general feature area, so ownership stays singular.

| Feature | Owning Module |
|---|---|
| Account creation, login, session | Identity |
| Linking / unlinking a Vytal Gym account | Identity |
| Editing physical baseline, equipment, dietary restrictions, injury history | Profile |
| Setting a target goal and timeframe | Goals |
| Recognizing a goal as reached, abandoned, or replaced | Goals |
| Interpreting a new body composition reading into trend | Body Intelligence |
| Flagging a meaningful body composition change | Body Intelligence |
| Interpreting reported stress, travel, or schedule context | Lifestyle Intelligence |
| Assessing current recovery / training readiness | Recovery Intelligence |
| Generating and adapting the workout plan | Training Intelligence |
| Generating and adapting nutrition guidance | Nutrition Intelligence |
| Recording every event (readings, workouts, meals, check-ins, changes) | Memory |
| Historical trend query (raw record, not narrative) | Memory |
| Goal feasibility assessment | Prediction |
| Forward trajectory forecast | Prediction |
| Explaining why a recommendation changed | Insights |
| Weekly/periodic narrative summary | Insights |
| Deciding what matters most to surface today | Home Intelligence |
| Push/email/in-app notification delivery and timing | Notifications |
| Notification preference storage | Settings |
| Automation-level preference (auto-apply vs. ask every time) storage | Settings |
| Units, display, and general preference storage | Settings |
| Body composition / training / nutrition trend visualization | Progress |
| Milestone recognition (visual/narrative pairing) | Progress (visualization) + Insights (narrative) — *see note* |
| Subscription tier and billing state | Subscription |
| Feature entitlement gating by tier | Subscription |
| Consent management per data category | Privacy |
| Data export request | Privacy |
| Account/data deletion request | Privacy |
| Gym-sharing permission scope | Privacy |
| Wearable device connection | Integrations |
| Third-party app data import | Integrations |
| Future computer-vision input (e.g., photo-based logging) | Integrations (capture) → routed to Nutrition/Training Intelligence (interpretation) |
| Future voice interface | Integrations (capture) → routed to Home Intelligence/Notifications (delivery) |

*Note on "Milestone recognition":* this is the one row that names two modules deliberately, because it is genuinely two features fused in presentation, not one feature with two owners — Progress owns detecting and visualizing that a milestone was reached (a Memory-derived fact), while Insights owns narrating what it means. Where this distinction matters in practice, treat it as two separate backlog items, each singly owned, per Design Rule 11 in Section 6.

---

## 5. Module Boundaries (quick reference)

| Module | Owns | Never owns |
|---|---|---|
| Identity | Authentication, session, account linkage | Data-sharing permissions, preferences, interpretation |
| Profile | Current facts about the person | Interpretation of those facts, history of change |
| Goals | Stated target and timeframe | Feasibility judgment, plan to achieve it |
| Body Intelligence | Interpretation of body composition | Raw capture, plan generation, feasibility |
| Lifestyle Intelligence | Interpretation of daily-life context | Readiness assessment, plan generation |
| Recovery Intelligence | Readiness/recovery assessment | Broader life context, plan generation |
| Training Intelligence | Workout guidance and its adaptation | Nutrition guidance, feasibility judgment, delivery timing |
| Nutrition Intelligence | Nutrition guidance and its adaptation | Training guidance, recovery interpretation |
| Memory | Neutral historical record | Interpretation, opinion, recommendation |
| Prediction | Forecast and feasibility assessment | Prescription (what to actually do about it) |
| Insights | Explainable narrative synthesis | New recommendations |
| Home Intelligence | Prioritization of what surfaces today | Content generation, delivery mechanics |
| Notifications | Delivery channel, cadence, timing | What is important, content generation |
| Progress | Backward-looking trend visualization | Forward forecasting, present-moment prioritization |
| Subscription | Tier and entitlement gating | Substance of any recommendation |
| Settings | User-controlled configuration values | Enforcement of those values |
| Privacy | Consent, sharing permission, export/deletion | Data interpretation, data storage of substance |
| Integrations | External connection, signal normalization | Interpretation, recommendation |

---

## 6. Design Rules

These rules are permanent and apply to every module, present and future.

1. **Modules communicate only through defined outputs.** No module reads another module's internal state directly — only its published output.
2. **Intelligence consumes information; it does not generate raw user data.** Raw facts originate from Profile, Goals, Memory-recorded events, or Integrations — never invented by an Intelligence module.
3. **Recommendations always originate from Intelligence.** Insights, Home Intelligence, and Notifications may prioritize, explain, or deliver a recommendation — never invent one.
4. **Memory stores events, never opinions.** An interpretation belongs to the Intelligence module that produced it; Memory's record stays neutral, permanently.
5. **Prediction forecasts; it does not prescribe.** It tells the product where a trajectory leads — Training and Nutrition Intelligence decide what, if anything, to change in response.
6. **Every output must be attributable.** Any consuming module, or the user directly, must be able to trace an output back to the module and the specific evidence that produced it.
7. **No module bypasses Privacy.** Every cross-module or external data flow — including flows internal to Vytal, such as Gym sharing — is subject to Privacy's consent rules without exception.
8. **No module bypasses Settings.** Any behavior a user can configure must be read from Settings by the consuming module at the moment it acts, never hardcoded or duplicated locally.
9. **Modules depend on outputs, never on internals.** A module may consume another module's published output freely; it may never assume another module's specific internal logic or implementation. This is what allows any single module — including the specific AI approach an Intelligence module uses — to be upgraded or replaced without rearchitecting the product.
10. **New capability extends the architecture deliberately; it is never bolted on outside it.** If a proposed feature doesn't fit an existing module's responsibility, that is a signal to define a new module or deliberately extend an existing one's charter at this document's level — not to blur a boundary quietly.
11. **One feature, one owning module.** If a proposed feature seems to need two owners, split the feature into two, each singly owned — never share ownership of one feature across modules.
12. **Integrations translate; they do not interpret.** External signal is normalized into the same shape native signal takes, then routed to the correct receiving module — Integrations itself never produces an interpretation or a recommendation.

---

## 7. Scalability

This architecture is built so that the capabilities below are additive — new signal, new modules where genuinely new, or new configuration — never a restructuring of what already exists.

- **Wearables** slot entirely into **Integrations**, which normalizes their signal and routes it into Lifestyle Intelligence, Recovery Intelligence, or Body Intelligence as enriched input. None of those modules' responsibilities change — they simply gain a new input source.
- **Medical integrations** follow the same Integrations pattern, likely enriching Body Intelligence and Recovery Intelligence, under a stricter Privacy consent category rather than a new architectural concept.
- **A coach marketplace** is a new instance of the relationship pattern already established for Gym sharing: Identity owns whether the relationship exists, Privacy owns exactly what's shared (likely a scoped view of Insights or Progress), and no Intelligence module needs to change.
- **Gym integrations** are already first-class: the Identity-link-plus-Privacy-consent pattern is the general mechanism, not a special case.
- **Computer vision** (e.g., photo-based food logging, movement/form analysis) is a new Integrations input modality, normalized exactly like any other signal and routed to Nutrition or Training Intelligence — those modules gain a richer input, not a new responsibility.
- **Voice AI** is a new delivery and interaction modality for Notifications, Insights, and Home Intelligence, which already produce channel-agnostic content — voice is a new "how," not a change to "what" or "why."
- **Future AI models** upgrade the internals of any Intelligence module without changing that module's responsibility, inputs, or outputs — Design Rule 9 exists specifically to guarantee this.
- **Future subscription tiers** are new entitlement configurations inside Subscription, which already exists purely to gate capability access — no other module's logic changes because a new tier was introduced.

The test for any future capability is Design Rule 10: does it extend an existing module's stated responsibility, or does it require a new module defined with the same rigor as this document? Either answer keeps the architecture intact. The only failure mode this architecture is built to prevent is a feature landing *outside* both options.

---

## 8. Product Map

Every feature currently planned for Vytal Individual, organized by owning module. Nothing exists outside this map.

**Identity**
Account creation & authentication · Session management · Account recovery · Gym-account linking (existence of the link)

**Profile**
Physical baseline · Equipment access · Dietary restrictions & allergies · Injury history · Training experience · Sport/activity context

**Goals**
Target outcome & timeframe capture · Goal prioritization (multiple active goals) · Goal completion/abandonment recognition

**Body Intelligence**
Body composition trend interpretation · Meaningful-change flagging · Confidence-weighted physical-state understanding

**Lifestyle Intelligence**
Schedule/stress/travel context interpretation · Environment & equipment-availability change interpretation

**Recovery Intelligence**
Readiness/recovery assessment · Recovery guidance (train / reduce / rest)

**Training Intelligence**
Workout plan generation · Adaptive plan updates · Plan-change explanation evidence

**Nutrition Intelligence**
Nutrition plan generation · Adaptive nutrition updates · Plan-change explanation evidence

**Memory**
Full historical event ledger (readings, workouts, meals, check-ins, goal changes, recommendation outcomes)

**Prediction**
Trajectory forecasting · Goal feasibility assessment · Confidence-weighted forecasts

**Insights**
Recommendation-change explanation · Trend narrative · Periodic summary synthesis

**Home Intelligence**
Daily/session prioritization of what to surface · Attention arbitration across all Intelligence and Insights output

**Notifications**
Delivery channel selection · Delivery timing/cadence · Preference-respecting delivery decisions

**Progress**
Longitudinal trend visualization · Milestone detection & visualization

**Subscription**
Tier & billing state · Per-tier feature entitlement

**Settings**
Notification preferences · Units & display preferences · Automation-level preferences

**Privacy**
Granular consent management · Data export · Data/account deletion · Gym-sharing permission scope · Integration permission scope

**Integrations**
Wearable connections · Third-party app data import · (Future) medical integrations · (Future) computer-vision input · (Future) voice interface · (Future) coach-marketplace relationship mediation

---

This architecture is the permanent reference for Phase 0 and every phase that follows. A future phase may extend a module's responsibility or introduce a genuinely new module — through the same rigor demonstrated here — but should never introduce a feature that sits outside it.

---
---

# Appendix A — Module Contracts

Each of the 18 modules below follows the same fixed template: Mission, Responsibilities, Receives, Produces, Explicit Non-Responsibilities, Success Metric, Future Expansion. These contracts restate Section 2's definitions in a stricter, scope-guarding form — nothing here changes a module's responsibility, ownership, or dependency from Section 2; it makes those boundaries harder to accidentally violate.

"Receives" is written in product terms — which module supplies the information, not how it's transmitted. "Success Metric" is a product outcome, never an engineering metric (uptime, latency, and similar belong to a future implementation-level document, not here).

---

## Identity

**Mission:** Recognize this person as one continuous individual, across every session and every relationship they choose to establish.

**Responsibilities:** Account existence, authentication, session continuity; recognizing one person across every module, permanently; managing whether a link to a Vytal Gym account exists; account recovery and closure.

**Receives:** Identity is foundational and receives no ongoing product information from other modules — every other module depends on it, not the reverse. It receives direct requests from the person (credentials, link/unlink actions).

**Produces:** A verified, stable person-identity every other module relies on; the current state of any Gym-account link (linked / not linked).

**Explicit Non-Responsibilities:** Does not decide what data flows across a Gym link once it exists (Privacy). Does not store physical, behavioral, or preference facts (Profile). Does not interpret anything. Does not send notifications. Does not render UI. Does not make recommendations.

**Success Metric:** Every person is recognized as exactly one continuous individual, with zero incidents of lost history, mistaken identity, or failed account recovery.

**Future Expansion:** Additional authentication methods; additional linked-relationship types (e.g., a future coach-marketplace link) using the same link-plus-consent pattern already established for Gym linking; cross-device continuity.

---

## Profile

**Mission:** Hold the current, structured facts about this specific person that every Intelligence module reasons over.

**Responsibilities:** Physical baseline attributes; stable preferences and constraints (equipment access, dietary restrictions and allergies, injury history, training experience, sport/activity context); keeping these facts current.

**Receives:** Direct input from the person; externally-sourced facts routed through Integrations; correction prompts from Body Intelligence when observed data conflicts with a stated fact.

**Produces:** The current, versioned set of facts about the person, consumed by every Intelligence module and by Goals.

**Explicit Non-Responsibilities:** Does not interpret its own data (Body Intelligence). Does not store goals (Goals). Does not store detailed history of change over time (Memory — Profile holds only current state). Does not send notifications. Does not render UI. Does not make recommendations.

**Success Metric:** Intelligence modules rarely reason from a stale or incorrect fact — measured by how infrequently a person has to correct something already on file.

**Future Expansion:** Richer equipment modeling; expanded fields to support future medical integrations; voice-based profile updates.

---

## Goals

**Mission:** Capture what this person is explicitly trying to achieve, and by when.

**Responsibilities:** Structured goal-setting (target outcome, timeframe, priority among multiple active goals); recognizing when a goal is reached, abandoned, or replaced.

**Receives:** Direct goal input from the person; feasibility assessments from Prediction that may prompt a revision conversation.

**Produces:** The current active goal(s) and timeframe(s), consumed by every Intelligence module and by Prediction.

**Explicit Non-Responsibilities:** Does not assess feasibility (Prediction). Does not generate a plan to reach the target (Training/Nutrition Intelligence). Does not track progress toward itself (Progress, informed by Memory). Does not send notifications. Does not render UI.

**Success Metric:** Goals stay realistic and current — measured by how rarely a stated goal needs later correction, versus being right-sized from the start, and by how reliably the product recognizes when a goal has been abandoned rather than letting it go stale.

**Future Expansion:** Multi-goal sequencing; event-based goals (peaking for a specific date); collaborative goal-setting with a coach, once a coach-marketplace relationship exists.

---

## Body Intelligence

**Mission:** Turn body composition data into a meaningful, evolving, confidence-weighted understanding of this person's physical state.

**Responsibilities:** Interpreting body composition readings into trend, not just point-in-time snapshots; flagging meaningful changes; producing the current physical-state understanding Training and Nutrition Intelligence build on.

**Receives:** Body composition readings via BCA processing or Integrations; Profile (baseline context); Memory (historical record of prior readings).

**Produces:** A current, evidence-backed interpretation of body composition status and trend, with an explicit confidence level, consumed by Training Intelligence, Nutrition Intelligence, Prediction, Insights, and Progress.

**Explicit Non-Responsibilities:** Does not process the raw scan itself (a data-capture concern, not a product module). Does not generate a workout or nutrition plan. Does not assess goal feasibility (Prediction). Does not send notifications. Does not render UI. Does not store the historical ledger itself (Memory does; Body Intelligence reads it).

**Success Metric:** Trend interpretation stays accurate and appropriately confident — measured by how rarely a flagged change is later contradicted by more data, and by how well stated confidence tracks actual data reliability.

**Future Expansion:** Wearable-enriched composition signal; medical-grade composition data integrations; computer-vision-based physique tracking from progress photos.

---

## Lifestyle Intelligence

**Mission:** Interpret the broader context of daily life that isn't itself training, nutrition, body composition, or recovery data, but changes how all of those should be read.

**Responsibilities:** Interpreting reported or observed context — schedule pressure, travel, stress, major life events, changes in equipment or environment access; producing a life-context signal other Intelligence modules weigh.

**Receives:** Direct check-ins or reports from the person; environmental signals (e.g., calendar or travel) via Integrations, where connected.

**Produces:** A current life-context assessment, consumed by Training Intelligence, Nutrition Intelligence, and Recovery Intelligence.

**Explicit Non-Responsibilities:** Does not assess physical readiness to train (Recovery Intelligence). Does not generate a plan itself. Does not send notifications. Does not render UI. Does not make training or nutrition recommendations directly.

**Success Metric:** Other Intelligence modules correctly soften expectations during atypical periods — measured by reduced plan-adaptation friction or rejection during flagged high-context weeks (travel, elevated stress) compared to ordinary weeks.

**Future Expansion:** Calendar integrations; location/travel-based equipment inference; voice-based context check-ins; stress-signal input from a connected wearable.

---

## Recovery Intelligence

**Mission:** Answer, continuously, how ready this person is to train right now.

**Responsibilities:** Interpreting subjective readiness check-ins, training load history, and recovery-relevant Integrations signal; producing a current readiness assessment and recovery guidance.

**Receives:** Subjective check-ins from the person; training load history from Memory; recovery-relevant signal from Integrations, where connected; the current life-context signal from Lifestyle Intelligence.

**Produces:** A current readiness assessment and recovery recommendation, consumed by Training Intelligence before it finalizes a workout.

**Explicit Non-Responsibilities:** Does not own the broader life-context interpretation (Lifestyle Intelligence). Does not modify the workout plan itself — it supplies the readiness input Training Intelligence acts on. Does not send notifications. Does not render UI.

**Success Metric:** Readiness assessments correctly anticipate when reduced intensity or rest is needed — measured over time by improved training consistency and reduced overtraining/burnout signal in Memory's record.

**Future Expansion:** Wearable-based objective recovery signal (HRV, sleep staging); sleep-tracking integrations; injury-risk flagging as a natural extension of readiness assessment.

---

## Training Intelligence

**Mission:** Generate and continuously adapt this person's workout guidance.

**Responsibilities:** Generating a training plan aligned to Goals, Profile constraints, and current Body Intelligence understanding; adapting the plan as Recovery Intelligence, Lifestyle Intelligence, and Memory's adherence record change over time; explaining the evidence behind today's plan.

**Receives:** Goals; Profile; Body Intelligence's current interpretation; Recovery Intelligence's readiness assessment; Lifestyle Intelligence's context signal; Memory's adherence and training history.

**Produces:** Current training guidance and its supporting evidence, surfaced through Insights and Home Intelligence; every plan change is recorded to Memory.

**Explicit Non-Responsibilities:** Does not assess whether the underlying goal is realistic (Prediction). Does not generate nutrition guidance (Nutrition Intelligence). Does not decide notification timing (Notifications). Does not decide UI presentation.

**Success Metric:** Training adherence and safe progression improve over time — measured by adherence rate, injury-free progression, and the recommendation acceptance rate specific to training guidance.

**Future Expansion:** Computer-vision form analysis feeding real-time cueing; wearable-based real-time load tracking; a conversational AI Coach layer over training guidance; injury-prevention-specific modulation.

---

## Nutrition Intelligence

**Mission:** Generate and continuously adapt this person's nutrition guidance.

**Responsibilities:** Generating nutrition guidance aligned to Goals, Profile constraints, and current Body Intelligence understanding; adapting guidance as Body Intelligence trend, Training Intelligence's current load, and Lifestyle Intelligence's context change; explaining the evidence behind today's guidance.

**Receives:** Goals; Profile; Body Intelligence's current interpretation; Training Intelligence's current load; Lifestyle Intelligence's context signal; Memory's adherence history.

**Produces:** Current nutrition guidance and its supporting evidence, surfaced through Insights and Home Intelligence; every change is recorded to Memory.

**Explicit Non-Responsibilities:** Does not assess goal feasibility (Prediction). Does not own recovery interpretation (Recovery Intelligence). Does not generate training guidance. Does not send notifications. Does not render UI.

**Success Metric:** Nutrition adherence improves and holds — measured by adherence rate, sustained (not yo-yo) adherence across months, and the recommendation acceptance rate specific to nutrition guidance.

**Future Expansion:** Computer-vision-based food logging; grocery or delivery integrations; restaurant menu interpretation; a conversational AI Coach layer over nutrition guidance.

---

## Memory

**Mission:** Preserve a complete, neutral historical record of everything that has happened.

**Responsibilities:** Recording every event across every module — readings, workouts, meals, check-ins, goal changes, recommendation changes, and whether a recommendation was accepted, modified, or rejected; preserving this record permanently, subject only to Privacy's deletion rules; making it available to any module that needs history.

**Receives:** Events from every other module.

**Produces:** A queryable historical timeline, consumed by Body/Recovery/Training/Nutrition Intelligence (trend), Prediction (forecasting), and Progress (visualization).

**Explicit Non-Responsibilities:** Never interprets what it stores — a trend's meaning belongs to the Intelligence module that reads Memory's record. Never originates a recommendation. Does not send notifications. Does not render UI. Does not decide what's important today (Home Intelligence).

**Success Metric:** The historical record is complete and trustworthy — measured by zero data loss, zero silent gaps, and by every Intelligence module's trend interpretation being fully reconstructable from Memory alone.

**Future Expansion:** New event types as new signal sources are added (wearable streams, computer-vision events, voice-interaction logs) — the charter (record neutrally) never changes, only the range of what's recorded.

---

## Prediction

**Mission:** Forecast where this person's current trajectory leads, and assess whether their stated goals are realistic.

**Responsibilities:** Projecting forward from Memory's record and current Intelligence outputs; assessing goal feasibility and proposing a realistic alternative when a goal and timeframe don't align; surfacing forecasts with an explicit confidence level.

**Receives:** Memory's historical record; current outputs from Body, Training, Nutrition, and Recovery Intelligence; Goals.

**Produces:** A trajectory forecast and feasibility assessment, consumed by Goals (to prompt revision), Insights (to explain), and Home Intelligence (to prioritize when a course-correction is warranted).

**Explicit Non-Responsibilities:** Does not prescribe what to change (Training/Nutrition Intelligence). Does not generate recommendations directly. Does not send notifications. Does not render UI.

**Success Metric:** Forecasts are calibrated and trustworthy — measured by how closely predicted trajectories match actual outcomes over time, and by how rarely a feasibility assessment is later proven wrong.

**Future Expansion:** Longer-horizon forecasting as multi-year history accumulates; scenario modeling ("what if" comparisons); adoption of new AI models purely to improve forecast accuracy, with no change to Prediction's charter.

---

## Insights

**Mission:** Turn what Intelligence and Prediction have produced into a plain-language, explainable narrative a person can trust.

**Responsibilities:** Synthesizing outputs from every Intelligence module, Memory, and Prediction into digestible explanations; ensuring every piece of narrative is traceable to real evidence.

**Receives:** Outputs from Body, Lifestyle, Recovery, Training, and Nutrition Intelligence; Memory; Prediction.

**Produces:** Explainable narrative content, consumed by Home Intelligence (prioritized surfacing) and Progress (narrative alongside trend visualization).

**Explicit Non-Responsibilities:** Never originates a recommendation (Design Rule 3). Does not decide delivery timing (Notifications). Does not decide prioritization (Home Intelligence). Does not render UI directly — it produces content, not screens.

**Success Metric:** People understand and trust why their plan looks the way it does — measured by comprehension (can a person accurately explain back why something changed) and by the trust signals defined in Phase 0.1's success metrics.

**Future Expansion:** Voice-delivered narrative as part of a future AI Coach; increasingly personalized narrative tone as more history accumulates; multi-language narrative generation.

---

## Home Intelligence

**Mission:** Decide, out of everything currently true and knowable about this person, what matters most to surface right now.

**Responsibilities:** Prioritizing across all current Insights content, Intelligence outputs, and Prediction forecasts; arbitrating the person's attention the way a trusted advisor would.

**Receives:** Insights' narrative content; current outputs from every Intelligence module; Prediction's forecasts; Settings' prioritization and automation preferences.

**Produces:** A prioritized surfacing decision — what a person sees first — consumed by Notifications (for anything urgent enough to warrant proactive delivery) and by the daily experience itself.

**Explicit Non-Responsibilities:** Does not generate new narrative content (Insights). Does not generate new recommendations (Intelligence modules). Does not decide delivery channel or timing beyond flagging urgency (Notifications).

**Success Metric:** People consistently find the single most relevant thing surfaced to them each day — measured by engagement with the top-surfaced item specifically (not overall app engagement) and by low dismiss/ignore rates.

**Future Expansion:** A voice-based "what should I know today" interface; a conversational AI Coach as a front-end to this prioritization; richer multi-item prioritization as more Intelligence modules and data sources exist.

---

## Notifications

**Mission:** Deliver what Home Intelligence has flagged as worth surfacing, through the right channel, at the right time, respecting the person's preferences.

**Responsibilities:** Owning delivery cadence, channel selection, and timing logic; respecting Settings' preferences absolutely.

**Receives:** Urgency-flagged content from Home Intelligence; delivery preferences from Settings.

**Produces:** A delivered notification, or a deliberate decision not to deliver one.

**Explicit Non-Responsibilities:** Never decides what is important (Home Intelligence). Never generates content (Insights). Owns delivery mechanics only, never substance.

**Success Metric:** Notifications are trusted, not tolerated — measured by low mute/opt-out rates and by a high action-taken rate when a notification is delivered, as a proxy for relevance rather than raw delivery volume.

**Future Expansion:** Voice/assistant-based delivery (e.g., a smart-speaker briefing); wearable-based delivery (haptic nudges); additional channels as new interfaces exist.

---

## Progress

**Mission:** Give the person a clear, honest, backward-looking view of how far they've come.

**Responsibilities:** Visualizing trend over time across body composition, training consistency, nutrition adherence, and goal trajectory, drawn from Memory; surfacing milestones in partnership with Insights.

**Receives:** Memory's historical record; historical interpretations from Body, Training, and Nutrition Intelligence; Insights' narrative content for milestone framing.

**Produces:** The longitudinal "how far have I come" experience.

**Explicit Non-Responsibilities:** Does not forecast forward (Prediction). Does not decide what's most important today (Home Intelligence) — it is the backward-looking counterpart to that forward-facing role. Does not generate new recommendations.

**Success Metric:** People can see and believe their own progress — measured by long-horizon retention correlating with visible progress, and by qualitative trust in the accuracy of what's shown, tying back to Phase 0.1's trust metric.

**Future Expansion:** Richer visual history as computer-vision progress photos accumulate; comparison against one's own past self at a similar training age (never against other people, per Phase 0.1's boundary against social comparison); voice-narrated progress reviews.

---

## Subscription

**Mission:** Own commercial entitlement — what tier this person is on, and what that unlocks.

**Responsibilities:** Tracking subscription tier and billing state; defining, per tier, which capabilities are entitled versus gated.

**Receives:** Billing and payment events; tier definitions set by the business. Subscription does not receive ongoing product information from other modules — entitlement is a gate applied to their outputs, not a product signal itself.

**Produces:** An entitlement state, consumed by any module with tier-gated capability.

**Explicit Non-Responsibilities:** Never influences the substance of any recommendation or interpretation — it only gates access to capability, and must never cause an Intelligence module to reason differently about a person's body or goals based on tier. Does not own notification delivery. Does not render UI.

**Success Metric:** Entitlement is always accurate and never blocks core value — measured by billing-dispute rate and by zero incidents of an entitled capability being incorrectly gated.

**Future Expansion:** New tier structures (e.g., a future coach-supported tier); usage-based entitlement models; family or group subscription structures.

---

## Settings

**Mission:** Hold every piece of explicit, user-controlled configuration.

**Responsibilities:** Notification preferences, units, display preferences, and automation-level preferences (e.g., auto-apply minor adaptive changes versus ask every time, per Phase 0.1's User Approval principle); being the single source of truth other modules read before applying configurable behavior.

**Receives:** Direct configuration changes from the person.

**Produces:** Current preference values, consumed by any module with configurable behavior — notably Notifications and every Intelligence module's approval threshold.

**Explicit Non-Responsibilities:** Never enforces its own preferences — enforcement belongs to the consuming module (Design Rule 8). Does not store consent or data-sharing permissions (Privacy — a distinct, higher-stakes category of control). Does not render UI directly; it holds values, not screens.

**Success Metric:** Every configurable behavior actually respects what the person configured — measured by zero incidents of a module ignoring a stored preference, and by how rarely a person has to re-confirm a preference they already set.

**Future Expansion:** Voice-configurable settings; finer-grained automation (e.g., per-domain automation levels — auto-apply nutrition tweaks but always ask for training changes); expanded accessibility preferences.

---

## Privacy

**Mission:** Own consent, data ownership, and data-sharing boundaries across the entire product.

**Responsibilities:** Granular, revocable consent per data category (BCA data, integrations, Gym sharing, marketing); data export and deletion, and verifying completion; governing exactly what, if anything, flows across an Identity-established Gym link or any Integrations connection.

**Receives:** Consent decisions and export/deletion requests directly from the person.

**Produces:** The current consent and sharing-permission state, checked by any module with a cross-boundary data flow — notably Identity's Gym link and every Integrations connection.

**Explicit Non-Responsibilities:** Does not decide what data is useful or how it should be interpreted — it decides only whether a flow is permitted. Is not a data store of substance itself (data lives in the modules that own it); it is the permission layer gating access. Does not render UI.

**Success Metric:** People trust the product with their data — measured by consent-related complaint volume, by a 100% verified deletion-completion rate, and by the explicit and implicit trust signals defined in Phase 0.1's success metrics.

**Future Expansion:** New consent categories as new data types emerge (medical integrations, computer vision, voice); coach-marketplace-specific sharing scopes; more granular per-field consent.

---

## Integrations

**Mission:** Connect external systems and signal sources to Vytal Individual, translating them into a form the rest of the architecture can consume.

**Responsibilities:** Establishing and maintaining external connections (wearables, third-party apps, and future medical, computer-vision, and voice sources); normalizing external signal into the same shape native signal takes, then routing it to the correct receiving module.

**Receives:** Raw signal directly from external systems; permission and scope constraints from Privacy.

**Produces:** Normalized signal, routed to the appropriate receiving module (Profile, Body Intelligence, Lifestyle Intelligence, Recovery Intelligence, as appropriate); current connection state.

**Explicit Non-Responsibilities:** Never interprets the signal it normalizes (Design Rule 12) and never generates a recommendation. Does not decide whether a connection is permitted — Privacy decides that; Integrations only executes within the permission granted. Does not render UI.

**Success Metric:** External signal is reliably and accurately captured — measured by connection reliability, by zero signal corruption or misrouting incidents, and by how many new source types can be onboarded without disrupting existing connections.

**Future Expansion:** Integrations *is* the primary future-expansion surface for the product: wearables, medical integrations, computer vision, voice AI, and coach-marketplace mediation are each a new connection type it onboards, normalizes, and routes — without any change to its own charter.

---
---

# Appendix B — Data Ownership Matrix

Every major piece of product information has exactly one owning module. Where the obvious English label could plausibly mean either a raw fact or an interpretation of that fact, the table below names the specific data type precisely enough to keep ownership singular, and the "Why" column states the reasoning so the distinction doesn't quietly erode in future use.

| Data | Owning Module | Why |
|---|---|---|
| User Profile | Profile | Profile's entire charter is holding the current structured facts describing this person. |
| Goals | Goals | Goals is the dedicated module for captured intent — what the person is trying to achieve, and by when. |
| Preferences (notification cadence, units, automation level) | Settings | Settings is the single source of truth for explicit, user-controlled configuration. |
| Equipment | Profile | A stable constraint about the person's context, not a dynamic interpretation — same category as injury history or dietary restrictions. |
| Schedule (context / pressure) | Lifestyle Intelligence | Schedule *pressure* is a dynamic, interpreted life-context signal, not a static fact — Lifestyle Intelligence's stated responsibility explicitly includes interpreting schedule pressure. |
| Body Metrics (raw readings: weight, body fat %, muscle mass, etc.) | Memory | A raw captured value at a point in time — recorded neutrally, per Design Rule 4 ("Memory stores events, never opinions"). |
| Body Composition (interpreted trend / current status) | Body Intelligence | The interpreted, confidence-weighted understanding built *from* Body Metrics — Body Intelligence's explicit produced output. |
| Measurements (manual body measurements) | Memory | Same reasoning as Body Metrics — a raw captured value, not yet an interpretation. |
| Progress History | Memory | The underlying historical record Progress visualizes; Progress renders it but does not originate it. |
| Workout History | Memory | A record of completed/missed training events — raw fact, recorded neutrally as it happens. |
| Nutrition History | Memory | A record of logged meals and nutrition adherence — raw fact, recorded neutrally as it happens. |
| Recovery Score | Recovery Intelligence | An interpreted readiness assessment, not a raw input — Recovery Intelligence's explicit produced output. |
| Lifestyle Context | Lifestyle Intelligence | The interpreted life-context assessment — Lifestyle Intelligence's explicit produced output. |
| Insights | Insights | The synthesized, explainable narrative — Insights' sole produced output. |
| Predictions | Prediction | The trajectory forecast and feasibility assessment — Prediction's sole produced output. |
| Notifications (delivered content + delivery log) | Notifications | The record of what was delivered, when, and through which channel — Notifications' delivery-mechanics charter. |
| Memory (the event ledger itself) | Memory | Tautological by design — the neutral historical ledger is the module's entire reason for existing. |
| Subscription Status | Subscription | Tier and billing state — Subscription's sole charter. |
| Connected Integrations | Integrations | Connection existence, scope, and state for every external source — Integrations' sole charter. |
| Privacy Preferences (consent, sharing scopes) | Privacy | Distinct from general Preferences (Settings): consent and data-sharing boundaries are a higher-stakes category Phase 0.1 requires be granular and independently revocable, warranting its own owning module rather than folding into general configuration. |
| Settings (the configuration store itself) | Settings | Same module as "Preferences" above — listed separately here only because both terms appear in common usage; there is one owning module, not two. |

**On "AI Recommendations":** this category is deliberately **not** given a single row. Per Design Rule 3 ("recommendations always originate from Intelligence") and Design Rule 11 ("one feature, one owning module — split rather than share"), a recommendation is always owned by the specific domain Intelligence module that produced it, never by a generic "AI Recommendations" concept that would misrepresent the architecture by implying one module produces every recommendation. The precise ownership is:

| Data | Owning Module | Why |
|---|---|---|
| Training Recommendations | Training Intelligence | Training Intelligence's sole produced output within its domain. |
| Nutrition Recommendations | Nutrition Intelligence | Nutrition Intelligence's sole produced output within its domain. |
| Recovery Recommendations | Recovery Intelligence | Recovery Intelligence's sole produced output within its domain. |

This is a documentation clarification, not an architectural change: Section 2 and Appendix A already assign each of these to its respective module. Collapsing them into one "AI Recommendations" row would have introduced exactly the ambiguity this appendix exists to prevent.

---

# Consistency Review

Completed before final approval, as requested:

- **Terminology cross-check against Phase 0.1:** "BCA," "goal feasibility," "material change," "user approval," "trust," and "confidence" are used identically in meaning and phrasing across both documents. Phase 0.1's Decision Framework and AI Principles are referenced by name rather than restated, so the two documents cannot drift apart in wording over time.
- **Ownership conflicts:** none found. The one apparent ambiguity — a generic "AI Recommendations" data type — is resolved above by splitting per domain rather than by silently assigning it to one module.
- **Every feature and every major data type has a single owner:** confirmed across Section 4 (Ownership Matrix), Section 8 (Product Map), and Appendix B (Data Ownership Matrix). The one deliberately dual-referenced row ("Milestone recognition" in Section 4) was already flagged in the original document as two fused features, not one feature with two owners, and remains consistent with that treatment here.
- **No architecture, module count, or module responsibility was changed.** All 18 modules, their Section 2 definitions, the Ownership Matrix, Module Boundaries, Design Rules, Scalability reasoning, and Product Map are unchanged. Appendix A restates Section 2 in contract form; Appendix B adds the data-type-level detail Section 4 did not previously break out.

Phase 0.2, with Appendices A and B, is ready for approval.
