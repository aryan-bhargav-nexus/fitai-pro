import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai'
import { sanitizeInBodyMetrics, INBODY_METRIC_BOUNDS } from './services/bcaExtraction'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

const MODEL = 'gemini-2.5-flash'

const safetySettings = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
]

// Disable Gemini 2.5 "thinking" — much faster and cheaper for these structured tasks.
const baseConfig = (temperature: number) =>
  ({ temperature, thinkingConfig: { thinkingBudget: 0 } } as any)

// Retry transient failures (e.g. "fetch failed" network blips) before giving up.
async function withRetry<T>(fn: () => Promise<T>, retries = 2, delayMs = 900): Promise<T> {
  let lastErr: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastErr = err
      if (attempt < retries) await new Promise(r => setTimeout(r, delayMs * (attempt + 1)))
    }
  }
  throw lastErr
}

export function getFlashModel() {
  return genAI.getGenerativeModel({
    model: MODEL,
    safetySettings,
    generationConfig: baseConfig(0.3),
  })
}

// Additive, non-breaking export — used only by Vytal Individual's Phase 3
// generation (lib/individual/generation.ts). Gemini's native JSON mode
// constrains output at the model level rather than relying purely on prompt
// instructions + regex extraction (the pattern the existing Gym
// generateWorkoutPlan/generateNutritionPlan below still use, unchanged).
export function getFlashJsonModel() {
  return genAI.getGenerativeModel({
    model: MODEL,
    safetySettings,
    generationConfig: { ...baseConfig(0.4), responseMimeType: 'application/json' } as any,
  })
}

// Phase 3 (Individual) / Phase 2E.1 (Gym) — shared JSON-mode generation
// harness: call the model, parse its response, validate it, and give it ONE
// repair attempt with a specific error description before giving up. Lives
// here (not in an audience-specific generation module) because it is
// genuinely generic — it knows nothing about Individual or Gym plan shapes,
// only "call a JSON model, validate the result against a caller-supplied
// validator, retry with feedback on failure." `schema` only needs a
// `safeParse` method, so callers can pass either a real Zod schema or a
// custom validator function wrapped as `{ safeParse: myValidator }` (Gym's
// generator does the latter, to add catalog-existence checks a Zod schema
// alone can't express — see lib/gym/generation.ts).
export async function callJsonModelWithValidation<T>(
  buildPrompt: (repairNote: string) => string,
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: unknown } },
  maxAttempts = 2,
): Promise<T> {
  const model = getFlashJsonModel()
  let repairNote = ''
  let lastError: unknown = null

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const prompt = buildPrompt(repairNote)
    const result = await model.generateContent(prompt)
    const text = result.response.text()
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch (e) {
      lastError = e
      repairNote = `\n\nYour previous response was not valid JSON. Return ONLY a single valid JSON object, no markdown fences, no commentary.`
      continue
    }
    const parsed = schema.safeParse(raw)
    if (parsed.success && parsed.data) return parsed.data
    lastError = parsed.error
    repairNote = `\n\nYour previous response failed validation: ${JSON.stringify(parsed.error)}. If any field exceeded a maximum length, SHORTEN that field's content — do not rewrite the rest of the response, and do not simply restate similarly long text. Correct it and return ONLY the fixed JSON object.`
  }
  throw new Error('AI plan generation failed validation after retry: ' + String(lastError))
}

export function getVisionModel() {
  return genAI.getGenerativeModel({
    model: MODEL,
    safetySettings,
    generationConfig: baseConfig(0.1),
  })
}

