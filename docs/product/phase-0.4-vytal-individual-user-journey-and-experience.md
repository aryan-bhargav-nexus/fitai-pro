# Vytal Individual — User Journey & Experience Architecture

**Phase 0.4 — Product Experience Specification**
**Status:** Foundational. Builds on [Phase 0.1 — Vision & Principles](./phase-0.1-vytal-individual-vision-and-principles.md), [Phase 0.2 — Product Architecture](./phase-0.2-vytal-individual-product-architecture.md), and [Phase 0.3 — Information Architecture](./phase-0.3-vytal-individual-information-architecture.md). None of those three documents are modified here. This phase describes *time* — how the relationship between a person and Vytal Individual should feel and evolve across years, not how the product is organized or navigated.

---

## How to read this document

Phase 0.2 defined what the product *is*, internally. Phase 0.3 defined *where* everything lives. This document defines what it's like to *live with* the product — the arc from a skeptical first look to a years-long, quietly trusted relationship. Every decision below is judged against one question Phase 0.1 already answered: does this build trust and long-term adherence, or does it just increase engagement? Where those two are in tension, this document always chooses trust.

This document is explicitly **not** optimizing for time in app, streaks, addiction loops, or notification volume. Where a common consumer-app pattern would improve one of those numbers at the cost of trust, autonomy, or honesty, that pattern is named and rejected — not silently omitted.

---

## 1. Journey Philosophy

### How Vytal should feel, over time

**Day 1** should feel like being taken seriously by someone competent who is honest about not knowing much yet. Not a demo, not a wow-moment, not false confidence — a plan that is visibly built from what was actually provided (equipment, restrictions, a first BCA reading), paired with an explicit, comfortable acknowledgment that it will get sharper. Trust is seeded here by *honesty*, not by impressiveness.

**Week 1** should feel like being accompanied through a first few real decisions — a first workout, a first logged meal, a first small adaptation. The defining sensation of Week 1 is *responsiveness*: the person should notice, at least once, that something they did (or didn't do) visibly changed what Vytal told them next. That single moment of "it actually noticed" is worth more than any amount of onboarding polish.

**Month 1** should feel like the beginning of a real pattern — the first Weekly Intelligence Review with genuine signal behind it, the first hint of a body composition trend, the first moment the person didn't have to ask "why" because the explanation was already there. The relationship shifts here from "testing whether this works" to "starting to rely on it."

**Month 6** should feel like a mature, low-friction collaboration. The person has likely revisited a goal at least once, connected an integration or not by genuine choice, and — critically — needs to ask "why" less often, not because explanations have gotten worse or scarcer, but because enough of them have already proven correct that trust no longer requires re-verification every time. Automation preferences (Phase 0.2/0.3) have likely shifted toward more auto-applied changes, because that trust was earned, not assumed on day one.

**Year 1** should feel quiet. Not exciting — quiet, the way a good long-term coach relationship is quiet. Vytal Individual should have become a stable, dependable presence a person doesn't think about managing; they think about training and eating and recovering, and Vytal is simply how that thinking gets better-informed. If Year 1 still feels like a novelty the person is "trying out," this phase's design has failed regardless of any engagement metric that looks healthy.

### The evolving relationship

The throughline across all five checkpoints is a single, deliberate trade: **as trust increases, the person's need to actively verify decreases — but the product's transparency never does.** Early on, every meaningful change is explained and often confirmed explicitly. Over time, the person is offered — never forced into — more automation, because Phase 0.1's User Approval principle scales with earned trust, not with elapsed time. "Why" is always one tap away (Phase 0.3's Insights); it just gets tapped less often, because it's been answered honestly and correctly enough times before.

The relationship's endpoint is **independence, not dependency.** A person who has used Vytal Individual for years should be *more* capable of understanding their own body and training, not more helpless without the app open. This is a direct extension of Phase 0.1's principle that AI increases independence rather than dependency, applied specifically to the shape of the relationship over time, not just to any single recommendation.

---

## 2. Lifecycle Stages

Each stage below is bounded by a goal, not a fixed duration — a person may move through Habit Formation in two weeks or two months, and that variability is expected, not a failure of the design.

### Discovery

