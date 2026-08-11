'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect } from '@/lib/analytics/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { Flame, Dumbbell, Zap, type LucideIcon } from 'lucide-react'

// Vytal Individual's own onboarding — Phase 2 Part 2. A dedicated flow, not
// the Gym member wizard reused: its own copy, its own visual identity, its
// own step shape, and — the core Phase 2 requirement — BCA is genuinely
// optional (Part 4). Backend calls are the same shared, already-BCA-tolerant
// endpoints audited in Phase 2 (complete-profile / upload-inbody /
// extract-inbody / generate-plans); only the product surface is new.

type Goal = 'fat_loss' | 'muscle_gain' | 'strength' | 'fitness'
type Experience = 'beginner' | 'intermediate' | 'advanced'
type Gender = 'male' | 'female' | 'other'
type Diet = 'vegetarian' | 'vegan' | 'eggetarian' | 'non_vegetarian'
type BodyType = 'leaner' | 'athletic' | 'fuller' | 'prefer_not_to_say'

const goals: { id: Goal; icon: LucideIcon; label: string; desc: string }[] = [
  { id: 'fat_loss', icon: Flame, label: 'Fat Loss', desc: 'Burn fat, reveal muscle' },
  { id: 'muscle_gain', icon: Dumbbell, label: 'Muscle Gain', desc: 'Build lean mass' },
  { id: 'strength', icon: Dumbbell, label: 'Strength', desc: 'Get stronger' },
  { id: 'fitness', icon: Zap, label: 'Fitness', desc: 'Overall health' },
]

const experiences: { id: Experience; label: string; desc: string }[] = [
  { id: 'beginner', label: 'Beginner', desc: '0–1 years training' },
  { id: 'intermediate', label: 'Intermediate', desc: '1–3 years training' },
  { id: 'advanced', label: 'Advanced', desc: '3+ years training' },
]

const diets: { id: Diet; label: string }[] = [
  { id: 'vegetarian', label: 'Vegetarian (no meat, fish or eggs)' },
  { id: 'eggetarian', label: 'Vegetarian + eggs (eggetarian)' },
  { id: 'non_vegetarian', label: 'Non-vegetarian' },
  { id: 'vegan', label: 'Vegan (no animal products)' },
]

// Kept in sync with lib/individual/exerciseLibrary.ts's EQUIPMENT_LABEL_MAP —
// these exact labels are what Training Intelligence filters exercises by
// (Phase 3, Part 3 & 7).
const equipmentList = [
  'Bodyweight only', 'Dumbbells', 'Barbell & plates', 'Squat rack', 'Kettlebells', 'Resistance bands',
  'Pull-up bar', 'Bench', 'Cable machine', 'Selectorized machines', 'Treadmill', 'Stationary bike',
  'Rowing machine', 'Full commercial gym',
]

const allergenList = [
  'Milk', 'Eggs', 'Peanuts', 'Tree nuts', 'Soy', 'Wheat / Gluten', 'Fish', 'Shellfish',
  'Sesame', 'Mustard', 'Celery', 'Lupin', 'Molluscs', 'Sulphites',
]

// Deliberately not somatotype language (ecto/meso/endomorph) — Phase 2 Part
// 5 explicitly rejects that framing. Purely descriptive, non-clinical.
const bodyTypes: { id: BodyType; label: string }[] = [
  { id: 'leaner', label: 'Leaner build' },
  { id: 'athletic', label: 'Athletic / muscular build' },
  { id: 'fuller', label: 'Fuller build' },
  { id: 'prefer_not_to_say', label: 'Prefer not to say' },
]

const STATUS_MESSAGES = [
  'Setting up your profile...',
  'Reviewing your goals...',
  'Building your training plan...',
  'Creating your nutrition plan...',
  'Almost ready...',
]

