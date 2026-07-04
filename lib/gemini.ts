import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai'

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

export function getVisionModel() {
  return genAI.getGenerativeModel({
    model: MODEL,
    safetySettings,
    generationConfig: baseConfig(0.1),
  })
}

export async function extractInBodyFromImage(imageBase64: string, mimeType: string): Promise<Record<string, number | null>> {
  const model = getVisionModel()

  const prompt = `You are an expert at reading InBody body composition analysis reports.
Analyse this InBody report image and extract the following metrics.
Return ONLY valid JSON with these exact keys (use null only if a value is truly absent):
{
  "weight_kg": number,
  "smm_kg": number,
  "body_fat_percentage": number,
  "bmi": number,
  "bmr_kcal": number,
  "visceral_fat": number,
  "inbody_score": number
}
Notes:
- "inbody_score" is the large overall score out of 100, usually near the top of the report (it may be labelled "InBody Score", "Score", or shown with "points" or "/100"). Look carefully for it before returning null.
- "smm_kg" is Skeletal Muscle Mass in kg; "bmr_kcal" is the Basal Metabolic Rate.
Do not include any text outside the JSON.`

  const result = await withRetry(() => model.generateContent([
    prompt,
    { inlineData: { data: imageBase64, mimeType } },
  ]))

  const text = result.response.text().trim()
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('Could not extract JSON from Gemini response')
  return JSON.parse(jsonMatch[0])
}

export async function generateTrainerAssessment(
  profile: Record<string, unknown>,
  inbody: Record<string, unknown>,
  systemPrompt?: string
): Promise<string> {
  const model = getFlashModel()

  const basePrompt = systemPrompt || `You are an expert certified personal trainer and nutritionist with 15 years of experience.
Write a professional, detailed trainer assessment for this member.
Structure it with these sections (use markdown headers):
## Fitness Status Overview
## Key Red Flags & Concerns
## Primary Focus Areas
## 3-Month Milestones
## Exercise Modifications

Be specific to their InBody data and goals. Be encouraging but realistic. Write at least 400 words.`

  const feasibilityRule = `If target_goal and goal_timeframe are specified (not "none specified"), include a "## Goal Feasibility" section that honestly and specifically judges whether that goal is realistic and safe within that timeframe, given the InBody data (body fat %, skeletal muscle mass, BMI, BMR) and training experience. If it is unrealistic or risks injury, say so clearly, explain why using their actual numbers, and propose a realistic timeline or interim milestone instead. If it is realistic, confirm it and outline the weekly pace required.`

  const userPrompt = `Member Profile:
${JSON.stringify(profile, null, 2)}

InBody Report:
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

  const basePrompt = systemPrompt || `You are an expert certified personal trainer.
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

  const userPrompt = `Member Profile:
${JSON.stringify(profile, null, 2)}

InBody Data:
${JSON.stringify(inbody, null, 2)}

Trainer Assessment Summary:
${assessment.substring(0, 500)}

${equipmentSportRule}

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

  const basePrompt = systemPrompt || `You are an expert certified nutritionist.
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

  const userPrompt = `Member Profile:
${JSON.stringify(profile, null, 2)}

InBody Data:
${JSON.stringify(inbody, null, 2)}

${dietRule}

${allergenRule}

Generate the nutrition plan JSON now:`

  const result = await withRetry(() => model.generateContent([basePrompt, userPrompt]))
  const text = result.response.text().trim()
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return text
  return jsonMatch[0]
}

export async function chatWithAI(
  message: string,
  memberContext: string,
  history: Array<{ role: string; content: string }>,
  systemPrompt?: string
): Promise<ReadableStream<Uint8Array>> {
  const model = genAI.getGenerativeModel({
    model: MODEL,
    safetySettings,
    generationConfig: baseConfig(0.7),
    systemInstruction: systemPrompt || `You are an elite personal AI fitness trainer for Vytal.
You have full access to this member's profile, InBody data, workout plan, and nutrition plan.
Be motivating, specific, and personalised. Reference their actual data when relevant.
Keep responses concise and actionable. Format with markdown when helpful.

Member Context:
${memberContext}`,
  })

  const chat = model.startChat({
    history: history.map(h => ({
      role: h.role === 'user' ? 'user' : 'model',
      parts: [{ text: h.content }],
    })),
  })

  const result = await withRetry(() => chat.sendMessageStream(message))

  return new ReadableStream({
    async start(controller) {
      for await (const chunk of result.stream) {
        const text = chunk.text()
        controller.enqueue(new TextEncoder().encode(text))
      }
      controller.close()
    },
  })
}
