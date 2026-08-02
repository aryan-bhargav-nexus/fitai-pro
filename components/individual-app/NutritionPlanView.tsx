'use client'

import { useState } from 'react'
import { resolveBrandTokens } from '@/lib/design/theme'
import type { IndividualNutritionPlan, IndividualMeal, IndividualMealItem } from '@/lib/individual/planSchema'
import { VYRA_NAME } from '@/lib/individual/vyra'
import VyraTrigger from './VyraTrigger'

// Individual-only component — safe to resolve once at module scope.
const tokens = resolveBrandTokens('individual')

interface NutritionPlanViewProps {
  plan: IndividualNutritionPlan
  /** food names that are currently the result of a confirmed VYRA edit — Phase 4 Part 22. */
  vyraEditedFoods?: Set<string>
}

// Phase 3 Part 12 — built from scratch for Vytal Individual, not the Gym
// NutritionTab restyled. Deliberately practical rather than spreadsheet-like:
// one day's structure by default, with per-meal alternatives collapsed
// behind a toggle, and any day-specific constraint (Phase 3 Part 10 —
// groundwork for Phase 4's conversational editing) called out inline rather
// than buried in JSON. Phase 4 adds VYRA contextual entry points and a
// subtle "Updated with VYRA" indicator — never implying VYRA is a licensed
// dietitian (Phase 4 Part 22).
export default function NutritionPlanView({ plan, vyraEditedFoods }: NutritionPlanViewProps) {
  const defaultDay = plan.days.find(d => d.day === 'default') || plan.days[0]
  const overrideDays = plan.days.filter(d => d.day !== 'default')

  return (
    <div>
      <div className="rounded-2xl p-5 mb-6" style={{ background: `${tokens.accentSecondary}14`, border: `1px solid ${tokens.accentSecondary}55` }}>
        <div className="flex items-center justify-between gap-3 flex-wrap mb-1">
          <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: tokens.accentSecondary }}>Your target</div>
          <VyraTrigger prefill={`Explain why my current nutrition plan aligns with my goal.`} label={`Ask ${VYRA_NAME} about this plan`} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm mb-2" style={{ color: tokens.textPrimary }}>
          <span>{plan.daily_calories_target.toLocaleString('en-IN')} kcal</span>
          <span style={{ color: tokens.textMuted }}>P {plan.protein_g_target}g · C {plan.carbs_g_target}g · F {plan.fats_g_target}g</span>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>{plan.overview}</p>
        <p className="text-[11px] mt-2" style={{ color: tokens.textMuted }}>Estimated values — not lab-precise. {VYRA_NAME} is not a licensed dietitian.</p>
      </div>

      {overrideDays.length > 0 && (
        <div className="rounded-xl p-4 mb-6 text-xs" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
          <span className="font-medium" style={{ color: tokens.textSecondary }}>Day-specific notes: </span>
          <span style={{ color: tokens.textMuted }}>
            {overrideDays.map(d => `${capitalize(d.day)}${d.day_constraint_note ? ` — ${d.day_constraint_note}` : ''}`).join(' · ')}
          </span>
        </div>
      )}

      <div className="space-y-4">
        {defaultDay.meals.map((meal, i) => (
          <MealCard key={`${meal.meal}-${i}`} meal={meal} vyraEditedFoods={vyraEditedFoods} />
        ))}
      </div>

      {(plan.hydration || (plan.supplements && plan.supplements.length > 0)) && (
        <div className="grid sm:grid-cols-2 gap-4 mt-6">
          {plan.hydration && (
            <div className="rounded-xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
              <div className="text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: tokens.textMuted }}>Hydration</div>
              <p className="text-xs" style={{ color: tokens.textSecondary }}>{plan.hydration}</p>
            </div>
          )}
          {plan.supplements && plan.supplements.length > 0 && (
            <div className="rounded-xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
              <div className="text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: tokens.textMuted }}>Supplements</div>
              <ul className="text-xs space-y-0.5" style={{ color: tokens.textSecondary }}>
                {plan.supplements.map(s => <li key={s}>{s}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MealCard({ meal, vyraEditedFoods }: { meal: IndividualMeal; vyraEditedFoods?: Set<string> }) {
  const [altIndex, setAltIndex] = useState<number | null>(null)
  const activeItems = altIndex === null ? meal.items : meal.alternatives?.[altIndex] || meal.items

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: `1px solid ${tokens.border}` }}>
        <div>
          <span className="text-sm font-semibold" style={{ color: tokens.textPrimary }}>{meal.meal}</span>
          {meal.time && <span className="text-xs ml-2" style={{ color: tokens.textMuted }}>{meal.time}</span>}
        </div>
        <div className="flex items-center gap-2">
          {meal.dietary_tags.length > 0 && (
            <span className="text-[10px] uppercase tracking-wider" style={{ color: tokens.textMuted }}>{meal.dietary_tags.join(' · ')}</span>
          )}
          <VyraTrigger prefill={`Suggest a substitution for something in my ${meal.meal}.`} label={`Ask ${VYRA_NAME}`} />
        </div>
      </div>
      <div className="px-5 py-4 space-y-2">
        {activeItems.map((item, i) => <MealItemRow key={`${item.food}-${i}`} item={item} edited={vyraEditedFoods?.has(item.food)} />)}
      </div>
      {meal.alternatives && meal.alternatives.length > 0 && (
        <div className="px-5 pb-4 flex gap-2 flex-wrap">
          <button type="button" onClick={() => setAltIndex(null)}
            className="text-[11px] px-3 py-1.5 rounded-full"
            style={{ background: altIndex === null ? `${tokens.accentSecondary}26` : 'transparent', border: `1px solid ${tokens.border}`, color: altIndex === null ? tokens.textPrimary : tokens.textMuted }}>
            Original
          </button>
          {meal.alternatives.map((_, i) => (
            <button key={i} type="button" onClick={() => setAltIndex(i)}
              className="text-[11px] px-3 py-1.5 rounded-full"
              style={{ background: altIndex === i ? `${tokens.accentSecondary}26` : 'transparent', border: `1px solid ${tokens.border}`, color: altIndex === i ? tokens.textPrimary : tokens.textMuted }}>
              Alternative {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// Phase 4A Step 14B — a long food name + quantity next to the "Updated with
// VYRA" badge previously had no shrink/truncate handling and could overflow
// the row (or push the calorie/cost text off-screen) on a narrow phone.
// The food name is now the one thing that truncates; the badge and the
// calorie/cost text always render in full. Layout only — no data change.
function MealItemRow({ item, edited }: { item: IndividualMealItem; edited?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="flex items-center gap-2 min-w-0 flex-1">
        <span className="truncate" style={{ color: tokens.textSecondary }}>{item.food}{item.quantity ? ` — ${item.quantity}` : ''}</span>
        {edited && (
          <span className="shrink-0 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full" style={{ background: `${tokens.warning}1F`, color: tokens.warning }}>
            Updated with {VYRA_NAME}
          </span>
        )}
      </span>
      <span className="shrink-0 whitespace-nowrap" style={{ color: tokens.textMuted }}>
        {[item.calories != null ? `${item.calories} kcal` : null, item.approx_cost].filter(Boolean).join(' · ')}
      </span>
    </div>
  )
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