const inputStyle = { background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' } as const

export default function IndividualOnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [generating, setGenerating] = useState(false)
  const [statusIdx, setStatusIdx] = useState(0)
  const [progress, setProgress] = useState(0)

  // Step 1 — basics & goal
  const [age, setAge] = useState('')
  const [heightCm, setHeightCm] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [goal, setGoal] = useState<Goal | null>(null)
  const [targetGoal, setTargetGoal] = useState('')
  const [goalTimeframe, setGoalTimeframe] = useState('')
  const [experience, setExperience] = useState<Experience | null>(null)
  const [daysPerWeek, setDaysPerWeek] = useState(4)
  const [sessionDuration, setSessionDuration] = useState(45)

  // Step 2 — training & nutrition
  const [equipment, setEquipment] = useState<string[]>([])
  const [diet, setDiet] = useState<Diet | null>(null)
  const [allergens, setAllergens] = useState<string[]>([])
  const [otherAllergens, setOtherAllergens] = useState('')
  const [dietBudget, setDietBudget] = useState(3000)
  const [supplementsOk, setSupplementsOk] = useState<boolean | null>(null)
  const [injuries, setInjuries] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)

  // Step 3 — BCA, optional
  const [bcaChoice, setBcaChoice] = useState<'upload' | 'skip' | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [bodyType, setBodyType] = useState<BodyType | null>(null)

  // Legacy/partial-profile guard (Phase 2 Part 14): an Individual who is
  // re-entering onboarding (e.g. after a previous incomplete session) should
  // never be blank-slated over data they already gave us.
  useEffect(() => {
    (async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/individual/login'); return }
      const { data: p } = await supabase.from('profiles').select('*').eq('user_id', user.id).eq('audience', 'individual').maybeSingle()
      if (!p) return
      if (p.primary_goal) setGoal(p.primary_goal)
      if (p.training_experience) setExperience(p.training_experience)
      if (p.days_available) setDaysPerWeek(p.days_available)
      if (p.session_duration_minutes) setSessionDuration(p.session_duration_minutes)
      if (p.age) setAge(String(p.age))
      if (p.height_cm) setHeightCm(String(p.height_cm))
      if (p.weight_kg) setWeightKg(String(p.weight_kg))
      if (p.gender) setGender(p.gender)
      if (p.dietary_preference) setDiet(p.dietary_preference)
      if (p.diet_budget) setDietBudget(p.diet_budget)
      if (p.available_equipment) setEquipment(p.available_equipment)
      if (p.allergens) setAllergens(p.allergens)
      if (p.other_allergens) setOtherAllergens(p.other_allergens)
      if (p.injury_history) setInjuries(p.injury_history)
      if (p.target_goal) setTargetGoal(p.target_goal)
      if (p.goal_timeframe) setGoalTimeframe(p.goal_timeframe)
    })()
  }, [router])

  const toggleFromList = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter(i => i !== item) : [...list, item])
  }

  const handleFile = (file: File | null) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image file.'); return }
    if (file.size > 10 * 1024 * 1024) { toast.error('Image must be under 10MB.'); return }
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = () => setImagePreview(reader.result as string)
    reader.readAsDataURL(file)
  }

  const canContinueStep1 = !!goal && !!experience && !!age
  const canContinueStep2 = !!diet
  const canFinish = bcaChoice === 'upload' ? !!imageFile : bcaChoice === 'skip'

  const startGeneration = async () => {
    if (!canFinish) {
      toast.error(bcaChoice === null ? 'Choose to upload a BCA or skip for now.' : 'Please add a BCA image, or go back and skip instead.')
      return
    }
    setGenerating(true)
    setStatusIdx(0)
    setProgress(0)
    const interval = setInterval(() => {
      setStatusIdx(prev => Math.min(prev + 1, STATUS_MESSAGES.length - 1))
      setProgress(prev => Math.min(prev + 18, 95))
    }, 4000)

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/individual/login'); return }

      let path: string | null = null
      if (bcaChoice === 'upload' && imageFile) {
        const uploadForm = new FormData()
        uploadForm.append('file', imageFile)
        uploadForm.append('memberId', user.id)
        uploadForm.append('audience', 'individual')
        const uploadRes = await fetch('/api/upload-inbody', { method: 'POST', body: uploadForm })
        if (!uploadRes.ok) {
          const { error } = await uploadRes.json()
          throw new Error(error || 'Failed to upload your BCA image')
        }
        ;({ path } = await uploadRes.json())
      }

      const profilePayload = {
        primary_goal: goal,
        training_experience: experience,
        dietary_preference: diet,
        days_available: daysPerWeek,
        age: age ? parseInt(age) : null,
        gender,
        injury_history: injuries || null,
        medical_considerations: null,
        target_goal: targetGoal || null,
        goal_timeframe: goalTimeframe || null,
        available_equipment: equipment.length ? equipment : null,
        allergens: allergens.length ? allergens : null,
        other_allergens: otherAllergens || null,
        diet_budget: dietBudget,
        supplements_ok: supplementsOk,
        height_cm: heightCm ? parseFloat(heightCm) : null,
        weight_kg: weightKg ? parseFloat(weightKg) : null,
        session_duration_minutes: sessionDuration,
        // Only meaningful (and only asked) when BCA was skipped — never
        // written alongside a real scan, so it can never masquerade as a
        // measured result (Phase 2 Part 5).
        body_type: bcaChoice === 'skip' ? bodyType : null,
        audience: 'individual' as const,
      }

      const profileRes = await fetch('/api/complete-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profilePayload),
      })
      if (!profileRes.ok) {
        let msg = 'Could not save your details'
        try { const j = await profileRes.json(); if (j?.error) msg = j.error } catch {}
        throw new Error(msg)
      }

      if (bcaChoice === 'upload' && path) {
        const extractRes = await fetch('/api/extract-inbody', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path, memberId: user.id, audience: 'individual' }),
        })
        if (!extractRes.ok) {
          let msg = 'Failed to read your BCA report. Please upload a clear photo and try again.'
          try { const j = await extractRes.json(); if (j?.error) msg = j.error } catch {}
          throw new Error(msg)
        }
      }

      const generateRes = await fetch('/api/generate-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: user.id, source: 'onboarding', audience: 'individual' }),
      })
      if (!generateRes.ok) {
        let msg = 'Failed to generate your plans'
        try { const j = await generateRes.json(); if (j?.error) msg = j.error } catch {}
        throw new Error(msg)
      }

      clearInterval(interval)
      setProgress(100)
      await new Promise(r => setTimeout(r, 800))
      toast.success('Your plans are ready!')
      router.push('/individual/app')
    } catch (err) {
      clearInterval(interval)
      setGenerating(false)
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
    }
  }

  if (generating) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6" style={{ background: INDIVIDUAL_COLORS.bg }}>
        <div className="w-full max-w-sm text-center">
          <div
            className="font-syne font-black text-2xl mb-8"
            style={{ background: INDIVIDUAL_COLORS.gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Vytal Individual
          </div>
          <LoadingSpinner size={40} />
          <p className="text-white/60 text-sm mt-6">{STATUS_MESSAGES[statusIdx]}</p>
          <div className="w-full h-1.5 rounded-full mt-6 overflow-hidden" style={{ background: INDIVIDUAL_COLORS.card }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: INDIVIDUAL_COLORS.gradient }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen px-6 py-10" style={{ background: INDIVIDUAL_COLORS.bg }}>
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-2">
          <div
            className="font-syne font-black text-xl"
            style={{ background: INDIVIDUAL_COLORS.gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Vytal Individual
          </div>
          {/* Reuses the same server-side sign-out route as the rest of the
              Individual product (app/individual/app/settings, .../profile) —
              a full navigation so cookies are actually cleared and middleware
              re-checks auth, rather than a client-only signOut() that can
              leave a stale session behind. */}
          <a
            href="/auth/signout?next=/individual/login"
            className="text-sm text-white/60 hover:text-white transition-colors py-2 px-2 -mr-2 shrink-0"
            onClick={(e) => { e.preventDefault(); trackLogoutAndRedirect('/auth/signout?next=/individual/login') }}
          >
            Sign out
          </a>
        </div>
        <div className="flex items-center gap-2 mb-8">
          {[1, 2, 3].map(s => (
            <div key={s} className="h-1 flex-1 rounded-full" style={{ background: s <= step ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder }} />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div key="s1" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Let&rsquo;s set up your intelligence</h1>
              <p className="text-white/40 text-sm mb-8">A few basics to build your first plan. This gets sharper the more Vytal learns about you.</p>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Age</label>
                  <input type="number" min={18} max={120} value={age} onChange={e => setAge(e.target.value)} placeholder="28"
                    className="w-full px-4 py-3 rounded-xl text-white text-sm" style={inputStyle} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Gender (optional)</label>
                  <select value={gender ?? ''} onChange={e => setGender((e.target.value || null) as Gender | null)}
                    className="w-full px-4 py-3 rounded-xl text-white text-sm" style={inputStyle}>
                    <option value="">Prefer not to say</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Height (cm)</label>
                  <input type="number" min={50} max={280} value={heightCm} onChange={e => setHeightCm(e.target.value)} placeholder="175"
                    className="w-full px-4 py-3 rounded-xl text-white text-sm" style={inputStyle} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Weight (kg)</label>
                  <input type="number" min={20} max={400} value={weightKg} onChange={e => setWeightKg(e.target.value)} placeholder="72"
                    className="w-full px-4 py-3 rounded-xl text-white text-sm" style={inputStyle} />
                </div>
              </div>

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Primary goal</label>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {goals.map(g => (
                  <button key={g.id} type="button" onClick={() => setGoal(g.id)}
                    className="rounded-xl p-4 text-left transition-all"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${goal === g.id ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}` }}>
                    <g.icon size={20} className="mb-1 text-white/70" aria-hidden="true" />
                    <div className="text-white text-sm font-semibold">{g.label}</div>
                    <div className="text-white/40 text-xs">{g.desc}</div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Specific target (optional)</label>
                  <input type="text" value={targetGoal} onChange={e => setTargetGoal(e.target.value)} placeholder="e.g. lose 5kg"
                    className="w-full px-4 py-3 rounded-xl text-white text-sm" style={inputStyle} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Timeframe (optional)</label>
                  <input type="text" value={goalTimeframe} onChange={e => setGoalTimeframe(e.target.value)} placeholder="e.g. 3 months"
                    className="w-full px-4 py-3 rounded-xl text-white text-sm" style={inputStyle} />
                </div>
              </div>

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Training experience</label>
              <div className="grid grid-cols-3 gap-3 mb-6">
                {experiences.map(ex => (
                  <button key={ex.id} type="button" onClick={() => setExperience(ex.id)}
                    className="rounded-xl p-3 text-center transition-all"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${experience === ex.id ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}` }}>
                    <div className="text-white text-sm font-semibold">{ex.label}</div>
                    <div className="text-white/35 text-[11px] mt-0.5">{ex.desc}</div>
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                Days available to train: <span className="text-white">{daysPerWeek}</span> / week
              </label>
              <input type="range" min={2} max={6} value={daysPerWeek} onChange={e => setDaysPerWeek(Number(e.target.value))}
                className="w-full mb-6" style={{ accentColor: INDIVIDUAL_COLORS.blue }} />

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                Typical session length: <span className="text-white">{sessionDuration} min</span>
              </label>
              <input type="range" min={20} max={90} step={5} value={sessionDuration} onChange={e => setSessionDuration(Number(e.target.value))}
                className="w-full mb-8" style={{ accentColor: INDIVIDUAL_COLORS.blue }} />

              <button type="button" disabled={!canContinueStep1} onClick={() => setStep(2)}
                className="w-full py-4 rounded-xl font-bold text-black text-base transition-all"
                style={{ background: '#F5F5F7', opacity: canContinueStep1 ? 1 : 0.4, cursor: canContinueStep1 ? 'pointer' : 'not-allowed' }}>
                Continue →
              </button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="s2" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Training &amp; nutrition</h1>
              <p className="text-white/40 text-sm mb-8">What you have access to, and how you eat.</p>

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Equipment you have access to</label>
              <div className="flex flex-wrap gap-2 mb-6">
                {equipmentList.map(item => (
                  <button key={item} type="button" onClick={() => toggleFromList(equipment, setEquipment, item)}
                    className="px-3 py-2 rounded-full text-xs font-medium transition-all"
                    style={{
                      background: equipment.includes(item) ? 'rgba(59,130,246,0.15)' : INDIVIDUAL_COLORS.card,
                      border: `1px solid ${equipment.includes(item) ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}`,
                      color: equipment.includes(item) ? '#fff' : 'rgba(255,255,255,0.6)',
                    }}>
                    {item}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Dietary preference</label>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {diets.map(d => (
                  <button key={d.id} type="button" onClick={() => setDiet(d.id)}
                    className="rounded-xl p-3 text-left text-sm transition-all"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${diet === d.id ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}`, color: diet === d.id ? '#fff' : 'rgba(255,255,255,0.6)' }}>
                    {d.label}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Allergies / food restrictions (optional)</label>
              <div className="flex flex-wrap gap-2 mb-4">
                {allergenList.map(item => (
                  <button key={item} type="button" onClick={() => toggleFromList(allergens, setAllergens, item)}
                    className="px-3 py-2 rounded-full text-xs font-medium transition-all"
                    style={{
                      background: allergens.includes(item) ? 'rgba(239,68,68,0.12)' : INDIVIDUAL_COLORS.card,
                      border: `1px solid ${allergens.includes(item) ? '#EF4444' : INDIVIDUAL_COLORS.cardBorder}`,
                      color: allergens.includes(item) ? '#fff' : 'rgba(255,255,255,0.6)',
                    }}>
                    {item}
                  </button>
                ))}
              </div>
              <input type="text" value={otherAllergens} onChange={e => setOtherAllergens(e.target.value)} placeholder="Other restrictions (optional)"
                className="w-full px-4 py-3 rounded-xl text-white text-sm mb-6" style={inputStyle} />

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                Monthly food budget: <span className="text-white">₹{dietBudget.toLocaleString('en-IN')}</span>
              </label>
              <input type="range" min={1000} max={20000} step={500} value={dietBudget} onChange={e => setDietBudget(Number(e.target.value))}
                className="w-full mb-6" style={{ accentColor: INDIVIDUAL_COLORS.emerald }} />

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Open to supplements? (optional)</label>
              <div className="flex gap-3 mb-6">
                {[{ v: true, l: 'Yes' }, { v: false, l: 'No' }].map(o => (
                  <button key={String(o.v)} type="button" onClick={() => setSupplementsOk(o.v)}
                    className="px-5 py-2.5 rounded-xl text-sm font-medium transition-all"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${supplementsOk === o.v ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}`, color: supplementsOk === o.v ? '#fff' : 'rgba(255,255,255,0.6)' }}>
                    {o.l}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Injuries or physical limitations (optional)</label>
              <textarea value={injuries} onChange={e => setInjuries(e.target.value)} rows={3} placeholder="e.g. lower back sensitivity, knee surgery in 2022..."
                className="w-full px-4 py-3 rounded-xl text-white text-sm mb-8 resize-none" style={inputStyle} />

              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(1)}
                  className="px-6 py-4 rounded-xl font-semibold text-sm" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, color: 'rgba(255,255,255,0.6)' }}>
                  ← Back
                </button>
                <button type="button" disabled={!canContinueStep2} onClick={() => setStep(3)}
                  className="flex-1 py-4 rounded-xl font-bold text-black text-base transition-all"
                  style={{ background: '#F5F5F7', opacity: canContinueStep2 ? 1 : 0.4, cursor: canContinueStep2 ? 'pointer' : 'not-allowed' }}>
                  Continue →
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="s3" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
              <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Add deeper body insights</h1>
              <p className="text-white/40 text-sm mb-8">
                A Body Composition Analysis (BCA) gives Vytal additional information about your body composition, helping improve personalization and progress tracking.
                Completely optional — Vytal works fully without one.
              </p>

              {bcaChoice === null && (
                <div className="grid gap-3 mb-6">
                  <button type="button" onClick={() => setBcaChoice('upload')}
                    className="rounded-2xl p-5 text-left transition-all" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
                    <div className="text-white font-semibold text-sm mb-1">Upload BCA</div>
                    <div className="text-white/40 text-xs">Get a more precise, evidence-backed starting point.</div>
                  </button>
                  <button type="button" onClick={() => setBcaChoice('skip')}
                    className="rounded-2xl p-5 text-left transition-all" style={{ background: 'transparent', border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
                    <div className="text-white/80 font-semibold text-sm mb-1">Skip for now</div>
                    <div className="text-white/35 text-xs">Start with your basics — you can add a BCA anytime later.</div>
                  </button>
                </div>
              )}

              {bcaChoice === 'upload' && (
                <div className="mb-6">
                  <div
                    onDragOver={e => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={e => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0] || null) }}
                    className="rounded-2xl p-8 text-center transition-all"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1.5px dashed ${dragging ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}` }}
                  >
                    {imagePreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imagePreview} alt="BCA report preview" className="max-h-64 mx-auto rounded-lg mb-3" />
                    ) : (
                      <p className="text-white/40 text-sm mb-3">Drag &amp; drop your BCA report photo, or</p>
                    )}
                    <label className="inline-block px-5 py-2.5 rounded-xl font-semibold text-black text-sm cursor-pointer" style={{ background: INDIVIDUAL_COLORS.gradient }}>
                      {imagePreview ? 'Choose a different photo' : 'Choose a photo'}
                      <input type="file" accept="image/*" className="hidden" onChange={e => handleFile(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                  <button type="button" onClick={() => { setBcaChoice(null); setImageFile(null); setImagePreview(null) }} className="text-white/30 text-xs mt-3">
                    ← Choose differently
                  </button>
                </div>
              )}

              {bcaChoice === 'skip' && (
                <div className="mb-6">
                  <p className="text-white/40 text-xs mb-3">
                    Since there&rsquo;s no scan yet, how would you describe your build? This is just a respectful visual starting point — never a substitute for a measured analysis.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {bodyTypes.map(bt => (
                      <button key={bt.id} type="button" onClick={() => setBodyType(bt.id)}
                        className="rounded-xl p-3 text-sm text-left transition-all"
                        style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${bodyType === bt.id ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}`, color: bodyType === bt.id ? '#fff' : 'rgba(255,255,255,0.6)' }}>
                        {bt.label}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => { setBcaChoice(null); setBodyType(null) }} className="text-white/30 text-xs mt-4">
                    ← Choose differently
                  </button>
                </div>
              )}

              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(2)}
                  className="px-6 py-4 rounded-xl font-semibold text-sm" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, color: 'rgba(255,255,255,0.6)' }}>
                  ← Back
                </button>
                <button type="button" disabled={!canFinish} onClick={startGeneration}
                  className="flex-1 py-4 rounded-xl font-bold text-black text-base transition-all"
                  style={{ background: '#F5F5F7', opacity: canFinish ? 1 : 0.4, cursor: canFinish ? 'pointer' : 'not-allowed' }}>
                  Generate my plan →
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
