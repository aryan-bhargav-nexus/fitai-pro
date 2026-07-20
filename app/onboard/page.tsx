'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { getLabels } from '@/lib/audience-labels'

type Goal = 'fat_loss' | 'muscle_gain' | 'strength' | 'fitness'
type Experience = 'beginner' | 'intermediate' | 'advanced'
type Gender = 'male' | 'female' | 'other'
type Diet = 'vegetarian' | 'vegan' | 'eggetarian' | 'non_vegetarian'

const diets: { id: Diet; label: string }[] = [
  { id: 'vegetarian', label: 'Vegetarian (no meat, fish or eggs)' },
  { id: 'eggetarian', label: 'Vegetarian + eggs (eggetarian)' },
  { id: 'non_vegetarian', label: 'Non-vegetarian' },
  { id: 'vegan', label: 'Vegan (no animal products)' },
]

const goals = [
  { id: 'fat_loss' as Goal, icon: '🔥', label: 'Fat Loss', desc: 'Burn fat, reveal muscle' },
  { id: 'muscle_gain' as Goal, icon: '💪', label: 'Muscle Gain', desc: 'Build lean mass' },
  { id: 'strength' as Goal, icon: '🏋️', label: 'Strength', desc: 'Get stronger' },
  { id: 'fitness' as Goal, icon: '⚡', label: 'Fitness', desc: 'Overall health' },
]

const experiences = [
  { id: 'beginner' as Experience, label: 'Beginner', desc: '0-1 years', icon: '🌱' },
  { id: 'intermediate' as Experience, label: 'Intermediate', desc: '1-3 years', icon: '💫' },
  { id: 'advanced' as Experience, label: 'Advanced', desc: '3+ years', icon: '🔥' },
]

const sportsList = [
  'General fitness', 'Basketball', 'Football (Soccer)', 'Cricket', 'Tennis', 'Badminton',
  'Running / Marathon', 'Swimming', 'MMA / Boxing', 'Cycling', 'Weightlifting', 'CrossFit',
  'Volleyball', 'Hockey', 'Athletics / Sprinting', 'Other',
]

const equipmentList = [
  'Bodyweight only', 'Dumbbells', 'Barbell & plates', 'Kettlebells', 'Resistance bands',
  'Pull-up bar', 'Bench', 'Cable machine', 'Treadmill', 'Stationary bike', 'Rowing machine',
  'Full commercial gym',
]

const allergenList = [
  'Milk', 'Eggs', 'Peanuts', 'Tree nuts', 'Soy', 'Wheat / Gluten', 'Fish', 'Shellfish',
  'Sesame', 'Mustard', 'Celery', 'Lupin', 'Molluscs', 'Sulphites',
]

const STATUS_MESSAGES = [
  'Reading your body composition report...',
  'Analysing your body composition...',
  'Building your trainer assessment...',
  'Generating your workout plan...',
  'Creating your nutrition plan...',
  'Almost ready...',
]

