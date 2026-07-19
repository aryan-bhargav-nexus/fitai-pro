'use client'

import { useState } from 'react'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import type { IndividualNutritionPlan, IndividualMeal, IndividualMealItem } from '@/lib/individual/planSchema'

interface NutritionPlanViewProps {
  plan: IndividualNutritionPlan
}

// Phase 3 Part 12 — built from scratch for Vytal Individual, not the Gym
// NutritionTab restyled. Deliberately practical rather than spreadsheet-like:
// one day's structure by default, with per-meal alternatives collapsed
// behind a toggle, and any day-specific constraint (Phase 3 Part 10 —
// groundwork for Phase 4's conversational editing) called out inline rather
// than buried in JSON. The `format`/schema already supports a future
// "Updated by Vytal Assistant" change-history badge per meal (Phase 4) —
// intentionally not rendered here, this component just doesn't need to
// change shape to add it later.
export default function NutritionPlanView({ plan }: NutritionPlanViewProps) {
  const defaultDay = plan.days.find(d => d.day === 'default') || plan.days[0]
  const overrideDays = plan.days.filter(d => d.day !== 'default')

  return (
    <div>
      <div className="rounded-2xl p-5 mb-6" style={{ background: 'rgba(16,185,129,0.08)', border: `1px solid ${INDIVIDUAL_COLORS.emerald}55` }}>
        <div className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: INDIVIDUAL_COLORS.emerald }}>Your target</div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-white text-sm mb-2">
          <span>{plan.daily_calories_target.toLocaleString('en-IN')} kcal</span>
          <span className="text-white/40">P {plan.protein_g_target}g · C {plan.carbs_g_target}g · F {plan.fats_g_target}g</span>
        </div>
        <p className="text-white/50 text-xs leading-relaxed">{plan.overview}</p>
        <p className="text-white/25 text-[11px] mt-2">Estimated values — not lab-precise.</p>
      </div>

      {overrideDays.length > 0 && (
        <div className="rounded-xl p-4 mb-6 text-xs" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          <span className="text-white/50 font-medium">Day-specific notes: </span>
          <span className="text-white/35">
            {overrideDays.map(d => `${capitalize(d.day)}${d.day_constraint_note ? ` — ${d.day_constraint_note}` : ''}`).join(' · ')}
          </span>
        </div>
      )}

      <div className="space-y-4">
        {defaultDay.meals.map((meal, i) => (
          <MealCard key={`${meal.meal}-${i}`} meal={meal} />
        ))}
      </div>

      {(plan.hydration || (plan.supplements && plan.supplements.length > 0)) && (
        <div className="grid sm:grid-cols-2 gap-4 mt-6">
          {plan.hydration && (
            <div className="rounded-xl p-4" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
              <div className="text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: INDIVIDUAL_COLORS.textFaint }}>Hydration</div>
              <p className="text-white/60 text-xs">{plan.hydration}</p>
            </div>
          )}
          {plan.supplements && plan.supplements.length > 0 && (
            <div className="rounded-xl p-4" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
              <div className="text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: INDIVIDUAL_COLORS.textFaint }}>Supplements</div>
              <ul className="text-white/60 text-xs space-y-0.5">
                {plan.supplements.map(s => <li key={s}>{s}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MealCard({ meal }: { meal: IndividualMeal }) {
  const [altIndex, setAltIndex] = useState<number | null>(null)
  const activeItems = altIndex === null ? meal.items : meal.alternatives?.[altIndex] || meal.items

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
      <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <div>
          <span className="text-white text-sm font-semibold">{meal.meal}</span>
          {meal.time && <span className="text-white/30 text-xs ml-2">{meal.time}</span>}
        </div>
        {meal.dietary_tags.length > 0 && (
          <span className="text-white/25 text-[10px] uppercase tracking-wider">{meal.dietary_tags.join(' · ')}</span>
        )}
      </div>
      <div className="px-5 py-4 space-y-2">
        {activeItems.map((item, i) => <MealItemRow key={`${item.food}-${i}`} item={item} />)}
      </div>
      {meal.alternatives && meal.alternatives.length > 0 && (
        <div className="px-5 pb-4 flex gap-2 flex-wrap">
          <button type="button" onClick={() => setAltIndex(null)}
            className="text-[11px] px-3 py-1.5 rounded-full"
            style={{ background: altIndex === null ? 'rgba(16,185,129,0.15)' : 'transparent', border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, color: altIndex === null ? '#fff' : 'rgba(255,255,255,0.4)' }}>
            Original
          </button>
          {meal.alternatives.map((_, i) => (
            <button key={i} type="button" onClick={() => setAltIndex(i)}
              className="text-[11px] px-3 py-1.5 rounded-full"
              style={{ background: altIndex === i ? 'rgba(16,185,129,0.15)' : 'transparent', border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, color: altIndex === i ? '#fff' : 'rgba(255,255,255,0.4)' }}>
              Alternative {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function MealItemRow({ item }: { item: IndividualMealItem }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-white/70">{item.food}{item.quantity ? ` — ${item.quantity}` : ''}</span>
      <span className="text-white/30">
        {[item.calories != null ? `${item.calories} kcal` : null, item.approx_cost].filter(Boolean).join(' · ')}
      </span>
    </div>
  )
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
