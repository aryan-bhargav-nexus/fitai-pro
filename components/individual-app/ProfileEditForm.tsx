'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

type Goal = 'fat_loss' | 'muscle_gain' | 'strength' | 'fitness'
type Experience = 'beginner' | 'intermediate' | 'advanced'
type Diet = 'vegetarian' | 'vegan' | 'eggetarian' | 'non_vegetarian'
type BodyType = 'leaner' | 'athletic' | 'fuller' | 'prefer_not_to_say'

interface ProfileEditFormProps {
  initial: {
    primary_goal: Goal | null
    target_goal: string | null
    goal_timeframe: string | null
    training_experience: Experience | null
    days_available: number | null
    dietary_preference: Diet | null
    diet_budget: number | null
    supplements_ok: boolean | null
    injury_history: string | null
    height_cm: number | null
    weight_kg: number | null
    body_type: BodyType | null
    age: number | null
  }
  /** Whether a real BCA scan is already on file — see body-type note below. */
  hasBca: boolean
}

const goalOptions: { id: Goal; label: string }[] = [
  { id: 'fat_loss', label: 'Fat Loss' }, { id: 'muscle_gain', label: 'Muscle Gain' },
  { id: 'strength', label: 'Strength' }, { id: 'fitness', label: 'Fitness' },
]
const experienceOptions: { id: Experience; label: string }[] = [
  { id: 'beginner', label: 'Beginner' }, { id: 'intermediate', label: 'Intermediate' }, { id: 'advanced', label: 'Advanced' },
]
const dietOptions: { id: Diet; label: string }[] = [
  { id: 'vegetarian', label: 'Vegetarian' }, { id: 'eggetarian', label: 'Eggetarian' },
  { id: 'non_vegetarian', label: 'Non-vegetarian' }, { id: 'vegan', label: 'Vegan' },
]
const bodyTypeOptions: { id: BodyType; label: string }[] = [
  { id: 'leaner', label: 'Leaner build' }, { id: 'athletic', label: 'Athletic / muscular build' },
  { id: 'fuller', label: 'Fuller build' }, { id: 'prefer_not_to_say', label: 'Prefer not to say' },
]

const inputStyle = { background: tokens.surface, border: `1px solid ${tokens.border}`, outline: 'none', color: tokens.textPrimary } as const
const errorInputStyle = { ...inputStyle, border: `1px solid ${tokens.danger}` } as const