// Vision extraction is a harder visual-reading task than the structured text
// tasks, so we give the model a reasoning budget (thinking ON) — this is what
// lets it reliably locate the big InBody Score, not just the tabulated metrics.
export function getExtractionModel() {
  return genAI.getGenerativeModel({
    model: MODEL,
    safetySettings,
    generationConfig: { temperature: 0.1, thinkingConfig: { thinkingBudget: 2048 } } as any,
  })
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const match = text.trim().match(/\{[\s\S]*\}/)
  if (!match) return null
  try { return JSON.parse(match[0]) } catch { return null }
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') return isNaN(v) ? null : v
  // Strip units / stray characters, e.g. "79 points", "18.2%", "1,720 kcal"
  const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  return m ? parseFloat(m[0]) : null
}

// Focused second pass: some InBody layouts render the overall score as a large
// stylised number that a single combined pass misses. Ask for ONLY the score.
async function extractScoreOnly(imageBase64: string, mimeType: string): Promise<number | null> {
  const model = getExtractionModel()
  const prompt = `Look at this InBody body composition report. Find the single overall "InBody Score" — the large prominent number, almost always out of 100, usually near the top or in a highlighted box, sometimes labelled "InBody Score", "Score", or shown with "points" / "/100". It is NOT the weight, BMI, body fat %, or PBF. Return ONLY valid JSON: {"inbody_score": number} — or {"inbody_score": null} if there is genuinely no such score on the report.`
  try {
    const result = await withRetry(() => model.generateContent([prompt, { inlineData: { data: imageBase64, mimeType } }]))
    const obj = parseJsonObject(result.response.text())
    return obj ? toNum(obj.inbody_score) : null
  } catch {
    return null
  }
}

export async function extractInBodyFromImage(imageBase64: string, mimeType: string): Promise<Record<string, number | null>> {
  const model = getExtractionModel()

  const prompt = `You are an expert at reading InBody body composition analysis reports.
Analyse this InBody report image carefully and extract the following metrics.
Return ONLY valid JSON with these exact keys (use null only if a value is truly absent from the report):
{
  "weight_kg": number,
  "smm_kg": number,
  "body_fat_percentage": number,
  "bmi": number,
  "bmr_kcal": number,
  "visceral_fat": number,
  "inbody_score": number
}
Important notes:
- "inbody_score" is the SINGLE overall score, almost always out of 100. It is usually the largest, most prominent number on the report — near the top, or inside a highlighted/boxed area, or next to the word "Score" / "InBody Score" / "points" / "/100". Do NOT confuse it with weight, BMI, PBF (body fat %), or muscle mass. Scan the whole image for it and only return null if the report truly has no overall score.
- "smm_kg" is Skeletal Muscle Mass in kg; "bmr_kcal" is the Basal Metabolic Rate in kcal.
- "body_fat_percentage" is PBF (Percent Body Fat).
- Return plain numbers only (no units, no "%", no "kg", no "points").
Do not include any text outside the JSON.`

  const result = await withRetry(() => model.generateContent([
    prompt,
    { inlineData: { data: imageBase64, mimeType } },
  ]))

  const parsed = parseJsonObject(result.response.text())
  if (!parsed) throw new Error('Could not extract JSON from Gemini response')

  const rawMetrics: Record<string, number | null> = {
    weight_kg: toNum(parsed.weight_kg),
    smm_kg: toNum(parsed.smm_kg),
    body_fat_percentage: toNum(parsed.body_fat_percentage),
    bmi: toNum(parsed.bmi),
    bmr_kcal: toNum(parsed.bmr_kcal),
    visceral_fat: toNum(parsed.visceral_fat),
    inbody_score: toNum(parsed.inbody_score),
  }

  // Never trust an extracted number merely because it parsed — an
  // implausible reading (a hallucinated/garbled extraction from a low-
  // quality photo) is nulled out here, before it can reach a stored
  // inbody_reports row or a plan-generation prompt. See
  // lib/services/bcaExtraction.ts for the bounds and rationale.
  const metrics = sanitizeInBodyMetrics(rawMetrics)

  // If the combined pass missed the score but read other metrics, retry just the score.
  if (metrics.inbody_score === null) {
    const rescored = await extractScoreOnly(imageBase64, mimeType)
    metrics.inbody_score = rescored != null && rescored >= INBODY_METRIC_BOUNDS.inbody_score.min && rescored <= INBODY_METRIC_BOUNDS.inbody_score.max
      ? rescored
      : null
  }

  return metrics
}