- **Goal:** the person becomes aware Vytal Individual exists, and understands — in one sentence — what category it belongs to (per Phase 0.1's positioning: continuous personal fitness intelligence, not another logger or a generic chatbot).
- **User mindset:** skeptical-curious; likely has tried and abandoned other fitness apps before.
- **Vytal's responsibility:** communicate honestly, with no manufactured urgency and no confusion with Vytal Gym.
- **Success criteria:** the person can correctly describe what Vytal Individual is, without prompting.
- **Exit condition:** the person chooses to evaluate further, or explicitly decides not to — both are valid, non-failure outcomes of this stage.

### Evaluation

- **Goal:** the person decides whether to commit, based on accurate expectations.
- **User mindset:** actively comparing against known alternatives.
- **Vytal's responsibility:** be explicit about what's genuinely different (Phase 0.1's category positioning) and equally explicit about current limitations (e.g., private beta status) — never oversell to convert.
- **Success criteria:** signup happens because the person's expectations are accurate, not because of hype that will later disappoint them.
- **Exit condition:** account creation begins, or the person leaves with a correct understanding they may act on later.

### Signup

- **Goal:** move from interested to identity-established (Phase 0.2's Identity module) with minimal friction.
- **User mindset:** motivated, somewhat impatient to reach real value.
- **Vytal's responsibility:** ask only what Identity genuinely needs; set an accurate expectation for what onboarding will ask next.
- **Success criteria:** account created, and the person proceeds directly into onboarding in the same session.
- **Exit condition:** Identity is established; Intelligent Onboarding begins.

### Intelligent Onboarding

- **Goal:** establish enough of Profile, Goals, and a first Body Intelligence read for Training and Nutrition Intelligence to generate an honestly low-confidence, but genuinely personal, first plan.
- **User mindset:** hopeful, but wary of the onboarding fatigue common to fitness apps that ask for everything before delivering anything.
- **Vytal's responsibility:** ask only what's needed right now; be transparent that guidance improves with more signal; make the very first plan feel personal despite the low data volume behind it.
- **Success criteria:** onboarding completes without drop-off, and a first plan is generated and understood as a starting point, not a finished picture.
- **Exit condition:** first Training/Nutrition guidance is live; the person has seen Home's Today view for the first time.

### First Success

- **Goal:** the person experiences one credible, tangible win.
- **User mindset:** actively testing whether this will be different from prior app attempts.
- **Vytal's responsibility:** ensure the very first real interaction (a workout, a meal, a plan detail) is visibly and correctly personalized, and reinforce it honestly, without gamified noise.
- **Success criteria:** a first workout or meal is logged, and a first Insights explanation is read and understood.
- **Exit condition:** the person returns for a second interaction unprompted by aggressive notification pressure.

### Habit Formation

- **Goal:** logging and check-ins become a low-friction routine.
- **User mindset:** still evaluating whether this is worth sustaining, but building a real pattern.
- **Vytal's responsibility:** keep guidance visibly adaptive (never templated), respect notification and automation preferences exactly, and never manufacture engagement pressure.
- **Success criteria:** sustained logging/check-in cadence over several weeks, and a first real, well-explained adaptation experienced.
- **Exit condition:** enough history exists that Body Intelligence and/or Prediction's confidence has meaningfully increased (e.g., a second BCA reading, several weeks of adherence data).

### Continuous Improvement

- **Goal:** the person experiences the model visibly getting smarter.
- **User mindset:** increasingly confident; may start trusting more automation and asking "why" less often.
- **Vytal's responsibility:** make compounding value tangible (Phase 0.1's "personalization increases over time" principle) — Insights should be able to point to concrete evidence that guidance today is better-informed than it was at Day 1.
- **Success criteria:** the person has adjusted automation preferences toward more trust (by choice, not default), and has been through at least one full goal review cycle.
- **Exit condition:** a full quarter or more of continuous history exists, and at least one goal has been set, pursued, and honestly reassessed.

### Long-Term Intelligence

- **Goal:** Vytal becomes a durable, quiet part of the person's fitness life — Phase 0.1's 5–10 year vision, realized individually.
- **User mindset:** matter-of-fact trust; engages when it matters, not out of habit-loop compulsion.
- **Vytal's responsibility:** keep compounding personalization, stay legible and stable (never disruptive redesign without real cause).
- **Success criteria:** long-horizon retention and sustained, non-manic engagement (Phase 0.1's success metrics); the person can concretely explain why Vytal still matters to them.
- **Exit condition:** this is the steady state — it does not "exit" under ordinary circumstances. It flows into Advocacy organically, into Re-engagement if a gap occurs, or (rarely) into cancellation.

### Advocacy

- **Goal:** satisfied long-term users organically recommend Vytal.
- **User mindset:** proud of genuine personal progress; willing to put their name behind the product.
- **Vytal's responsibility:** make sharing genuine outcomes easy if the person chooses to — never manufacture pressure or gamify referrals into a growth-hacking loop (a direct Phase 0.1 boundary).
- **Success criteria:** organic recommendation occurs without the product needing to engineer it.
- **Exit condition:** none — this coexists with Long-Term Intelligence indefinitely.

### Re-engagement

- **Goal:** a person who has gone quiet returns and resumes without guilt or friction.
- **User mindset:** varies — could be simple busyness, could be uncertainty about whether their data is still valid or relevant.
- **Vytal's responsibility:** acknowledge the gap honestly, without shame; re-establish current state before pushing new guidance (Section 8).
- **Success criteria:** the person resumes with an accurate, current picture, not a stale extrapolation presented as current.
- **Exit condition:** the person is back in Habit Formation or Continuous Improvement, depending on how much prior history remains valid.

---

## 3. Critical User Journeys

Each journey below states its Trigger, User Intent, Key Interactions, AI Responsibilities, Trust Considerations, and Success Outcome.

### First-time onboarding
- **Trigger:** account created.
- **User Intent:** reach a plan that feels personal, quickly, without excessive friction.
- **Key Interactions:** Profile setup (baseline, equipment, restrictions) → Goals capture → first BCA upload (or an honest, explained skip) → first plan generation → first Insights framing.
- **AI Responsibilities:** generate guidance at appropriately low confidence; state plainly what's assumed versus known; never imply certainty that doesn't exist yet.
- **Trust Considerations:** over-collecting data before delivering any value damages trust before the relationship starts; under-explaining low confidence risks the person doubting competence instead of appreciating honesty.
- **Success Outcome:** the person reaches Home's Today view with a plan they recognize as theirs and an accurate sense of what it's based on.

### First workout
- **Trigger:** Training opened for the first time.
- **User Intent:** find out whether this is actually going to work for me.
- **Key Interactions:** view Today's Workout and its rationale → complete or adjust it → log completion.
- **AI Responsibilities:** the very first workout must respect every stated constraint (equipment, injury) without exception.
- **Trust Considerations:** this is the single highest-stakes early moment for perceived competence — one violated constraint here reads as "this is generic after all," disproportionately to the actual error.
- **Success Outcome:** the workout is completed or honestly modified and logged, confirming "it listened to me."

### First nutrition plan
- **Trigger:** Nutrition opened for the first time.
- **User Intent:** find out whether this understands my dietary reality, not just calorie math.
- **Key Interactions:** view Today's Nutrition Plan and rationale → log a first meal.
- **AI Responsibilities:** allergies and dietary restrictions are respected absolutely, with zero exceptions (Phase 0.2 AI Principles).
- **Trust Considerations:** a restriction violation here is a safety failure and a trust failure simultaneously — there is no acceptable error rate.
- **Success Outcome:** a first meal is logged, with restrictions visibly and correctly respected.

### First progress review
- **Trigger:** Progress opened before meaningful history exists.
- **User Intent:** see how far I've come — likely too early for much to show.
- **Key Interactions:** Progress → Overview, encountering the "no progress yet" empty state (Phase 0.3, Section 7).
- **AI Responsibilities:** the empty state must set an honest, specific expectation for when trend will appear, not just acknowledge absence.
- **Trust Considerations:** an empty state that feels like a dead end undermines belief in long-term value; one that explains itself builds anticipation instead.
- **Success Outcome:** the person understands what's coming, and why it isn't here yet, without feeling misled by "intelligence" messaging encountered during Evaluation.

### First BCA upload
- **Trigger:** first Body Composition Analysis report uploaded.
- **User Intent:** get an accurate read on my starting point.
- **Key Interactions:** Quick Action upload → Body Intelligence's first interpretation → Insights' framing.
- **AI Responsibilities:** assign and clearly state low confidence (Phase 0.2: confidence tracks data recency and quantity); never present one reading as if a trend already exists.
- **Trust Considerations:** overclaiming insight from a single data point is exactly what makes every other over-promising fitness app feel dishonest; honest under-claiming here is itself a trust-building signal, not a disappointment.
- **Success Outcome:** the person understands their starting metrics and that real intelligence compounds from this point forward.

### First AI adaptation
- **Trigger:** Training or Nutrition Intelligence changes guidance in response to new signal (a missed session, a Recovery Intelligence readiness dip).
- **User Intent:** understand why the plan just changed without my asking for it.
- **Key Interactions:** the change surfaces via Home/Insights; "Why Did My Plan Change?" is immediately available.
- **AI Responsibilities:** per Phase 0.2's AI Principles, a material change is surfaced with evidence and, where material, requires or invites explicit approval; the adaptation must read as responsive, never erratic.
- **Trust Considerations:** this is the first live test of "AI assists, doesn't replace agency" — a silent, unexplained, or hidden-but-technically-reversible change here can poison trust in every future adaptation.
- **Success Outcome:** the person reads the explanation, understands the evidence, and accepts or adjusts it — and does not feel it happened *to* them.

### Weekly Intelligence Review
- **Trigger:** a periodic synthesis becomes available in Insights.
- **User Intent:** understand the shape of my week, not just today.
- **Key Interactions:** Insights → This Week's Summary → optionally Goal Feasibility & Forecast.
- **AI Responsibilities:** synthesize honestly — a difficult week is described accurately and constructively, never glossed over or catastrophized.
- **Trust Considerations:** individually low-stakes, cumulatively decisive — consistently honest, well-calibrated weekly summaries build more long-term trust than any single striking feature.
- **Success Outcome:** the person finishes with an accurate, non-judgmental picture of their week and, where relevant, a clear next step.

### Goal update
- **Trigger:** the person adjusts an existing goal's timeline or target.
- **User Intent:** make the goal match real life, without abandoning it.
- **Key Interactions:** Profile → Goals → edit → Prediction re-assessment → confirmation.
- **AI Responsibilities:** re-run feasibility honestly against the adjusted parameters; never silently approve a goal the evidence doesn't support just because the person requested it.
- **Trust Considerations:** the product must be willing to respectfully disagree with the person's own adjustment when warranted — false agreement is pleasant short-term and corrosive long-term.
- **Success Outcome:** an updated goal the person and Prediction both find credible.

### Subscription upgrade
- **Trigger:** the person hits a tier-gated capability, or proactively wants more.
- **User Intent:** get more value, and understand exactly what's being paid for.
- **Key Interactions:** Subscription → Current Plan → Upgrade/Change Plan → confirm.
- **AI Responsibilities:** none directly — Subscription never influences recommendation substance (Phase 0.2) — but Home Intelligence/Insights must never withhold core value or manufacture urgency to force an upgrade.
- **Trust Considerations:** any perception that core guidance quality is deliberately withheld to pressure payment is close to unrecoverable; entitlement gating must be honest and precisely scoped.
- **Success Outcome:** the person upgrades because the value was clear, not because they were confused or pressured.

### Returning after inactivity
- **Trigger:** the person opens the product after a meaningful gap (Section 8).
- **User Intent:** varies by gap length — never assume guilt as the default state.
- **Key Interactions:** Home's Today view re-orients the person with gap-aware, not gap-shaming, framing.
- **AI Responsibilities:** recognize the gap, appropriately reduce confidence where warranted (e.g., readiness assumptions), and re-establish current state before pushing new guidance.
- **Trust Considerations:** guilt or streak-loss messaging is explicitly forbidden here (Section 9); silently pretending no gap occurred is equally wrong — it reads as the product not having noticed at all.
- **Success Outcome:** the person feels accurately, warmly re-oriented, with guidance reflecting real current state, not a stale extrapolation.

### Recovering from missed workouts
- **Trigger:** a run of missed sessions is detected.
- **User Intent:** get back on track without feeling judged.
- **Key Interactions:** Training Intelligence re-enters gradually rather than resuming pre-gap intensity; Insights explains why.
- **AI Responsibilities:** never silently keep prescribing the pre-gap plan (an injury risk and a tone-deaf signal); never moralize about the gap.
- **Trust Considerations:** a direct test of "explainability instead of shame" — intelligent recalibration reads as competence; both ignoring the gap and lecturing about it fail, in different ways.
- **Success Outcome:** the person resumes at an appropriately recalibrated intensity, understanding why, without feeling scolded.

### Changing goals
- **Trigger:** the person wants to replace the current goal entirely (e.g., fat loss → strength).
- **User Intent:** start a new chapter without losing what's already been built.
- **Key Interactions:** Profile → Goals → new goal capture → Prediction's fresh feasibility read → Training/Nutrition Intelligence re-target.
- **AI Responsibilities:** preserve and reuse everything still valid (Body Intelligence history, Memory) rather than treating this as a fresh account; be transparent about what changes versus what carries forward.
- **Trust Considerations:** if a goal change feels like starting over and losing history, it discourages honest goal evolution — changing direction must never be penalized.
- **Success Outcome:** a new goal is active, prior history is preserved, and it continues informing the new plan where relevant.

### Cancelling subscription
- **Trigger:** the person initiates cancellation.
- **User Intent:** varies — temporary pause, permanent exit, or dissatisfaction.
- **Key Interactions:** Subscription → Current Plan → cancel → a clear explanation of what happens to data and access afterward (data is not deleted — that's a separate Privacy flow) → confirmation.
- **AI Responsibilities:** none directly, but the experience must not manufacture last-minute retention pressure beyond one honest explanation of what's lost.
- **Trust Considerations:** friction or guilt injected into cancellation is one of the fastest ways to turn a "maybe later" person into a "never again, and I'll say so" person; a clean cancellation preserves the possibility of Re-engagement.
- **Success Outcome:** cancellation completes cleanly, with clarity on what remains accessible and how to return.

### Deleting account
- **Trigger:** the person initiates full account and data deletion.
- **User Intent:** leave completely, and be certain it's actually gone.
- **Key Interactions:** Privacy → Data/Account Deletion → explicit disclosure of what's deleted versus any legal-retention exception (Phase 0.1) → final confirmation → exit.
- **AI Responsibilities:** none — this is Privacy-governed, not Intelligence-governed.
- **Trust Considerations:** arguably the single highest-trust-impact flow in the product precisely because it's rarely used but permanently remembered — a bad deletion experience destroys trust in every data-handling claim Vytal ever makes, in any product.
- **Success Outcome:** deletion completes exactly as described, verifiably, with no residual ambiguity.

---

## 4. Emotional Journey

```
Discovery            →  Curious
Evaluation            →  Skeptical-interested
Signup                →  Hopeful
Intelligent Onboarding →  Cautiously trusting
First Success          →  Encouraged
Habit Formation        →  Supported
Continuous Improvement →  Confident
Long-Term Intelligence →  Empowered
Advocacy               →  Proud
Re-engagement          →  Welcomed (never guilty)  →  back to Supported
```

The arc is deliberately designed to terminate in **Empowered**, not "attached" or "habituated." Every emotional beat above must be traceable to a genuine change in the person's competence, trust, or outcomes — never to manufactured urgency, manufactured scarcity, or manufactured guilt. This is the concrete test that separates **emotional progression** (the goal) from **emotional manipulation** (explicitly out of scope):

- Progression: the person feels more confident in Month 6 than Month 1 *because* the guidance has demonstrably improved and their own adherence has demonstrably strengthened.
- Manipulation: the person feels anxious about opening the app less often, or guilty about a missed day, because the product manufactured that feeling to reclaim attention.

Every stage's target emotion in the diagram above must be achievable through the honest mechanisms defined elsewhere in this document (explainability, evidence, gradual trust) — never through a shortcut that produces the same-looking emotion faster but dishonestly.

---

## 5. Trust Moments

Every point below is a place trust is actively gained or actively lost — never neutral.

| Trust moment | Gained when | Lost when |
|---|---|---|
| AI recommendations | Explained, evidenced, and appropriately confident | Unexplained, overconfident, or inconsistent with stated constraints |
| Data collection | Only what's needed, requested at the moment it's needed, with clear purpose | Over-collected upfront, or purpose is unclear |
| BCA upload | Interpretation is honest about confidence; handling clearly private and secure | Results feel generic, clinical, or overclaim insight from a single reading |
| Goal changes | Prediction's pushback (if any) is respectful and evidence-based | The product either rubber-stamps an unrealistic goal or refuses without clear reasoning |
| Workout adaptations | Explained, and reversible where appropriate | Feels arbitrary, or is applied with no visible trace of what changed |
| Nutrition changes | Same standard as workout adaptations, plus absolute respect for restrictions | Any restriction violation, however minor |
| Subscription billing | Predictable, clearly explained, entitlement matches what was promised | Surprise charges, unclear cancellation terms, any dark pattern |
| Privacy controls | Consent is granular and genuinely, verifiably respected | Any perception that data moved (e.g., to a linked Gym account) without an explicit action by the person |

Trust is treated throughout this document as **cumulative and fragile** — every moment above is designed as though a single failure there could undo months of accumulated trust, because in practice, it can (Section 9, Rule 10).

---

## 6. Delight Moments

Delight is never decoration. Every moment below is delightful *because* it's evidence the product is genuinely paying attention — never because of a superficial gamified flourish.

- **Recognizing a long-term trend the person hadn't consciously noticed** — e.g., surfacing that training consistency held steady through the person's three busiest weeks of the quarter, something they lived through but never explicitly tallied themselves.
- **Celebrating a genuine behavior change**, not a vanity streak — e.g., adherence stabilizing meaningfully after a rocky start, named specifically rather than marked with a generic badge.
- **Proactively explaining a change before the person has to ask "why."** Superior explainability is itself a delight — it pre-empts doubt instead of waiting to be interrogated.
- **Predicting a milestone credibly before it happens** — "at this rate, you're on track to reach X in roughly three weeks" — framed as encouraging visibility into a real trajectory, never as pressure.
- **A goal-feasibility conversation that turns out better than expected** — occasionally, Prediction will find the person is ahead of a reasonable pace, not behind; delivering that honestly is more delightful than any manufactured praise.
- **Remembering context across a gap without being told twice** — e.g., correctly retaining a previously-reported equipment change through a Re-engagement flow, so the person doesn't have to re-explain their own life to the product.

Superficial gamification — arbitrary badges, confetti, streak counters — is explicitly excluded from this list, per Phase 0.1's product boundary against gamification for its own sake.

---

## 7. Failure Recovery

The product recovers gracefully from every scenario below. None of them are shamed.

- **User skips workouts.** Training Intelligence recalibrates rather than repeating the missed plan unchanged; Insights explains what changed and why; no guilt language, ever.
- **User stops logging.** Confidence is honestly reduced and communicated as "less precise, not wrong" — never silently pretending nothing changed. Gentle, non-repetitive prompting to resume respects Settings' notification preferences exactly; no escalating pressure.
- **User uploads incomplete BCA information.** Body Intelligence works with what's available, states plainly what's missing and how that affects confidence, and invites — never requires — completion.
- **AI confidence decreases** (sparse or conflicting signal). Surfaced honestly in Insights rather than hidden behind a falsely confident recommendation, per Phase 0.2's AI Principles.
- **Prediction confidence drops** (e.g., inconsistent adherence weakens a feasibility forecast). Explained transparently as information, not judgment.
- **Integrations disconnect.** Surfaced plainly by Integrations; Recovery, Lifestyle, and Body Intelligence gracefully fall back to non-integration signal without breaking; no alarming interruption.
- **Subscription expires.** The product clearly communicates what's now unavailable versus what remains — entitlement gates access only, never the substance of guidance within the retained tier (Phase 0.2) — with a clean, dark-pattern-free path back.
- **Goals become unrealistic** (life circumstances change). Prediction flags this honestly and proactively; Insights frames it as "let's recalibrate," never "you failed"; revision is invited, never forced.

---

## 8. Re-engagement

A single shared principle governs every gap length: **acknowledge it honestly, without guilt, and re-establish current state before offering new guidance.** The gap length changes how much re-establishing is actually needed — not whether guilt is acceptable (it never is).

- **3 days.** Barely a gap. No special messaging beyond a light, warm acknowledgment — dwelling on it would be patronizing for something this ordinary.
- **2 weeks.** Recovery/readiness assumptions are likely stale. Home gently re-establishes current context before resuming full guidance, with a short, honest note that guidance may feel slightly recalibrated given the gap.
- **2 months.** Enough may have changed (routine, equipment, circumstances) that a light, optional check of Profile and Goals is offered before resuming — never forced, always skippable, always warm.
- **6 months.** Treated as a soft re-onboarding: confirm Profile and Goals are still accurate, offer a fresh BCA reading if none has occurred, and clearly explain that confidence has reset in specific areas (readiness especially, less so long-term body composition trend, which may still hold real value) and why — while every byte of Memory and history is fully preserved. Nothing is lost; only currency is re-established.

---

## 9. Journey Design Rules

Permanent, and binding on every future experience added to the product.

1. **Never punish absence.** No guilt language, no lost-streak penalties, no shaming copy — under any circumstance.
2. **Celebrate consistency without creating dependency.** Positive reinforcement responds to the person's own genuine behavior change; it is never designed to make the product feel indispensable through manufactured attachment.
3. **Always explain meaningful AI changes**, at the moment they happen, in plain language, with evidence — the experience-level enforcement of Phase 0.2's AI Principles.
4. **Every journey has a clear end state.** No journey leaves a person wondering whether they're done or what comes next.
5. **Every interruption has a defined, graceful recovery path** — a missed workout, a lapsed subscription, a disconnected integration, a long absence. Never a dead end.
6. **Users always understand what happens next.** The product never surprises a person with an outcome they weren't told was coming — a charge, a plan change, a deletion.
7. **Confidence is always honestly represented.** The experience never manufactures certainty the underlying Intelligence doesn't have, even when honesty is less exciting than confidence would be.
8. **Positive reinforcement is earned, never manufactured.** A celebration corresponds to a real, evidenced outcome — never an arbitrary engagement trigger.
9. **Notifications are earned attention, not claimed attention.** Every notification clears a real-value bar and respects Settings absolutely; none exist to reclaim a lapsing user through pressure.
10. **Trust is cumulative and fragile.** Every trust moment (Section 5) is designed as if a single failure there could undo months of accumulated trust — because it can.
11. **The relationship is allowed to mature.** Later-stage experiences require visibly less hand-holding and less explicit confirmation than early-stage ones, as trust is earned — without ever removing the option to ask "why."
12. **No dark patterns, ever** — in subscription, cancellation, deletion, or upgrade flows, the easiest path is always the honest one, never the one that benefits Vytal at the person's expense.
13. **Re-engagement always restores accurate current state before pushing new guidance** — never resumes as if no time passed, and never requires the person to start over.
14. **Emotional design serves genuine progression, not manipulation.** Every emotional beat is traceable to a real change in competence, trust, or outcomes — never to manufactured urgency or anxiety.

---

## 10. Complete Lifecycle Map

```
                    DISCOVERY
                        │
                    EVALUATION
                        │
                      SIGNUP
                        │
              INTELLIGENT ONBOARDING
                        │
                  FIRST SUCCESS
                        │
                 HABIT FORMATION
                        │
              CONTINUOUS IMPROVEMENT ◄────────────┐
                        │                          │
               LONG-TERM INTELLIGENCE              │
                    │       │                      │
                    │       └──► ADVOCACY          │
                    │              (ongoing,        │
                    │           coexists with        │
                    │         Long-Term Intelligence) │
                    │                                 │
             ┌──────┴──────────┐                     │
             │                 │                     │
        GOAL EVOLUTION    (gap occurs)                │
             │                 │                     │
             │                 ▼                     │
             │          RE-ENGAGEMENT                 │
             │        (3 days / 2 weeks /             │
             │         2 months / 6 months)            │
             │                 │                      │
             └─────────────────┴──────────────────────┘
                        │
                (person chooses to leave)
                        │
                ┌───────┴────────┐
                ▼                ▼
      CANCEL SUBSCRIPTION   DELETE ACCOUNT
        (data retained,        (data and account
         access paused,         permanently removed,
         return path open)      per Privacy — Phase 0.3)
                │
                ▼
       (possible future return →
        re-enters at RE-ENGAGEMENT,
        never at Discovery — history
        is never discarded)
```

Goal Evolution and Re-engagement are drawn as loops, not one-time stages, because both recur throughout Long-Term Intelligence — a person may change goals several times and go quiet and return several times across a multi-year relationship, and every one of those loops re-enters the same Continuous Improvement / Long-Term Intelligence steady state rather than restarting the lifecycle. Cancellation and deletion are the only two true exits, and only deletion is irreversible.

---

## 11. Experience Validation Checklist

Mandatory before introducing any new journey, flow, or recurring experience.

1. **Does this build trust**, per the standards in Section 5 — or does it merely look impressive?
2. **Does it reduce friction**, or does it add a step that doesn't serve the person's actual question?
3. **Does it support long-term adherence** — would it still make sense to include a year from now, or is it chasing a short-term engagement spike?
4. **Does it respect user autonomy** — does the person choose this, or is it imposed/defaulted-on without a clear, easy way to decline?
5. **Can the user recover from failure within it** — is there a graceful path if something goes wrong, gets skipped, or gets ignored?
6. **Is there a clear success state** — will the person know, unambiguously, when this experience is "done" and what happened as a result?
7. **Would this still feel valuable after one year of daily use**, or does it only work as a first-time surprise?
8. **Does it optimize for time in app, streaks, or notification volume** — if yes, per this document's explicit scope, it fails regardless of any other merit.
9. **Does it require the person to remember anything about the product's shape** that Phase 0.3's Information Architecture doesn't already establish?
10. **Would removing it make the relationship feel more honest, or less?** If more honest, it shouldn't be built in the first place.

---

# Appendix A — Journey Decision Log

| Decision | Reasoning | Alternatives considered | Why rejected |
|---|---|---|---|
| No streaks or gamified daily-login mechanics anywhere in the journey | Phase 0.1 bans gamification for its own sake and optimizing for time-in-app; streaks specifically create loss-aversion-driven engagement rather than genuine adherence | A "lightweight" streak counter as a minor nice-to-have | Even a lightweight streak eventually punishes a lapse the moment it breaks — directly violating Rule 1 ("never punish absence"); there is no version of a streak that avoids this |
| Weekly Intelligence Review is recurring but not daily | Matches how meaningfully the underlying data actually changes | A daily digest | A daily digest with insufficient new signal either becomes repetitive filler (violating Phase 0.1's "every insight ties to an action") or trains the person to expect constant novelty, encouraging exactly the time-in-app optimization this document explicitly rejects |
| Re-engagement messaging scales by gap length (Section 8) rather than one generic message | A 3-day gap and a 6-month gap need fundamentally different amounts of re-establishing current state | A single uniform "welcome back" message regardless of gap length | Uniform messaging either over-explains trivial gaps (patronizing) or dangerously under-explains large ones (resuming stale assumptions without flagging them) |
| Cancellation and deletion are treated as first-class, high-trust-stakes journeys, not edge cases | Phase 0.1's "user owns their data" and trust success metric make the exit experience as strategically important as the entry experience | Treating cancellation/deletion as minimally-specified "utility" flows | A person's last experience of the product is the one they describe indefinitely afterward; under-investing here directly contradicts this document's own long-term trust and Advocacy goals |
| Goal changes preserve full history; nothing is archived or hidden | Phase 0.2's Memory module already guarantees permanent, neutral history — the experience layer must not contradict that in spirit | Archiving/hiding prior goal history when a new goal begins, "to reduce clutter" | Hiding history to reduce clutter would undermine Phase 0.2's Memory guarantee and Phase 0.1's "user owns their data" principle even if the raw data technically remained accessible elsewhere |
| The emotional arc (Section 4) terminates in "Empowered/Independent," not "Attached" | Phase 0.1 explicitly values increasing user independence over manufactured dependency | Designing the long-term emotional arc around habit-loop attachment, a common consumer-engagement pattern | Optimizing for attachment/dependency directly contradicts Phase 0.1's principle that AI should increase independence, and would put this document at odds with the phase it's built on |
| No dark patterns anywhere in subscription, cancellation, or upgrade flows, even at measurable short-term revenue cost | Phase 0.1's trust and long-term retention metrics are explicitly prioritized over any single conversion or retention trick | Standard industry retention patterns (forced multi-step cancellation, obscured cancellation paths, expiring "limited time" upgrade pressure) | These patterns optimize exactly the short-term metrics Phase 0.1 explicitly de-prioritizes (revenue as a lagging consequence, not a target) at the direct expense of trust, which Phase 0.1 prioritizes explicitly |

---

# Appendix B — First 90 Days

Deliberately gradual. Nothing below is introduced before it's earned its place — most of Phase 0.3's secondary destinations (Subscription upgrades, Integrations, Support) are almost entirely absent from this arc unless the person organically triggers them, on purpose, to avoid feature overload.

### Week 1
**Introduces:** Home, Training, Nutrition, and a first Insights framing.
**Learns:** the product asks for real constraints (equipment, restrictions, goals) and visibly respects them; the first plan already feels specific, not generic, despite admittedly low confidence.
**Relationship:** cautious trust, actively being tested against every prior fitness-app disappointment.

### Week 2
**Introduces:** a first adaptation moment (a missed session, or a Recovery Intelligence–driven change) and, with it, first real exposure to "Why Did My Plan Change?" and the Recovery Snapshot.
**Learns:** the plan actually responds to what happens, not just a fixed template printed on day one.
**Relationship:** trust starting to build specifically around responsiveness, not around any single feature's polish.

### Week 4
**Introduces:** the first Weekly Intelligence Review with genuine signal behind it; Progress's Overview begins showing early (still low-confidence, but present) trend; a possible first voluntary adjustment to automation preferences in Settings.
**Learns:** patterns are starting to emerge that the person hadn't necessarily tallied themselves.
**Relationship:** shifting from actively testing the product to starting to rely on it.

### Week 8
**Introduces:** a second BCA reading is likely complete, producing the first real body composition trend (not a single point); Prediction's first credible feasibility/trajectory forecast becomes available in Insights.
**Learns:** the product's understanding compounds — it can now say something about the person it genuinely could not have said in Week 1.
**Relationship:** growing confidence; possibly the first goal-refinement conversation, handled per Section 3's Goal Update journey.

### Week 12 (~90 days)
**Introduces:** a full quarter of history exists; automation trust has likely increased by the person's own choice (fewer explicit approvals needed for minor changes); first entries in Achievements & Milestones; a Weekly Intelligence Review that now references months, not days, of pattern.
**Learns:** this is a genuinely personalized system that has been paying attention the whole time, not a generic app with the person's name attached to it.
**Relationship:** matter-of-fact trust — the person is now entering Continuous Improvement, per Section 2.
