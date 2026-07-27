import { z } from 'zod'
import { getFlashJsonModel } from '@/lib/gemini'
import { buildVyraSystemPrompt } from '@/lib/vyra/prompt'
import { getVyraCapabilities } from '@/lib/vyra/capabilities'
import { detectSafetyEscalation } from '@/lib/vyra/safety'
import { serializeVyraContext, type VyraContext } from './vyraContext'

// VYRA intent classification (Phase 4, Part 6). Classification itself never
// mutates anything — it only decides what KIND of thing the person is
// asking for, and (for mutation-shaped intents) extracts a structured
// target. The actual mutation, if any, happens later, after confirmation,
// entirely in application code (lib/individual/vyraMutations.ts).

export const VYRA_INTENT_TYPES = [
  'informational', 'plan_explanation', 'temporary_adjustment', 'durable_preference',
  'workout_modification', 'nutrition_modification', 'schedule_change', 'safety_escalation', 'unsupported',
] as const
export type VyraIntentType = (typeof VYRA_INTENT_TYPES)[number]

// Phase 0.5 Section 9 / Design Rule 11: Human Oversight defers categorically,
// never statistically — no volume of favorable data or model confidence is
// allowed to reason past this boundary. This keyword pre-check runs BEFORE
// the model is even asked to classify, and its result cannot be overridden
// by the model's own classification — the deterministic check wins.
//
// Phase 3A — the keyword list itself now lives in lib/vyra/safety.ts,
// shared with Gym's AI Trainer (a strict superset of what either product
// checked independently before). Re-exported here so existing imports of
// `detectSafetyEscalation` from this module keep working unchanged.
export { detectSafetyEscalation }

const INTERPRETATION_SCHEMA = z.object({
  intent: z.enum(VYRA_INTENT_TYPES),
  response_text: z.string().min(1).max(2000),
  workout_target: z.object({
    day: z.string(),
    split: z.enum(['split_a', 'split_b']),
    exercise_id: z.string(),
  }).nullable().optional(),
  nutrition_target: z.object({
    day: z.string(),
    meal: z.string(),
    target_food: z.string().nullable().optional(),
  }).nullable().optional(),
  proposed_durable_memory: z.object({
    memory_type: z.string(),
    memory_key: z.string(),
    memory_value: z.string(),
  }).nullable().optional(),
  // Present only when durable_preference is a day-specific dietary rule
  // (e.g. "no non-veg on Mondays") — triggers immediate application to the
  // active plan (Phase 4 Finalization Part 1), not just future generations.
  recurring_constraint_day: z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).nullable().optional(),
})
export type VyraInterpretation = z.infer<typeof INTERPRETATION_SCHEMA>

const INTENT_GUIDE = `Classify the person's message into exactly one intent:
- informational: a general question (e.g. "what does RIR mean?"). No target needed.
- plan_explanation: asking why their plan looks the way it does (e.g. "why am I doing Romanian deadlifts?"). No target needed.
- temporary_adjustment: a one-off, session-specific situation (e.g. "I only have 30 minutes today"). Never implies a permanent change. No target needed — just give a helpful one-time suggestion in response_text.
- durable_preference: describes something persistent about their life (e.g. "I don't eat non-veg on Mondays", "my gym doesn't have a hack squat machine" when stated as a standing fact, not a one-time gripe). Fill proposed_durable_memory. If it also implies a specific plan change, also fill workout_target or nutrition_target. If it is specifically a day-of-week dietary rule ("no X on [weekday]"), ALSO fill recurring_constraint_day with that weekday — this is what triggers updating the currently active plan immediately, not just future ones.
- workout_modification: wants to replace a specific exercise in their ACTUAL plan. Fill workout_target with the day/split/exercise_id copied EXACTLY from the plan shown in their context — never invent an exercise_id not present in their plan.
- nutrition_modification: wants to replace something in their ACTUAL nutrition plan. Fill nutrition_target with day/meal always. If they named a specific food item to swap (e.g. "replace the chicken"), also set target_food to that food's name, copied from their plan. If they want the WHOLE meal changed instead (e.g. "I don't like this breakfast", "replace my Monday dinner", "something different for lunch"), leave target_food null/absent — an absent target_food means whole-meal replacement, not an error.
- schedule_change: describes a change to which days/how often they can train (e.g. "I can't train Wednesdays anymore"). No target — this needs a full plan regeneration, not a local edit; response_text should explain that honestly.
- safety_escalation: should never be produced by you — a deterministic check already handles this before you're called. If you somehow see pain/injury/medical content, still classify it as safety_escalation and do NOT propose any exercise substitution.
- unsupported: anything you cannot safely or reasonably do.

Never fabricate an exercise_id, food, or fact not present in the provided context. If the target the person describes isn't clearly identifiable in their actual plan, use intent "unsupported" and explain in response_text that you couldn't find that in their current plan.`