export async function generateTrainerAssessment(
  profile: Record<string, unknown>,
  inbody: Record<string, unknown>,
  systemPrompt?: string
): Promise<string> {
  const model = getFlashModel()

  const basePrompt = systemPrompt || `You are Vytal, an AI fitness and nutrition assistant. You are not a human and hold no professional certifications — never claim to be a certified, licensed, or experienced trainer or nutritionist, and never state any number of years of experience.
Write a clear, detailed fitness assessment for this member based on their data.
Structure it with these sections (use markdown headers):
## Fitness Status Overview
## Key Red Flags & Concerns
## Primary Focus Areas
## 3-Month Milestones
## Exercise Modifications

Be specific to their body composition data and goals. Be encouraging but realistic. Write at least 400 words. This is an AI-generated assessment — do not present yourself as a human professional, and recommend consulting a qualified professional for medical concerns.`

  const feasibilityRule = `If target_goal and goal_timeframe are specified (not "none specified"), include a "## Goal Feasibility" section that honestly and specifically judges whether that goal is realistic and safe within that timeframe, given the body composition data (body fat %, skeletal muscle mass, BMI, BMR) and training experience. If it is unrealistic or risks injury, say so clearly, explain why using their actual numbers, and propose a realistic timeline or interim milestone instead. If it is realistic, confirm it and outline the weekly pace required.`

  const userPrompt = `Member Profile:
${JSON.stringify(profile, null, 2)}

BCA Report:
${JSON.stringify(inbody, null, 2)}

${feasibilityRule}`

  const result = await withRetry(() => model.generateContent([basePrompt, userPrompt]))
  return result.response.text()
}

export async function generateWorkoutPlan(
  profile: Record<string, unknown>,
  inbody: Record<string, unknown>,
  assessment: string,
  systemPrompt?: string
): Promise<string> {
  const model = getFlashModel()

  const basePrompt = systemPrompt || `You are Vytal, an AI fitness assistant — not a certified or licensed human trainer, and you never claim credentials or years of experience.
Create a detailed, personalised weekly workout plan.
Format as JSON with this structure:
{
  "plan_name": "string",
  "overview": "string",
  "days": [
    {
      "day": "Monday",
      "focus": "string",
      "warmup": "string",
      "exercises": [
        {
          "name": "string",
          "sets": number,
          "reps": "string",
          "rest": "string",
          "cue": "string",
          "muscle_group": "string"
        }
      ],
      "cooldown": "string",
      "notes": "string"
    }
  ],
  "weekly_notes": "string",
  "progression": "string"
}
Include only the days they are available. Make exercises appropriate for their experience level and any injuries.`

  const equipmentSportRule = `EQUIPMENT — CRITICAL: Only prescribe exercises that can be performed with the member's available_equipment. If it says "standard gym assumed", you may use common gym machines and free weights; otherwise use ONLY the listed equipment (e.g. bands / dumbbells for a home setup) and never assume access to anything else.
SPORT: If a sport is specified (not "none specified"), bias the plan toward that sport's demands — e.g. basketball → explosive plyometrics, vertical-jump and agility work; running / marathon → progressive endurance, tempo and interval runs; MMA / boxing → power, conditioning and core; tennis / badminton → lateral speed and rotational power; weightlifting / strength → heavy compound progression. Respect target_goal and goal_timeframe when planning progression.
ATHLETE (academy): If a position/discipline is specified, bias drills to that role's demands. If a competition_date is specified, periodise the block to peak for that date (build → intensify → taper).`

  const tierRule = `PLAN DEPTH — the member's plan_tier is "${(profile as { plan_tier?: string }).plan_tier || 'standard'}":
- "elite": deliver the most comprehensive programme — richer per-exercise coaching cues, a mobility/recovery note in each day's "notes", detailed progression, and use the upper end of their available days.
- "pro": deliver an enhanced, more detailed plan with fuller cues and clear progression.
- "starter" or "standard": deliver a clear, effective, well-structured plan.
Never exceed the member's days_available or available equipment.`

  const previewRule = (profile as { preview?: boolean }).preview
    ? `FREE PREVIEW MODE: Generate EXACTLY 3 training days as a high-quality taster (return exactly 3 items in "days", regardless of days_available). Make them genuinely useful so the member wants the full programme.`
    : ''

  const userPrompt = `Member Profile:
${JSON.stringify(profile, null, 2)}

BCA Data:
${JSON.stringify(inbody, null, 2)}

Trainer Assessment Summary:
${assessment.substring(0, 500)}

${equipmentSportRule}

${tierRule}

${previewRule}

Generate the workout plan JSON now:`

  const result = await withRetry(() => model.generateContent([basePrompt, userPrompt]))
  const text = result.response.text().trim()
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return text
  return jsonMatch[0]
}

