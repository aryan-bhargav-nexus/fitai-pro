'use client'

import { useEffect, useRef } from 'react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { Beef, Wheat, Droplet, Droplets, Pill, Lightbulb, Check, X, type LucideIcon } from 'lucide-react'

interface MealOption {
  name?: string
  foods?: string[]
  calories?: number
  protein_g?: number
  carbs_g?: number
  fats_g?: number
  approx_cost?: string
}

interface Meal {
  meal: string
  time?: string
  calories?: number
  protein_g?: number
  carbs_g?: number
  fats_g?: number
  foods?: string[]
  options?: MealOption[]
  description?: string
}

interface SupplementSuggestion {
  name?: string
  why?: string
  optional?: boolean
}

interface NutritionPlan {
  daily_calories?: number
  protein_g?: number
  carbs_g?: number
  fats_g?: number
  overview?: string
  meal_plan?: Meal[]
  foods_to_eat?: string[]
  foods_to_avoid?: string[]
  hydration?: string
  supplements?: string[]
  supplement_suggestions?: SupplementSuggestion[]
  notes?: string
}

interface NutritionTabProps {
  nutritionPlan: string
  /** Which product's palette to render with — defaults to 'gym', matching
   *  every existing call site except Individual's free-tier taster
   *  fallback, which now passes 'individual' explicitly. */
  context?: BrandContext
}

function CalorieRing({ calories, goal = 2200, tokens }: { calories: number; goal?: number; tokens: ReturnType<typeof resolveBrandTokens> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pct = Math.min(calories / goal, 1)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const cx = 80, cy = 80, r = 65, lineWidth = 10

    ctx.clearRect(0, 0, 160, 160)
    ctx.strokeStyle = tokens.border
    ctx.lineWidth = lineWidth
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()

    const start = -Math.PI / 2
    const end = start + Math.PI * 2 * pct
    // Brand kit CHARTS spec — no gradients; the ring is the one active blue
    // series for this card, drawn as a flat stroke rather than a two-stop
    // gradient (which previously rendered flat anyway since accent ==
    // accentSecondary, but coded misleadingly as a gradient).
    ctx.strokeStyle = tokens.accent
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(cx, cy, r, start, end)
    ctx.stroke()
  }, [pct, calories, tokens])

  return (
    <div className="relative inline-block">
      <canvas ref={canvasRef} width={160} height={160} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono font-black text-2xl" style={{ color: tokens.textPrimary }}>{calories.toLocaleString()}</span>
        <span className="text-xs" style={{ color: tokens.textMuted }}>kcal / day</span>
      </div>
    </div>
  )
}

// Macro identity colors (protein/carbs/fats) are deliberately fixed
// semantic data colors, not brand tokens — same convention as a chart
// legend: they need to stay visually distinct from the brand accent and
// consistent regardless of which product surface is rendering them.
const MACRO_COLOR = { protein: '#4ade80', carbs: '#60a5fa', fats: '#f59e0b' } as const

function MacroCard({ label, grams, color, icon: Icon, tokens }: { label: string; grams: number; color: string; icon: LucideIcon; tokens: ReturnType<typeof resolveBrandTokens> }) {
  return (
    <div
      className="flex-1 rounded-2xl p-4 text-center"
      style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
    >
      <Icon size={20} className="mx-auto mb-2" style={{ color: tokens.textMuted }} aria-hidden="true" />
      <div className="font-mono font-black text-xl" style={{ color }}>{grams}g</div>
      <div className="text-xs mt-1" style={{ color: tokens.textMuted }}>{label}</div>
    </div>
  )
}

