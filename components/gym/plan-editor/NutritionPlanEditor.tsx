'use client'

import { useMemo } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface Meal {
  meal: string
  time?: string
  calories?: number
  protein_g?: number
  carbs_g?: number
  fats_g?: number
  foods?: string[]
}

interface NutritionPlan {
  daily_calories?: number
  protein_g?: number
  carbs_g?: number
  fats_g?: number
  overview?: string
  meal_plan?: Meal[]
  foods_to_avoid?: string[]
  hydration?: string
  notes?: string
}

interface NutritionPlanEditorProps {
  /** Stringified NutritionPlan JSON — the shape NutritionTab.tsx renders. */
  value: string
  onChange: (nextJson: string) => void
  context?: BrandContext
}

const emptyMeal: Meal = { meal: '', foods: [] }

function label(tokens: ReturnType<typeof resolveBrandTokens>) {
  return { className: 'block text-[11px] font-semibold uppercase tracking-wider mb-1.5', style: { color: tokens.textMuted } }
}

// Vytal V2 Milestone 3 — structured replacement for the raw JSON nutrition-
// plan textarea: daily macro targets as number fields, meals as structured
// rows with a comma-separated foods list (kept as a simple tag input rather
// than an over-engineered multi-select). Serializes back to the exact
// shape NutritionTab.tsx already parses.
export default function NutritionPlanEditor({ value, onChange, context = 'gym' }: NutritionPlanEditorProps) {
  const tokens = resolveBrandTokens(context)
  const l = label(tokens)

  const parsed = useMemo<{ plan: NutritionPlan | null; error: boolean }>(() => {
    if (!value.trim()) return { plan: {}, error: false }
    try {
      return { plan: JSON.parse(value) as NutritionPlan, error: false }
    } catch {
      return { plan: null, error: true }
    }
  }, [value])

  if (parsed.error || !parsed.plan) {
    return (
      <div className="rounded-xl p-4 text-sm" style={{ background: `${tokens.danger}0D`, border: `1px solid ${tokens.danger}33`, color: tokens.textSecondary }}>
        This plan&apos;s stored data isn&apos;t valid JSON, so it can&apos;t be opened in the structured editor. Contact support before making changes.
      </div>
    )
  }

  const plan = parsed.plan
  const meals = plan.meal_plan || []
  const update = (next: NutritionPlan) => onChange(JSON.stringify(next, null, 2))

  const updateMeal = (i: number, patch: Partial<Meal>) => {
    const next = meals.slice()
    next[i] = { ...next[i], ...patch }
    update({ ...plan, meal_plan: next })
  }
  const addMeal = () => update({ ...plan, meal_plan: [...meals, { ...emptyMeal }] })
  const removeMeal = (i: number) => update({ ...plan, meal_plan: meals.filter((_, idx) => idx !== i) })

  const numberField = (fieldKey: 'daily_calories' | 'protein_g' | 'carbs_g' | 'fats_g', text: string) => (
    <div>
      <label {...l}>{text}</label>
      <input
        type="number"
        value={plan[fieldKey] ?? ''}
        onChange={e => update({ ...plan, [fieldKey]: e.target.value ? Number(e.target.value) : undefined })}
        className="w-full text-sm rounded-xl px-3 py-2.5 outline-none font-mono"
        style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
      />
    </div>
  )

  return (
    <div className="space-y-4">
      <div>
        <label {...l}>Overview</label>
        <input
          value={plan.overview || ''}
          onChange={e => update({ ...plan, overview: e.target.value })}
          className="w-full text-sm rounded-xl px-3 py-2.5 outline-none"
          style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {numberField('daily_calories', 'Daily calories')}
        {numberField('protein_g', 'Protein (g)')}
        {numberField('carbs_g', 'Carbs (g)')}
        {numberField('fats_g', 'Fats (g)')}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: tokens.textMuted }}>Meals</div>
        {meals.map((meal, i) => (
          <div key={i} className="rounded-xl p-3" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 mb-2">
              <input value={meal.meal} onChange={e => updateMeal(i, { meal: e.target.value })} placeholder="Meal name" className="col-span-2 text-sm rounded-lg px-2.5 py-1.5 outline-none font-medium" style={{ background: tokens.background, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }} />
              <input value={meal.time || ''} onChange={e => updateMeal(i, { time: e.target.value })} placeholder="Time" className="text-xs rounded-lg px-2.5 py-1.5 outline-none" style={{ background: tokens.background, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }} />
              <input type="number" value={meal.calories ?? ''} onChange={e => updateMeal(i, { calories: e.target.value ? Number(e.target.value) : undefined })} placeholder="Kcal" className="text-xs rounded-lg px-2.5 py-1.5 outline-none font-mono" style={{ background: tokens.background, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }} />
              <input type="number" value={meal.protein_g ?? ''} onChange={e => updateMeal(i, { protein_g: e.target.value ? Number(e.target.value) : undefined })} placeholder="Protein g" className="text-xs rounded-lg px-2.5 py-1.5 outline-none font-mono" style={{ background: tokens.background, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }} />
              <button type="button" onClick={() => removeMeal(i)} className="p-1.5 rounded-lg flex items-center justify-center" style={{ color: tokens.danger }} aria-label="Remove meal"><Trash2 size={14} /></button>
            </div>
            <input
              value={(meal.foods || []).join(', ')}
              onChange={e => updateMeal(i, { foods: e.target.value.split(',').map(f => f.trim()).filter(Boolean) })}
              placeholder="Foods, comma-separated"
              className="w-full text-xs rounded-lg px-2.5 py-1.5 outline-none"
              style={{ background: tokens.background, border: `1px solid ${tokens.border}`, color: tokens.textMuted }}
            />
          </div>
        ))}
        <button type="button" onClick={addMeal} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold" style={{ border: `1px dashed ${tokens.border}`, color: tokens.textMuted }}>
          <Plus size={14} /> Add meal
        </button>
      </div>

      <div>
        <label {...l}>Hydration</label>
        <input value={plan.hydration || ''} onChange={e => update({ ...plan, hydration: e.target.value })} className="w-full text-sm rounded-xl px-3 py-2.5 outline-none" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }} />
      </div>
    </div>
  )
}
