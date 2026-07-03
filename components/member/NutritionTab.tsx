'use client'

import { useEffect, useRef } from 'react'

interface Meal {
  meal: string
  time?: string
  calories?: number
  protein_g?: number
  carbs_g?: number
  fats_g?: number
  foods?: string[]
  description?: string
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
  notes?: string
}

interface NutritionTabProps {
  nutritionPlan: string
}

function CalorieRing({ calories, goal = 2200 }: { calories: number; goal?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pct = Math.min(calories / goal, 1)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const cx = 80, cy = 80, r = 65, lineWidth = 10

    ctx.clearRect(0, 0, 160, 160)
    ctx.strokeStyle = '#1a1a1a'
    ctx.lineWidth = lineWidth
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()

    const start = -Math.PI / 2
    const end = start + Math.PI * 2 * pct
    const grad = ctx.createLinearGradient(0, 0, 160, 160)
    grad.addColorStop(0, '#B4FF3A')
    grad.addColorStop(1, '#34D399')
    ctx.strokeStyle = grad
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(cx, cy, r, start, end)
    ctx.stroke()
  }, [pct, calories])

  return (
    <div className="relative inline-block">
      <canvas ref={canvasRef} width={160} height={160} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono font-black text-2xl" style={{ color: '#B4FF3A' }}>{calories.toLocaleString()}</span>
        <span className="text-white/40 text-xs">kcal / day</span>
      </div>
    </div>
  )
}

function MacroCard({ label, grams, color, icon }: { label: string; grams: number; color: string; icon: string }) {
  return (
    <div
      className="flex-1 rounded-2xl p-4 text-center"
      style={{ background: '#111', border: '1px solid #1a1a1a' }}
    >
      <div className="text-xl mb-2">{icon}</div>
      <div className="font-mono font-black text-xl" style={{ color }}>{grams}g</div>
      <div className="text-white/40 text-xs mt-1">{label}</div>
    </div>
  )
}

export default function NutritionTab({ nutritionPlan }: NutritionTabProps) {
  let plan: NutritionPlan | null = null
  try {
    plan = JSON.parse(nutritionPlan)
  } catch {
    return (
      <div className="rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <pre className="text-white/60 text-sm whitespace-pre-wrap leading-relaxed">{nutritionPlan}</pre>
      </div>
    )
  }

  if (!plan) return null

  return (
    <div className="space-y-6">
      {(plan.daily_calories || plan.protein_g) && (
        <div
          className="rounded-2xl p-6"
          style={{ background: '#111', border: '1px solid #1a1a1a' }}
        >
          <h3 className="font-syne font-bold text-white mb-6">Daily Targets</h3>
          <div className="flex flex-col md:flex-row items-center gap-8">
            {plan.daily_calories && (
              <div className="flex-shrink-0">
                <CalorieRing calories={plan.daily_calories} goal={plan.daily_calories} />
              </div>
            )}
            <div className="flex gap-3 flex-1 w-full">
              {plan.protein_g !== undefined && (
                <MacroCard label="Protein" grams={plan.protein_g} color="#4ade80" icon="🥩" />
              )}
              {plan.carbs_g !== undefined && (
                <MacroCard label="Carbs" grams={plan.carbs_g} color="#60a5fa" icon="🌾" />
              )}
              {plan.fats_g !== undefined && (
                <MacroCard label="Fats" grams={plan.fats_g} color="#f59e0b" icon="🥑" />
              )}
            </div>
          </div>
          {plan.overview && (
            <p className="text-white/50 text-sm leading-relaxed mt-5 pt-5" style={{ borderTop: '1px solid #1a1a1a' }}>
              {plan.overview}
            </p>
          )}
        </div>
      )}

      {plan.meal_plan && plan.meal_plan.length > 0 && (
        <div>
          <h3 className="font-syne font-bold text-white mb-4">Daily Meal Plan</h3>
          <div className="space-y-3">
            {plan.meal_plan.map((meal, i) => (
              <div
                key={i}
                className="rounded-2xl p-5"
                style={{ background: '#111', border: '1px solid #1a1a1a' }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-black"
                      style={{ background: 'linear-gradient(135deg, #B4FF3A, #34D399)' }}
                    >
                      {i + 1}
                    </div>
                    <div>
                      <div className="font-semibold text-white">{meal.meal}</div>
                      {meal.time && <div className="text-white/30 text-xs">{meal.time}</div>}
                    </div>
                  </div>
                  {meal.calories && (
                    <span className="font-mono font-bold text-sm" style={{ color: '#B4FF3A' }}>
                      {meal.calories} kcal
                    </span>
                  )}
                </div>

                {meal.foods && meal.foods.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {meal.foods.map((food, j) => (
                      <span
                        key={j}
                        className="px-2.5 py-1 rounded-full text-xs"
                        style={{ background: '#0a0a0a', border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.6)' }}
                      >
                        {food}
                      </span>
                    ))}
                  </div>
                )}

                {(meal.protein_g || meal.carbs_g || meal.fats_g) && (
                  <div className="flex gap-4 text-xs">
                    {meal.protein_g && <span className="text-green-400">{meal.protein_g}g protein</span>}
                    {meal.carbs_g && <span className="text-blue-400">{meal.carbs_g}g carbs</span>}
                    {meal.fats_g && <span className="text-yellow-400">{meal.fats_g}g fats</span>}
                  </div>
                )}

                {meal.description && (
                  <p className="text-white/40 text-xs mt-2 leading-relaxed">{meal.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {plan.foods_to_eat && plan.foods_to_eat.length > 0 && (
          <div className="rounded-2xl p-5" style={{ background: '#111', border: '1px solid rgba(34,197,94,0.2)' }}>
            <h3 className="font-semibold text-green-400 mb-3 flex items-center gap-2">
              <span>✓</span> Foods to Eat
            </h3>
            <div className="space-y-1.5">
              {plan.foods_to_eat.map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-white/60">
                  <span className="text-green-400 text-xs">•</span> {f}
                </div>
              ))}
            </div>
          </div>
        )}

        {plan.foods_to_avoid && plan.foods_to_avoid.length > 0 && (
          <div className="rounded-2xl p-5" style={{ background: '#111', border: '1px solid rgba(239,68,68,0.2)' }}>
            <h3 className="font-semibold text-red-400 mb-3 flex items-center gap-2">
              <span>✕</span> Foods to Avoid
            </h3>
            <div className="space-y-1.5">
              {plan.foods_to_avoid.map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-white/60">
                  <span className="text-red-400 text-xs">•</span> {f}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {(plan.hydration || plan.supplements || plan.notes) && (
        <div className="rounded-2xl p-5" style={{ background: 'rgba(180,255,58,0.05)', border: '1px solid rgba(180,255,58,0.15)' }}>
          {plan.hydration && (
            <div className="mb-4">
              <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: '#B4FF3A' }}>💧 Hydration</div>
              <p className="text-white/60 text-sm">{plan.hydration}</p>
            </div>
          )}
          {plan.supplements && plan.supplements.length > 0 && (
            <div className="mb-4">
              <div className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#B4FF3A' }}>💊 Supplements</div>
              <div className="flex flex-wrap gap-2">
                {plan.supplements.map((s, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full text-xs"
                    style={{ background: 'rgba(180,255,58,0.1)', border: '1px solid rgba(180,255,58,0.2)', color: '#B4FF3A' }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
          {plan.notes && (
            <p className="text-white/40 text-xs italic">{plan.notes}</p>
          )}
        </div>
      )}
    </div>
  )
}