export async function interpretVyraMessage(
  message: string, context: VyraContext, conversationHistory: { role: string; content: string }[],
): Promise<VyraInterpretation> {
  // Categorical deference (Phase 0.5 Section 9): checked here too, not only
  // by the caller, so this function can never be called in a way that skips
  // the safety gate — deterministic, not model-decided.
  if (detectSafetyEscalation(message)) {
    return {
      intent: 'safety_escalation',
      response_text: SAFETY_ESCALATION_RESPONSE,
    }
  }

  const model = getFlashJsonModel()
  const contextText = serializeVyraContext(context)
  const historyText = conversationHistory.slice(-6).map(h => `${h.role}: ${h.content}`).join('\n')

  // Phase 3A — identity/capabilities layer now comes from the shared
  // lib/vyra/prompt.ts foundation (core + Individual's own layer +
  // capabilities), assembled without a context section so this function can
  // keep its own existing prompt structure (context, history, message,
  // JSON-shape instruction) exactly as before.
  const identity = buildVyraSystemPrompt({ product: 'individual', capabilities: getVyraCapabilities('individual') })

  const prompt = `${identity}

${INTENT_GUIDE}

Person's context:
${contextText}

Recent conversation:
${historyText || '(none yet)'}

Person's new message: "${message}"

Return ONLY JSON matching: {"intent": one of [${VYRA_INTENT_TYPES.join(', ')}], "response_text": "your concise, plain-language reply to show the person now — for modification intents, this should explain WHAT you're proposing and WHY, briefly", "workout_target": {"day":string,"split":"split_a"|"split_b","exercise_id":string} or null, "nutrition_target": {"day":string,"meal":string,"target_food":string or null} or null, "proposed_durable_memory": {"memory_type":string,"memory_key":string,"memory_value":string} or null, "recurring_constraint_day": one of [monday, tuesday, wednesday, thursday, friday, saturday, sunday] or null}`

  const result = await model.generateContent(prompt)
  const raw = JSON.parse(result.response.text())
  const parsed = INTERPRETATION_SCHEMA.safeParse(raw)
  if (!parsed.success) {
    return { intent: 'unsupported', response_text: "I couldn't safely interpret that — could you rephrase it?" }
  }
  // Safety is categorical, not statistical (Phase 0.5, Design Rule 11): even
  // if the model somehow classifies real safety content as something else,
  // the deterministic keyword check above already returned before this
  // point for any message it flagged — this line is defense in depth only.
  return parsed.data
}

export const SAFETY_ESCALATION_RESPONSE = `I want to take that seriously rather than guess. I'm not able to diagnose what's happening or tell you it's safe to push through — sharp or unusual pain is worth having looked at by a qualified professional before continuing that movement.

For now, I'd avoid anything that reproduces this specific pain. Once you've had appropriate guidance, come back and I'm glad to help review your plan with that guidance in mind.`