export default function OnboardPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [generating, setGenerating] = useState(false)
  const [statusIdx, setStatusIdx] = useState(0)
  const [progress, setProgress] = useState(0)

  const [goal, setGoal] = useState<Goal | null>(null)
  const [experience, setExperience] = useState<Experience | null>(null)
  const [daysPerWeek, setDaysPerWeek] = useState(4)
  const [age, setAge] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)
  const [diet, setDiet] = useState<Diet | null>(null)
  const [dietBudget, setDietBudget] = useState(3000)
  const [supplementsOk, setSupplementsOk] = useState<boolean | null>(null)
  const [injuries, setInjuries] = useState('')
  const [medical, setMedical] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [_isRescan, setIsRescan] = useState(false)

  const [sport, setSport] = useState('')
  const [targetGoal, setTargetGoal] = useState('')
  const [goalTimeframe, setGoalTimeframe] = useState('')
  const [equipment, setEquipment] = useState<string[]>([])
  const [allergens, setAllergens] = useState<string[]>([])
  const [otherAllergens, setOtherAllergens] = useState('')

  // Audience-aware: read the member's audience so we show the right fields.
  const [audience, setAudience] = useState<string>('gym')
  const [position, setPosition] = useState('')
  const [teamName, setTeamName] = useState('')
  const [competitionDate, setCompetitionDate] = useState('')

  useEffect(() => {
    ;(async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: p } = await supabase.from('profiles').select('audience').eq('user_id', user.id).eq('is_primary', true).single()
      if (p?.audience) setAudience(p.audience)
    })()
  }, [])

  const toggleIn = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val])

  // Returning members ("re-assess"): prefill goals/health from their saved
  // profile and jump straight to the upload step.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('rescan') !== '1') return
    setIsRescan(true)
    ;(async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: p } = await supabase.from('profiles').select('*').eq('user_id', user.id).eq('is_primary', true).single()
      if (p) {
        if (p.primary_goal) setGoal(p.primary_goal as Goal)
        if (p.training_experience) setExperience(p.training_experience as Experience)
        if (p.days_available) setDaysPerWeek(p.days_available)
        if (p.age != null) setAge(String(p.age))
        if (p.gender) setGender(p.gender as Gender)
        if (p.dietary_preference) setDiet(p.dietary_preference as Diet)
        if (typeof p.diet_budget === 'number') setDietBudget(p.diet_budget)
        if (typeof p.supplements_ok === 'boolean') setSupplementsOk(p.supplements_ok)
        if (p.injury_history) setInjuries(p.injury_history)
        if (p.medical_considerations) setMedical(p.medical_considerations)
        if (p.sport) setSport(p.sport)
        if (p.target_goal) setTargetGoal(p.target_goal)
        if (p.goal_timeframe) setGoalTimeframe(p.goal_timeframe)
        if (Array.isArray(p.available_equipment)) setEquipment(p.available_equipment)
        if (Array.isArray(p.allergens)) setAllergens(p.allergens)
        if (p.other_allergens) setOtherAllergens(p.other_allergens)
        if (p.audience) setAudience(p.audience)
        if (p.position) setPosition(p.position)
        if (p.team_name) setTeamName(p.team_name)
        if (p.competition_date) setCompetitionDate(p.competition_date)
      }
      setStep(3)
    })()
  }, [])

  const handleImageSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file')
      return
    }
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = e => setImagePreview(e.target?.result as string)
    reader.readAsDataURL(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleImageSelect(file)
  }

  const startGeneration = async () => {
    if (!goal || !experience || !imageFile) {
      toast.error('Please complete all required fields')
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
      if (!user) { router.push('/login'); return }

      const uploadForm = new FormData()
      uploadForm.append('file', imageFile)
      uploadForm.append('memberId', user.id)
      const uploadRes = await fetch('/api/upload-inbody', { method: 'POST', body: uploadForm })
      if (!uploadRes.ok) {
        const { error } = await uploadRes.json()
        throw new Error(error || 'Failed to upload image')
      }
      const { path } = await uploadRes.json()

      // Saved server-side (POST /api/complete-profile) rather than written
      // directly to Postgres from the browser, so the save is validated,
      // authenticated against the caller's own profile only, and emits a
      // profile.completed member event + member_state update.
      const profilePayload = {
        primary_goal: goal,
        training_experience: experience,
        dietary_preference: diet,
        days_available: daysPerWeek,
        age: age ? parseInt(age) : null,
        gender,
        injury_history: injuries || null,
        medical_considerations: medical || null,
        sport: sport || null,
        target_goal: targetGoal || null,
        goal_timeframe: goalTimeframe || null,
        available_equipment: equipment.length ? equipment : null,
        allergens: allergens.length ? allergens : null,
        other_allergens: otherAllergens || null,
        position: position || null,
        team_name: teamName || null,
        competition_date: competitionDate || null,
        diet_budget: dietBudget,
        supplements_ok: supplementsOk,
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

      const extractRes = await fetch('/api/extract-inbody', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, memberId: user.id }),
      })
      if (!extractRes.ok) {
        let msg = 'Failed to read your report. Please upload a clear photo and try again.'
        try { const j = await extractRes.json(); if (j?.error) msg = j.error } catch {}
        throw new Error(msg)
      }

      const generateRes = await fetch('/api/generate-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: user.id }),
      })
      if (!generateRes.ok) {
        let msg = 'Failed to generate plans'
        try { const j = await generateRes.json(); if (j?.error) msg = j.error } catch {}
        throw new Error(msg)
      }

      clearInterval(interval)
      setProgress(100)

      await new Promise(r => setTimeout(r, 800))
      toast.success('Your plans are ready!')
      // Product-separation: `audience` (already loaded above for label
      // copy) decides the landing surface, so a newly-onboarded Individual
      // account goes straight to their own shell instead of the Gym member
      // dashboard for this first visit too — not just on subsequent logins
      // via middleware.
      router.push(audience === 'individual' ? '/individual/app' : '/member-dashboard')
    } catch (err) {
      clearInterval(interval)
      setGenerating(false)
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
    }
  }

  if (generating) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center" style={{ background: '#000' }}>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-8 max-w-md w-full px-6"
        >
          <div className="relative w-24 h-24">
            <div
              className="absolute inset-0 rounded-full"
              style={{
                border: '2px solid rgba(59,130,246,0.2)',
                animation: 'spin 3s linear infinite',
              }}
            />
            <div
              className="absolute inset-2 rounded-full"
              style={{
                border: '2px solid transparent',
                borderTopColor: '#3B82F6',
                animation: 'spin 1.5s linear infinite',
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center text-2xl">🧬</div>
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={statusIdx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4 }}
              className="text-white/80 text-lg font-medium text-center"
            >
              {STATUS_MESSAGES[statusIdx]}
            </motion.p>
          </AnimatePresence>

          <div className="w-full">
            <div className="flex justify-between text-xs text-white/30 mb-2">
              <span>Processing</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full" style={{ background: '#1a1a1a' }}>
              <motion.div
                className="h-full rounded-full"
                style={{ background: 'linear-gradient(90deg, #3B82F6, #22D3EE)' }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.8, ease: 'easeInOut' }}
              />
            </div>
          </div>

          <p className="text-white/30 text-sm text-center">
            Powered by Gemini AI · This takes about 30 seconds
          </p>
        </motion.div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#000' }}>
      <div className="sticky top-0 z-10 px-6 py-4" style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex flex-col leading-tight">
            <div
              className="font-syne font-black text-xl"
              style={{
                background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Vytal
            </div>
          </div>
          <div className="flex items-center gap-3">
            {[1, 2, 3].map(s => (
              <div
                key={s}
                className="w-8 h-1.5 rounded-full transition-all duration-300"
                style={{
                  background: s <= step ? '#3B82F6' : '#1a1a1a',
                  width: s === step ? 32 : 20,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-2xl">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.4 }}
              >
                <div className="mb-10">
                  <div className="text-sm font-semibold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>Step 1 of 3</div>
                  <h1 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">{getLabels(audience).onboardTitle}</h1>
                  <p className="text-white/40">This helps us build the perfect plan for you.</p>
                </div>

                <div className="mb-10">
                  <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Primary Goal</h2>
                  <div className="grid grid-cols-2 gap-3">
                    {goals.map(g => (
                      <button
                        key={g.id}
                        onClick={() => setGoal(g.id)}
                        className="p-5 rounded-2xl text-left transition-all duration-200"
                        style={{
                          background: goal === g.id ? 'rgba(59,130,246,0.12)' : '#111',
                          border: goal === g.id ? '1.5px solid rgba(59,130,246,0.6)' : '1.5px solid #1a1a1a',
                          boxShadow: goal === g.id ? '0 0 20px rgba(59,130,246,0.15)' : 'none',
                        }}
                      >
                        <div className="text-2xl mb-2">{g.icon}</div>
                        <div className="font-semibold text-white text-sm">{g.label}</div>
                        <div className="text-white/40 text-xs mt-1">{g.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-10">
                  <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Training Experience</h2>
                  <div className="grid grid-cols-3 gap-3">
                    {experiences.map(e => (
                      <button
                        key={e.id}
                        onClick={() => setExperience(e.id)}
                        className="p-4 rounded-2xl text-center transition-all duration-200"
                        style={{
                          background: experience === e.id ? 'rgba(59,130,246,0.12)' : '#111',
                          border: experience === e.id ? '1.5px solid rgba(59,130,246,0.6)' : '1.5px solid #1a1a1a',
                        }}
                      >
                        <div className="text-xl mb-1">{e.icon}</div>
                        <div className="font-semibold text-white text-sm">{e.label}</div>
                        <div className="text-white/30 text-xs">{e.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-10">
                  <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
                    Training Days Per Week: <span style={{ color: '#3B82F6' }}>{daysPerWeek}</span>
                  </h2>
                  <div className="px-1">
                    <input
                      type="range"
                      min="2"
                      max="6"
                      value={daysPerWeek}
                      onChange={e => setDaysPerWeek(parseInt(e.target.value))}
                      className="w-full appearance-none h-1.5 rounded-full outline-none"
                      style={{
                        background: `linear-gradient(to right, #3B82F6 ${((daysPerWeek - 2) / 4) * 100}%, #1a1a1a ${((daysPerWeek - 2) / 4) * 100}%)`,
                        accentColor: '#3B82F6',
                      }}
                    />
                    <div className="flex justify-between text-xs text-white/30 mt-2">
                      {[2,3,4,5,6].map(n => <span key={n}>{n}</span>)}
                    </div>
                  </div>
                </div>

                <div className="mb-10">
                  <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
                    Specific Sport <span className="normal-case text-white/20">(optional)</span>
                  </h2>
                  <select
                    value={sport}
                    onChange={e => setSport(e.target.value)}
                    className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                    style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                  >
                    <option value="">No specific sport</option>
                    {sportsList.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <p className="text-white/30 text-xs mt-2">We’ll tailor training to your sport — e.g. explosive plyometrics for basketball.</p>
                </div>

                {audience === 'academy' && (
                  <div className="mb-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Position / Discipline</label>
                      <input
                        type="text" value={position} onChange={e => setPosition(e.target.value)} placeholder="e.g. Point Guard"
                        className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                        style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                        onFocus={e => (e.target.style.borderColor = 'rgba(34,211,238,0.5)')}
                        onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Team / Squad</label>
                      <input
                        type="text" value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="e.g. U-19 First Team"
                        className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                        style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                        onFocus={e => (e.target.style.borderColor = 'rgba(34,211,238,0.5)')}
                        onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Key Competition / Season Date</label>
                      <input
                        type="text" value={competitionDate} onChange={e => setCompetitionDate(e.target.value)} placeholder="e.g. Nationals — 15 Sep 2026"
                        className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                        style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                        onFocus={e => (e.target.style.borderColor = 'rgba(34,211,238,0.5)')}
                        onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                      />
                      <p className="text-white/30 text-xs mt-2">Your programme will be periodised to peak for this date.</p>
                    </div>
                  </div>
                )}

                <div className="mb-10">
                  <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
                    Specific Goal &amp; Timeline <span className="normal-case text-white/20">(optional)</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={targetGoal}
                      onChange={e => setTargetGoal(e.target.value)}
                      placeholder="e.g. Run a 10K"
                      className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                      style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                      onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                      onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                    />
                    <input
                      type="text"
                      value={goalTimeframe}
                      onChange={e => setGoalTimeframe(e.target.value)}
                      placeholder="e.g. in 8 weeks"
                      className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                      style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                      onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                      onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                    />
                  </div>
                  <p className="text-white/30 text-xs mt-2">Your AI coach will tell you if this is realistic given your Body Composition Analysis (BCA) data.</p>
                </div>

                <div className="mb-10">
                  <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">
                    Equipment You Have <span className="normal-case text-white/20">(optional)</span>
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {equipmentList.map(item => {
                      const on = equipment.includes(item)
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleIn(equipment, setEquipment, item)}
                          className="px-3 py-2 rounded-full text-xs font-medium transition-all"
                          style={{
                            background: on ? 'rgba(59,130,246,0.15)' : '#111',
                            border: on ? '1px solid rgba(59,130,246,0.6)' : '1px solid #1a1a1a',
                            color: on ? '#22D3EE' : 'rgba(255,255,255,0.5)',
                          }}
                        >
                          {item}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-white/30 text-xs mt-2">Your workouts will only use the equipment you select.</p>
                </div>

                <button
                  onClick={() => {
                    if (!goal) { toast.error('Please select a goal'); return }
                    if (!experience) { toast.error('Please select your experience level'); return }
                    setStep(2)
                  }}
                  className="w-full py-4 rounded-xl font-bold text-black text-base"
                  style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.3)' }}
                >
                  Continue →
                </button>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.4 }}
              >
                <div className="mb-10">
                  <div className="text-sm font-semibold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>Step 2 of 3</div>
                  <h1 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">Health information</h1>
                  <p className="text-white/40">Helps us create a safe, personalised plan.</p>
                </div>

                <div className="space-y-6 mb-10">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Age (18+)</label>
                      <input
                        type="number"
                        min={18}
                        max={120}
                        value={age}
                        onChange={e => setAge(e.target.value)}
                        placeholder="25"
                        className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                        style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                        onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                        onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Gender</label>
                      <select
                        value={gender || ''}
                        onChange={e => setGender(e.target.value as Gender)}
                        className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                        style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                      >
                        <option value="">Select</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Dietary Preference</label>
                    <select
                      value={diet || ''}
                      onChange={e => setDiet(e.target.value as Diet)}
                      className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                      style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                    >
                      <option value="">Select your diet</option>
                      {diets.map(d => (
                        <option key={d.id} value={d.id}>{d.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Monthly Diet Budget</label>
                    <input
                      type="range"
                      min={3000}
                      max={6000}
                      step={250}
                      value={dietBudget}
                      onChange={e => setDietBudget(parseInt(e.target.value))}
                      className="w-full accent-blue-500 cursor-pointer"
                    />
                    <div className="flex justify-between items-center text-xs text-white/40 mt-1">
                      <span>₹3,000</span>
                      <span className="text-white font-semibold text-sm">₹{dietBudget.toLocaleString('en-IN')}/mo</span>
                      <span>₹6,000</span>
                    </div>
                    <p className="text-white/30 text-xs mt-2">Your meal plan will be tailored to fit roughly this monthly food budget.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Supplements</label>
                    <p className="text-white/50 text-sm mb-3">Are you okay with taking whey protein and creatine if recommended?</p>
                    <div className="flex gap-2">
                      {[{ v: true, l: 'Yes, open to it' }, { v: false, l: 'No, food only' }].map(o => {
                        const on = supplementsOk === o.v
                        return (
                          <button
                            key={String(o.v)}
                            type="button"
                            onClick={() => setSupplementsOk(o.v)}
                            className="flex-1 px-4 py-3 rounded-xl text-sm font-medium transition-all"
                            style={{
                              background: on ? 'rgba(59,130,246,0.12)' : '#111',
                              border: on ? '1px solid rgba(59,130,246,0.5)' : '1px solid #1a1a1a',
                              color: on ? '#3B82F6' : 'rgba(255,255,255,0.6)',
                            }}
                          >
                            {o.l}
                          </button>
                        )
                      })}
                    </div>
                    <p className="text-white/30 text-xs mt-2">If you say no but we think a supplement would genuinely help, we&apos;ll list it as a suggestion at the bottom of your nutrition plan instead of building it in.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">
                      Allergies <span className="normal-case text-white/20">(select any that apply)</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {allergenList.map(a => {
                        const on = allergens.includes(a)
                        return (
                          <button
                            key={a}
                            type="button"
                            onClick={() => toggleIn(allergens, setAllergens, a)}
                            className="px-3 py-2 rounded-full text-xs font-medium transition-all"
                            style={{
                              background: on ? 'rgba(239,68,68,0.12)' : '#111',
                              border: on ? '1px solid rgba(239,68,68,0.5)' : '1px solid #1a1a1a',
                              color: on ? '#f87171' : 'rgba(255,255,255,0.5)',
                            }}
                          >
                            {a}
                          </button>
                        )
                      })}
                    </div>
                    <input
                      type="text"
                      value={otherAllergens}
                      onChange={e => setOtherAllergens(e.target.value)}
                      placeholder="Other / rare allergies (comma separated)"
                      className="w-full mt-3 px-4 py-3.5 rounded-xl text-white text-sm"
                      style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                      onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                      onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                    />
                    <p className="text-white/30 text-xs mt-2">Your nutrition plan will strictly avoid everything you flag here.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                      Injury History <span className="normal-case text-white/20">(optional)</span>
                    </label>
                    <textarea
                      value={injuries}
                      onChange={e => setInjuries(e.target.value)}
                      rows={3}
                      placeholder="e.g. Lower back pain, left knee injury..."
                      className="w-full px-4 py-3.5 rounded-xl text-white text-sm resize-none"
                      style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                      onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                      onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                      Medical Considerations <span className="normal-case text-white/20">(optional)</span>
                    </label>
                    <textarea
                      value={medical}
                      onChange={e => setMedical(e.target.value)}
                      rows={3}
                      placeholder="e.g. High blood pressure, diabetes, heart condition..."
                      className="w-full px-4 py-3.5 rounded-xl text-white text-sm resize-none"
                      style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                      onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                      onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setStep(1)}
                    className="flex-1 py-4 rounded-xl font-bold text-white text-base transition-all"
                    style={{ background: '#111', border: '1px solid #1a1a1a' }}
                  >
                    ← Back
                  </button>
                  <button
                    onClick={() => {
                      const ageNum = parseInt(age)
                      if (!age || Number.isNaN(ageNum)) { toast.error('Please enter your age'); return }
                      if (ageNum < 18) { toast.error('You must be 18 or older to use Vytal.'); return }
                      if (ageNum > 120) { toast.error('Please enter a valid age'); return }
                      if (!diet) { toast.error('Please select your dietary preference'); return }
                      setStep(3)
                    }}
                    className="flex-[2] py-4 rounded-xl font-bold text-black text-base"
                    style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.3)' }}
                  >
                    Continue →
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.4 }}
              >
                <div className="mb-10">
                  <div className="text-sm font-semibold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>Step 3 of 3</div>
                  <h1 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">Upload your Body Composition Report</h1>
                  <p className="text-white/40">Take a photo of your body composition report (e.g. an InBody printout). Our AI will read every metric.</p>
                </div>

                <div className="mb-8">
                  <label
                    className="relative block w-full rounded-2xl overflow-hidden cursor-pointer transition-all duration-300"
                    onDragOver={e => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    style={{
                      border: `2px dashed ${dragging ? '#3B82F6' : imagePreview ? 'rgba(59,130,246,0.6)' : 'rgba(59,130,246,0.25)'}`,
                      background: dragging ? 'rgba(59,130,246,0.05)' : 'rgba(17,17,17,0.8)',
                      minHeight: 260,
                    }}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleImageSelect(f) }}
                    />

                    {imagePreview ? (
                      <div className="relative">
                        <img src={imagePreview} alt="Body composition report" className="w-full max-h-64 object-contain p-4" />
                        <div className="absolute top-3 right-3 px-2 py-1 rounded-full text-xs font-semibold text-black" style={{ background: '#3B82F6' }}>
                          ✓ Ready
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                        <div className="text-5xl mb-4">📸</div>
                        <p className="text-white/70 font-semibold mb-2">Drag & drop or click to upload</p>
                        <p className="text-white/30 text-sm">JPG, PNG, HEIC — any body composition report photo (e.g. InBody)</p>
                        <div
                          className="mt-6 px-6 py-2.5 rounded-full text-sm font-semibold"
                          style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)', color: '#3B82F6' }}
                        >
                          Choose Photo
                        </div>
                      </div>
                    )}
                  </label>

                  {imagePreview && (
                    <button
                      onClick={() => { setImageFile(null); setImagePreview(null) }}
                      className="mt-3 text-white/30 text-sm hover:text-white/60 transition-colors"
                    >
                      Remove and upload a different photo
                    </button>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setStep(2)}
                    className="flex-1 py-4 rounded-xl font-bold text-white text-base"
                    style={{ background: '#111', border: '1px solid #1a1a1a' }}
                  >
                    ← Back
                  </button>
                  <button
                    onClick={startGeneration}
                    disabled={!imageFile}
                    className="flex-[2] py-4 rounded-xl font-bold text-black text-base transition-all duration-300"
                    style={{
                      background: imageFile ? 'linear-gradient(135deg, #3B82F6, #22D3EE)' : 'rgba(59,130,246,0.3)',
                      boxShadow: imageFile ? '0 0 40px rgba(59,130,246,0.5)' : 'none',
                    }}
                  >
                    ✦ Generate My Plans
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