// Phase 2 Part 10. Reuses the exact same /api/complete-profile endpoint
// onboarding uses — no parallel write path, no divergence in validation.
// Deliberately does NOT trigger plan regeneration: editing a goal or
// constraint here updates the stored facts Vytal has about you, but your
// current plan stays exactly as it is until you choose to refresh it
// (upload a new BCA, or a future adaptive-update feature in Phase 4).
// That boundary is stated to the user after saving, not hidden.
export default function ProfileEditForm({ initial, hasBca }: ProfileEditFormProps) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [goal, setGoal] = useState(initial.primary_goal)
  const [targetGoal, setTargetGoal] = useState(initial.target_goal || '')
  const [goalTimeframe, setGoalTimeframe] = useState(initial.goal_timeframe || '')
  const [experience, setExperience] = useState(initial.training_experience)
  const [daysAvailable, setDaysAvailable] = useState(initial.days_available || 4)
  const [diet, setDiet] = useState(initial.dietary_preference)
  const [dietBudget, setDietBudget] = useState(initial.diet_budget || 3000)
  const [supplementsOk, setSupplementsOk] = useState(initial.supplements_ok)
  const [injuries, setInjuries] = useState(initial.injury_history || '')
  const [heightCm, setHeightCm] = useState(initial.height_cm ? String(initial.height_cm) : '')
  const [weightKg, setWeightKg] = useState(initial.weight_kg ? String(initial.weight_kg) : '')
  const [bodyType, setBodyType] = useState(initial.body_type)
  const [age, setAge] = useState(initial.age ? String(initial.age) : '')
  const [attempted, setAttempted] = useState(false)

  const ageNum = age ? Number(age) : null
  const ageOutOfRange = !ageNum || ageNum < 13 || ageNum > 100
  const goalInvalid = attempted && !goal
  const experienceInvalid = attempted && !experience
  const dietInvalid = attempted && !diet
  const ageInvalid = attempted && ageOutOfRange

  const save = async (e?: FormEvent) => {
    e?.preventDefault()
    setAttempted(true)
    if (!goal || !experience || !diet || ageOutOfRange) {
      toast.error('Goal, experience, diet, and a valid age are required.')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/complete-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primary_goal: goal,
          training_experience: experience,
          dietary_preference: diet,
          days_available: daysAvailable,
          age: parseInt(age),
          injury_history: injuries || null,
          target_goal: targetGoal || null,
          goal_timeframe: goalTimeframe || null,
          diet_budget: dietBudget,
          supplements_ok: supplementsOk,
          height_cm: heightCm ? parseFloat(heightCm) : null,
          weight_kg: weightKg ? parseFloat(weightKg) : null,
          body_type: bodyType,
          audience: 'individual',
        }),
      })
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: 'Could not save your changes.' }))
        toast.error(error || 'Could not save your changes.')
        setSaving(false)
        return
      }
      toast.success("Saved. Your current plan won't update automatically — refresh it anytime from Home.", { duration: 5000 })
      router.push('/individual/app/profile')
      router.refresh()
    } catch {
      toast.error('An unexpected error occurred.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Age</label>
          <input type="number" min={13} max={100} required value={age} onChange={e => setAge(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm" style={ageInvalid ? errorInputStyle : inputStyle} />
          {ageInvalid && <p className="text-[11px] mt-1" style={{ color: tokens.danger }}>Enter an age between 13 and 100.</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Height (cm)</label>
          <input type="number" min={100} max={250} value={heightCm} onChange={e => setHeightCm(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Weight (kg)</label>
          <input type="number" min={30} max={300} value={weightKg} onChange={e => setWeightKg(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Days available / week</label>
          <input type="number" min={1} max={7} value={daysAvailable} onChange={e => setDaysAvailable(Number(e.target.value))} className="w-full px-4 py-3 rounded-xl text-sm" style={inputStyle} />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Goal</label>
        <div className="flex flex-wrap gap-2">
          {goalOptions.map(o => (
            <button key={o.id} type="button" onClick={() => setGoal(o.id)}
              className="px-4 py-2 rounded-full text-xs font-medium"
              style={{ background: goal === o.id ? `${tokens.accent}26` : tokens.surface, border: `1px solid ${goal === o.id ? tokens.accent : goalInvalid ? tokens.danger : tokens.border}`, color: goal === o.id ? tokens.textPrimary : tokens.textSecondary }}>
              {o.label}
            </button>
          ))}
        </div>
        {goalInvalid && <p className="text-[11px] mt-1.5" style={{ color: tokens.danger }}>Choose a goal.</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Specific target</label>
          <input type="text" value={targetGoal} onChange={e => setTargetGoal(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Timeframe</label>
          <input type="text" value={goalTimeframe} onChange={e => setGoalTimeframe(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm" style={inputStyle} />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Training experience</label>
        <div className="flex flex-wrap gap-2">
          {experienceOptions.map(o => (
            <button key={o.id} type="button" onClick={() => setExperience(o.id)}
              className="px-4 py-2 rounded-full text-xs font-medium"
              style={{ background: experience === o.id ? `${tokens.accent}26` : tokens.surface, border: `1px solid ${experience === o.id ? tokens.accent : experienceInvalid ? tokens.danger : tokens.border}`, color: experience === o.id ? tokens.textPrimary : tokens.textSecondary }}>
              {o.label}
            </button>
          ))}
        </div>
        {experienceInvalid && <p className="text-[11px] mt-1.5" style={{ color: tokens.danger }}>Choose your training experience.</p>}
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Dietary preference</label>
        <div className="flex flex-wrap gap-2">
          {dietOptions.map(o => (
            <button key={o.id} type="button" onClick={() => setDiet(o.id)}
              className="px-4 py-2 rounded-full text-xs font-medium"
              style={{ background: diet === o.id ? `${tokens.accentSecondary}26` : tokens.surface, border: `1px solid ${diet === o.id ? tokens.accentSecondary : dietInvalid ? tokens.danger : tokens.border}`, color: diet === o.id ? tokens.textPrimary : tokens.textSecondary }}>
              {o.label}
            </button>
          ))}
        </div>
        {dietInvalid && <p className="text-[11px] mt-1.5" style={{ color: tokens.danger }}>Choose a dietary preference.</p>}
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>
          Monthly food budget: <span style={{ color: tokens.textPrimary }}>₹{dietBudget.toLocaleString('en-IN')}</span>
        </label>
        <input type="range" min={1000} max={20000} step={500} value={dietBudget} onChange={e => setDietBudget(Number(e.target.value))} className="w-full" style={{ accentColor: tokens.accentSecondary }} />
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Open to supplements?</label>
        <div className="flex gap-2">
          {[{ v: true, l: 'Yes' }, { v: false, l: 'No' }].map(o => (
            <button key={String(o.v)} type="button" onClick={() => setSupplementsOk(o.v)}
              className="px-5 py-2 rounded-xl text-sm font-medium"
              style={{ background: tokens.surface, border: `1px solid ${supplementsOk === o.v ? tokens.accent : tokens.border}`, color: supplementsOk === o.v ? tokens.textPrimary : tokens.textSecondary }}>
              {o.l}
            </button>
          ))}
        </div>
      </div>

      {!hasBca && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Self-described build</label>
          <p className="text-[11px] mb-2" style={{ color: tokens.textMuted }}>A respectful visual starting point only — never a substitute for a measured BCA.</p>
          <div className="grid grid-cols-2 gap-2">
            {bodyTypeOptions.map(o => (
              <button key={o.id} type="button" onClick={() => setBodyType(o.id)}
                className="px-4 py-2.5 rounded-xl text-xs font-medium text-left"
                style={{ background: tokens.surface, border: `1px solid ${bodyType === o.id ? tokens.accent : tokens.border}`, color: bodyType === o.id ? tokens.textPrimary : tokens.textSecondary }}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: tokens.textMuted }}>Injuries or physical limitations</label>
        <textarea value={injuries} onChange={e => setInjuries(e.target.value)} rows={3} className="w-full px-4 py-3 rounded-xl text-sm resize-none" style={inputStyle} />
      </div>

      <div className="flex gap-3 pt-2">
        <button type="button" onClick={() => router.push('/individual/app/profile')}
          className="px-6 py-3.5 rounded-xl font-semibold text-sm" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}>
          Cancel
        </button>
        <button type="submit" disabled={saving}
          className="flex-1 py-3.5 rounded-xl font-bold text-black text-sm disabled:opacity-60"
          style={{ background: '#F5F5F7' }}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