export async function generateNutritionPlan(
  profile: Record<string, unknown>,
  inbody: Record<string, unknown>,
  systemPrompt?: string
): Promise<string> {
  const model = getFlashModel()

  const basePrompt = systemPrompt || `You are Vytal, an AI nutrition assistant — not a certified or licensed human nutritionist or dietitian, and you never claim credentials or years of experience.
Create a detailed, personalised nutrition plan.
Format as JSON with this structure:
{
  "daily_calories": number,
  "protein_g": number,
  "carbs_g": number,
  "fats_g": number,
  "overview": "string",
  "meal_plan": [
    {
      "meal": "Breakfast",
      "time": "7:00 AM",
      "calories": number,
      "protein_g": number,
      "carbs_g": number,
      "fats_g": number,
      "foods": ["string"],
      "description": "string"
    }
  ],
  "foods_to_eat": ["string"],
  "foods_to_avoid": ["string"],
  "hydration": "string",
  "supplements": ["string"],
  "notes": "string"
}
CRITICAL — DIETARY PREFERENCE: Honour the member's dietary_preference exactly:
- vegetarian: no meat, no fish/seafood, no eggs (dairy is allowed)
- eggetarian: vegetarian plus eggs
- non_vegetarian: all foods allowed
- vegan: no animal products at all (no meat, fish, eggs, dairy, or honey)
Every meal, food item, and supplement MUST comply. Never suggest a food that violates it. If "not specified", default to vegetarian.
Base calories on their BMR and goal. Be specific and practical.`

  const dietRule = `IMPORTANT — The member's dietary preference is "${(profile as { dietary_preference?: string }).dietary_preference || 'not specified'}". Strictly follow it: vegetarian = no meat/fish/eggs (dairy ok); eggetarian = vegetarian plus eggs; vegan = no animal products at all (no dairy/eggs/honey); non_vegetarian = anything. Every food and supplement in the plan must comply.`

  const allergenRule = `ALLERGENS — CRITICAL SAFETY: The member's "allergens" field lists foods they must strictly avoid. Never include any food, ingredient, meal, or supplement that contains or may contain these allergens (watch hidden sources too). Explicitly list each flagged allergen inside "foods_to_avoid". If allergens is "none reported", disregard this rule.`

  const tierRule = `PLAN DEPTH — the member's plan_tier is "${(profile as { plan_tier?: string }).plan_tier || 'standard'}":
- "elite": most detailed — 5–6 meals, specific evidence-based supplement guidance, a recovery/hydration focus, and practical micronutrient tips in "notes".
- "pro": enhanced — 4–5 meals with useful supplement suggestions and clear guidance.
- "starter" or "standard": a clear, practical plan with 3–4 meals.
Always keep everything compliant with the dietary preference and allergens.`

  const budget = Number((profile as { diet_budget?: number }).diet_budget) || 3000
  const budgetRule = `MONTHLY FOOD BUDGET — CRITICAL: The member's monthly food budget is about ₹${budget.toLocaleString('en-IN')}. Design the ENTIRE plan (every meal and every option) to realistically fit within this monthly budget using affordable, locally-available Indian foods and cost-effective protein/staple sources. Do NOT suggest expensive or imported ingredients that would exceed the budget. Give each option a realistic "approx_cost".`

  const optionsRule = `MEAL OPTIONS — For EVERY meal in "meal_plan", you MUST provide an "options" array with exactly THREE (3) distinct, interchangeable choices — the member picks one. Each option object: { "name": "string", "foods": ["string"], "calories": number, "protein_g": number, "carbs_g": number, "fats_g": number, "approx_cost": "string e.g. ₹60" }. All 3 options for a meal should hit similar calories/macros so they are freely swappable, comply with the dietary preference and allergens, and fit the monthly budget. Still include the meal-level "meal", "time" and target "calories"/"protein_g"/"carbs_g"/"fats_g".`

  const okWithSupps = (profile as { supplements_ok?: boolean }).supplements_ok === true
  const supplementRule = okWithSupps
    ? `SUPPLEMENTS — The member is OPEN to whey protein and creatine. If they would genuinely help the member's goal, include them in "supplements" with simple dosing and timing. Keep "supplement_suggestions" as an empty array.`
    : `SUPPLEMENTS — The member does NOT want supplements and prefers a food-only plan. Leave "supplements" as an EMPTY array — do not build any supplement into the plan. HOWEVER, if you genuinely believe a specific supplement (e.g. whey protein or creatine) would meaningfully help them reach their goal, add it to a separate "supplement_suggestions" array. Each item: { "name": "string", "why": "one short sentence", "optional": true }. Make clear (in "why") these are optional and that whole-food alternatives are already in the plan. If no supplement is truly needed, leave "supplement_suggestions" empty.`

  const userPrompt = `Member Profile:
${JSON.stringify(profile, null, 2)}

BCA Data:
${JSON.stringify(inbody, null, 2)}

${dietRule}

${allergenRule}

${tierRule}

${budgetRule}

${optionsRule}

${supplementRule}

Also include a top-level "supplement_suggestions" array (empty if none). Generate the nutrition plan JSON now:`

  const result = await withRetry(() => model.generateContent([basePrompt, userPrompt]))
  const text = result.response.text().trim()
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return text
  return jsonMatch[0]
}

// Phase 3B — the ONE shared model-streaming primitive both Individual VYRA
// (for chat-shaped intents) and Gym's AI Trainer (for every message — it
// never classifies intent at all) stream conversational answers through.
// Generalizes what used to be `chatWithAI`'s internals: real Gemini token
// streaming via `sendMessageStream`, not a complete-then-reveal simulation.
// `systemPrompt` is always caller-supplied now (built via
// lib/vyra/prompt.ts::buildVyraSystemPrompt, which always includes the
// member's context) — there is no baked-in fallback system instruction here
// to accidentally diverge from what the caller intended.
export async function* streamModelText(
  systemPrompt: string,
  history: Array<{ role: string; content: string }>,
  message: string,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const model = genAI.getGenerativeModel({
    model: MODEL,
    safetySettings,
    generationConfig: baseConfig(0.7),
    systemInstruction: systemPrompt,
  })

  const chat = model.startChat({
    history: history.map(h => ({
      role: h.role === 'user' ? 'user' : 'model',
      parts: [{ text: h.content }],
    })),
  })

  const result = await withRetry(() => chat.sendMessageStream(message, signal ? { signal } : undefined))

  for await (const chunk of result.stream) {
    const text = chunk.text()
    if (text) yield text
  }
}