export default function NutritionTab({ nutritionPlan, context = 'gym' }: NutritionTabProps) {
  const tokens = resolveBrandTokens(context)
  let plan: NutritionPlan | null = null
  try {
    plan = JSON.parse(nutritionPlan)
  } catch {
    return (
      <div className="rounded-2xl p-6" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        <pre className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: tokens.textSecondary }}>{nutritionPlan}</pre>
      </div>
    )
  }

  if (!plan) return null

  return (
    <div className="space-y-6">
      {(plan.daily_calories || plan.protein_g) && (
        <div
          className="rounded-2xl p-6"
          style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
        >
          <h3 className="font-syne font-bold mb-6" style={{ color: tokens.textPrimary }}>Daily Targets</h3>
          <div className="flex flex-col md:flex-row items-center gap-8">
            {plan.daily_calories && (
              <div className="flex-shrink-0">
                <CalorieRing calories={plan.daily_calories} goal={plan.daily_calories} tokens={tokens} />
              </div>
            )}
            <div className="flex gap-3 flex-1 w-full">
              {plan.protein_g !== undefined && (
                <MacroCard label="Protein" grams={plan.protein_g} color={MACRO_COLOR.protein} icon={Beef} tokens={tokens} />
              )}
              {plan.carbs_g !== undefined && (
                <MacroCard label="Carbs" grams={plan.carbs_g} color={MACRO_COLOR.carbs} icon={Wheat} tokens={tokens} />
              )}
              {plan.fats_g !== undefined && (
                <MacroCard label="Fats" grams={plan.fats_g} color={MACRO_COLOR.fats} icon={Droplet} tokens={tokens} />
              )}
            </div>
          </div>
          {plan.overview && (
            <p className="text-sm leading-relaxed mt-5 pt-5" style={{ color: tokens.textSecondary, borderTop: `1px solid ${tokens.border}` }}>
              {plan.overview}
            </p>
          )}
        </div>
      )}

      {plan.meal_plan && plan.meal_plan.length > 0 && (
        <div>
          <h3 className="font-syne font-bold mb-4" style={{ color: tokens.textPrimary }}>Daily Meal Plan</h3>
          <div className="space-y-3">
            {plan.meal_plan.map((meal, i) => (
              <div
                key={i}
                className="rounded-2xl p-5"
                style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-black"
                      style={{ background: tokens.accentGradient }}
                    >
                      {i + 1}
                    </div>
                    <div>
                      <div className="font-semibold" style={{ color: tokens.textPrimary }}>{meal.meal}</div>
                      {meal.time && <div className="text-xs" style={{ color: tokens.textMuted }}>{meal.time}</div>}
                    </div>
                  </div>
                  {meal.calories && (
                    <span className="font-mono font-bold text-sm" style={{ color: tokens.accent }}>
                      {meal.calories} kcal
                    </span>
                  )}
                </div>

                {meal.options && meal.options.length > 0 ? (
                  <div className="space-y-2">
                    <div className="text-[11px] uppercase tracking-wider" style={{ color: tokens.textMuted }}>Pick any one option</div>
                    {meal.options.map((opt, oi) => (
                      <div key={oi} className="rounded-xl p-3" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
                        <div className="flex items-center justify-between mb-1.5 gap-2">
                          <span className="text-sm font-medium" style={{ color: tokens.textSecondary }}>{opt.name || `Option ${oi + 1}`}</span>
                          <span className="flex items-center gap-2 text-xs whitespace-nowrap">
                            {opt.calories ? <span style={{ color: tokens.accent }}>{opt.calories} kcal</span> : null}
                            {opt.approx_cost ? <span style={{ color: tokens.textMuted }}>{opt.approx_cost}</span> : null}
                          </span>
                        </div>
                        {opt.foods && opt.foods.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-1.5">
                            {opt.foods.map((f, fj) => (
                              <span key={fj} className="px-2 py-0.5 rounded-full text-[11px]" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}>{f}</span>
                            ))}
                          </div>
                        )}
                        {(opt.protein_g || opt.carbs_g || opt.fats_g) && (
                          <div className="flex gap-3 text-[11px]">
                            {opt.protein_g ? <span style={{ color: MACRO_COLOR.protein }}>{opt.protein_g}g P</span> : null}
                            {opt.carbs_g ? <span style={{ color: MACRO_COLOR.carbs }}>{opt.carbs_g}g C</span> : null}
                            {opt.fats_g ? <span style={{ color: MACRO_COLOR.fats }}>{opt.fats_g}g F</span> : null}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    {meal.foods && meal.foods.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {meal.foods.map((food, j) => (
                          <span
                            key={j}
                            className="px-2.5 py-1 rounded-full text-xs"
                            style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}
                          >
                            {food}
                          </span>
                        ))}
                      </div>
                    )}
                    {(meal.protein_g || meal.carbs_g || meal.fats_g) && (
                      <div className="flex gap-4 text-xs">
                        {meal.protein_g && <span style={{ color: MACRO_COLOR.protein }}>{meal.protein_g}g protein</span>}
                        {meal.carbs_g && <span style={{ color: MACRO_COLOR.carbs }}>{meal.carbs_g}g carbs</span>}
                        {meal.fats_g && <span style={{ color: MACRO_COLOR.fats }}>{meal.fats_g}g fats</span>}
                      </div>
                    )}
                  </>
                )}

                {meal.description && (
                  <p className="text-xs mt-2 leading-relaxed" style={{ color: tokens.textMuted }}>{meal.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {plan.foods_to_eat && plan.foods_to_eat.length > 0 && (
          <div className="rounded-2xl p-5" style={{ background: tokens.surface, border: `1px solid ${tokens.success}33` }}>
            <h3 className="font-semibold mb-3 flex items-center gap-2" style={{ color: tokens.success }}>
              <Check size={16} aria-hidden="true" /> Foods to Eat
            </h3>
            <div className="space-y-1.5">
              {plan.foods_to_eat.map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm" style={{ color: tokens.textSecondary }}>
                  <span className="text-xs" style={{ color: tokens.success }}>•</span> {f}
                </div>
              ))}
            </div>
          </div>
        )}

        {plan.foods_to_avoid && plan.foods_to_avoid.length > 0 && (
          <div className="rounded-2xl p-5" style={{ background: tokens.surface, border: `1px solid ${tokens.danger}33` }}>
            <h3 className="font-semibold mb-3 flex items-center gap-2" style={{ color: tokens.danger }}>
              <X size={16} aria-hidden="true" /> Foods to Avoid
            </h3>
            <div className="space-y-1.5">
              {plan.foods_to_avoid.map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm" style={{ color: tokens.textSecondary }}>
                  <span className="text-xs" style={{ color: tokens.danger }}>•</span> {f}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {(plan.hydration || plan.supplements || plan.notes) && (
        <div className="rounded-2xl p-5" style={{ background: `${tokens.accent}0D`, border: `1px solid ${tokens.accent}26` }}>
          {plan.hydration && (
            <div className="mb-4">
              <div className="text-xs font-semibold uppercase tracking-wider mb-1 flex items-center gap-1.5" style={{ color: tokens.textPrimary }}><Droplets size={12} aria-hidden="true" /> Hydration</div>
              <p className="text-sm" style={{ color: tokens.textSecondary }}>{plan.hydration}</p>
            </div>
          )}
          {plan.supplements && plan.supplements.length > 0 && (
            <div className="mb-4">
              <div className="text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: tokens.textPrimary }}><Pill size={12} aria-hidden="true" /> Supplements</div>
              <div className="flex flex-wrap gap-2">
                {plan.supplements.map((s, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full text-xs"
                    style={{ background: `${tokens.accent}1A`, border: `1px solid ${tokens.accent}33`, color: tokens.accent }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
          {plan.notes && (
            <p className="text-xs italic" style={{ color: tokens.textMuted }}>{plan.notes}</p>
          )}
        </div>
      )}

      {plan.supplement_suggestions && plan.supplement_suggestions.length > 0 && (
        <div className="rounded-2xl p-5" style={{ background: `${tokens.warning}0D`, border: `1px solid ${tokens.warning}40` }}>
          <div className="text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: tokens.warning }}><Lightbulb size={12} aria-hidden="true" /> Optional supplement suggestions</div>
          <p className="text-xs mb-3" style={{ color: tokens.textMuted }}>You chose a food-only plan, so these aren&apos;t built in — but based on your goal they could help. Completely optional, and whole-food alternatives are already in your meals.</p>
          <div className="space-y-2">
            {plan.supplement_suggestions.map((s, i) => (
              <div key={i} className="rounded-xl p-3" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
                <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>{s.name}</div>
                {s.why && <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>{s.why}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
