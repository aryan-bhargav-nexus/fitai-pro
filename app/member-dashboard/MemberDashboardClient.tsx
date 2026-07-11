'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import AssessmentTab from '@/components/member/AssessmentTab'
import WorkoutTab from '@/components/member/WorkoutTab'
import NutritionTab from '@/components/member/NutritionTab'
import AIChat from '@/components/member/AIChat'
import ProgressTab from '@/components/member/ProgressTab'
import MedicalDisclaimer from '@/components/ui/MedicalDisclaimer'
import RequestCheckin from '@/components/member/RequestCheckin'
import WeeklyCheckin from '@/components/member/WeeklyCheckin'
import type { Profile, InBodyReport, Plans } from '@/types'
import type { VytalScoreBreakdown } from '@/lib/services/score'
import type { BadgeRecord } from '@/lib/services/gamification'

interface Props {
  profile: Profile | null
  inbody: InBodyReport | null
  plans: Plans | null
  history: InBodyReport[]
  userId: string
  isFree?: boolean
  attendanceCount?: number
  recentDates?: string[]
  score?: VytalScoreBreakdown | null
  badges?: BadgeRecord[]
  currentStreak?: number
  longestStreak?: number
}

type Tab = 'home' | 'assessment' | 'workout' | 'nutrition' | 'progress'

function Paywall({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-2xl p-10 text-center" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
      <div className="text-3xl mb-3">🔒</div>
      <h3 className="font-syne font-bold text-xl text-white mb-2">{title}</h3>
      <p className="text-white/50 mb-6 max-w-md mx-auto">{desc}</p>
      <a href="/upgrade" className="inline-block px-6 py-3 rounded-xl font-semibold text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Subscribe to unlock →</a>
    </div>
  )
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function MetricCard({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon: string }) {
  return (
    <div
      className="rounded-2xl p-5 flex flex-col gap-1 transition-all duration-300"
      style={{ background: '#111', border: '1px solid #1a1a1a' }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = 'rgba(59,130,246,0.3)')}
      onMouseLeave={e => (e.currentTarget.style.borderColor = '#1a1a1a')}
    >
      <div className="text-xl mb-1">{icon}</div>
      <div className="font-mono font-black text-2xl" style={{ color: '#3B82F6' }}>{value}</div>
      <div className="text-white/60 text-sm font-medium">{label}</div>
      {sub && <div className="text-white/30 text-xs">{sub}</div>}
    </div>
  )
}

function VytalScoreRing({ score }: { score: number }) {
  const r = 70
  const cx = 90
  const cy = 90
  const circ = 2 * Math.PI * r
  const fill = (score / 100) * circ
  const color = score >= 80 ? '#4ade80' : score >= 60 ? '#3B82F6' : score >= 40 ? '#f59e0b' : '#f87171'

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={180} height={180} viewBox="0 0 180 180">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1a1a1a" strokeWidth={14} />
        <circle
          cx={cx} cy={cy} r={r}
          fill="none"
          stroke={color}
          strokeWidth={14}
          strokeDasharray={`${fill} ${circ}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
        <text x={cx} y={cy - 8} textAnchor="middle" fill="white" fontSize={28} fontWeight="900" fontFamily="monospace">
          {score}
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize={11}>
          Vytal Score
        </text>
      </svg>
    </div>
  )
}

export default function MemberDashboardClient({
  profile, inbody, plans, history, userId, isFree = false,
  attendanceCount = 0, recentDates = [], score = null,
  badges = [], currentStreak = 0, longestStreak = 0,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('home')
  const [checkingIn, setCheckingIn] = useState(false)
  const [checkedInToday, setCheckedInToday] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleSignOut = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    window.location.href = '/auth/signout'
  }

  const handleManualCheckIn = async () => {
    if (checkingIn || checkedInToday) return
    setCheckingIn(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { toast.error('Please sign in again'); return }
      const res = await fetch('/api/attendance/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Check-in failed')
      if (data.alreadyCheckedIn) {
        toast('Already checked in today!')
        setCheckedInToday(true)
      } else {
        toast.success('Checked in!')
        setCheckedInToday(true)
        router.refresh()
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check-in failed')
    } finally { setCheckingIn(false) }
  }

  const firstName = profile?.name?.split(' ')[0] || 'there'

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'home', label: 'Home', icon: '🏠' },
    { id: 'assessment', label: 'Assessment', icon: '📋' },
    { id: 'workout', label: 'Workout', icon: '🏋️' },
    { id: 'nutrition', label: 'Nutrition', icon: '🥗' },
    { id: 'progress', label: 'Progress', icon: '📈' },
  ]

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <header
        className="sticky top-0 z-40 px-4 md:px-6 py-4"
        style={{ borderBottom: '1px solid #1a1a1a', background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(12px)' }}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex flex-col leading-tight">
            <div
              className="font-syne font-black text-2xl"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
            >
              Vytal
            </div>
          </div>
          <div className="flex items-center gap-3">
            {profile?.role === 'super_admin' && (
              <a href="/admin" className="px-3 py-1.5 rounded-xl text-sm text-white/60 hover:text-white transition-colors" style={{ border: '1px solid #1a1a1a' }}>← Admin</a>
            )}
            <div className="hidden md:flex flex-col items-end">
              <span className="text-white text-sm font-medium">{profile?.name}</span>
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(59,130,246,0.1)', color: '#3B82F6', border: '1px solid rgba(59,130,246,0.2)' }}>
                {profile?.role === 'super_admin' ? 'Super Admin' : 'Member'}
              </span>
            </div>
            <a href="/profile" className="px-3 py-1.5 rounded-xl text-sm text-white/60 hover:text-white transition-colors" style={{ border: '1px solid #1a1a1a' }}>Profile</a>
            <button onClick={handleSignOut} className="px-3 py-1.5 rounded-xl text-sm text-white/40 hover:text-white transition-colors" style={{ border: '1px solid #1a1a1a' }}>Sign out</button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-6 py-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-syne font-black text-3xl md:text-4xl text-white mb-1">{getGreeting()}, {firstName} 👋</h1>
            <p className="text-white/40">{plans ? 'Your personalised plans are ready.' : 'Complete your onboarding to get your plans.'}</p>
          </div>
          {plans && (
            <a href={isFree ? '/upgrade' : '/onboard?rescan=1'} className="shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold text-black whitespace-nowrap" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
              {isFree ? 'Subscribe to re-scan' : '+ New InBody report'}
            </a>
          )}
        </motion.div>

        {/* Tab bar */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.05 }}>
          <div className="flex gap-1 mb-6 p-1 rounded-2xl overflow-x-auto" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex-1 min-w-0 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap"
                style={{
                  background: activeTab === tab.id ? 'linear-gradient(135deg, #3B82F6, #22D3EE)' : 'transparent',
                  color: activeTab === tab.id ? '#000' : 'rgba(255,255,255,0.5)',
                }}
              >
                <span>{tab.icon}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>
        </motion.div>

        {/* HOME TAB */}
        {activeTab === 'home' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-6">

            {/* Score + Streak row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Vytal Score ring */}
              <div className="rounded-2xl p-6 flex flex-col items-center" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                <VytalScoreRing score={score?.total ?? 0} />
                <div className="grid grid-cols-3 gap-3 w-full mt-4">
                  {[
                    { label: 'Attendance', val: score?.attendance ?? 0 },
                    { label: 'Progress', val: score?.progress ?? 0 },
                    { label: 'Check-ins', val: score?.checkins ?? 0 },
                  ].map(({ label, val }) => (
                    <div key={label} className="text-center rounded-xl p-2" style={{ background: '#0a0a0a' }}>
                      <div className="font-mono font-bold text-sm" style={{ color: '#3B82F6' }}>{val}</div>
                      <div className="text-white/30 text-xs">{label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Streak + Check-in */}
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl p-5 flex items-center gap-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                  <div className="text-5xl">🔥</div>
                  <div>
                    <div className="font-mono font-black text-4xl text-white">{currentStreak}</div>
                    <div className="text-white/40 text-sm">day streak</div>
                    <div className="text-white/20 text-xs mt-0.5">Best: {longestStreak} days</div>
                  </div>
                </div>

                <div className="rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-white/50 text-sm font-medium">This month</span>
                    <span className="font-mono font-bold text-lg" style={{ color: '#3B82F6' }}>{attendanceCount} check-ins</span>
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {Array.from({ length: 30 }, (_, i) => {
                      const d = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10)
                      const checked = recentDates.includes(d)
                      return (
                        <div
                          key={i}
                          title={d}
                          className="w-5 h-5 rounded-md"
                          style={{ background: checked ? '#3B82F6' : '#1a1a1a', flexShrink: 0 }}
                        />
                      )
                    })}
                  </div>
                  <p className="text-white/20 text-xs mt-2">Last 30 days attendance</p>
                </div>

                <button
                  onClick={handleManualCheckIn}
                  disabled={checkingIn || checkedInToday}
                  className="w-full py-4 rounded-2xl font-bold text-black text-base transition-all duration-200 flex items-center justify-center gap-2"
                  style={{
                    background: checkedInToday ? '#1a1a1a' : 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                    color: checkedInToday ? 'rgba(255,255,255,0.3)' : '#000',
                    cursor: checkedInToday ? 'not-allowed' : 'pointer',
                  }}
                >
                  {checkingIn ? (
                    <><div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />Checking in...</>
                  ) : checkedInToday ? (
                    '✓ Checked in today'
                  ) : (
                    '📍 Check In Now'
                  )}
                </button>
              </div>
            </div>

            {/* Badges */}
            <div className="rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
              <h2 className="font-syne font-bold text-white mb-4">Badges</h2>
              {badges.length === 0 ? (
                <p className="text-white/30 text-sm">No badges yet — check in to earn your first!</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {badges.map(b => (
                    <div key={b.badge_code} className="rounded-xl p-3 flex flex-col items-center gap-1.5 text-center" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                      <div className="text-3xl">{b.badges.icon_emoji}</div>
                      <div className="text-white text-xs font-semibold leading-tight">{b.badges.name}</div>
                      <div className="text-white/30 text-xs leading-tight">{b.badges.description}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* InBody quick stats */}
            {profile?.role === 'member' && <RequestCheckin />}
            {profile?.role === 'member' && <WeeklyCheckin />}

        {inbody && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard label="Body Fat" value={inbody.body_fat_percentage ? `${inbody.body_fat_percentage}%` : '—'} sub="Percentage" icon="💧" />
                <MetricCard label="Muscle Mass" value={inbody.smm_kg ? `${inbody.smm_kg} kg` : '—'} sub="Skeletal muscle" icon="💪" />
                <MetricCard label="BMR" value={inbody.bmr_kcal ? `${inbody.bmr_kcal}` : '—'} sub="kcal / day" icon="🔥" />
                <MetricCard label="InBody Score" value={inbody.inbody_score ? `${inbody.inbody_score}` : '—'} sub={inbody.inbody_score ? (inbody.inbody_score >= 80 ? '✦ Excellent' : inbody.inbody_score >= 60 ? 'Above average' : 'Keep going') : ''} icon="🏆" />
              </div>
            )}
          </motion.div>
        )}

        {/* PLANS TABS */}
        {activeTab !== 'home' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            {plans ? (
              <>
                {isFree && (
                  <div className="mb-6 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.3)' }}>
                    <div>
                      <div className="text-white font-semibold">You&apos;re on the free preview</div>
                      <div className="text-white/50 text-sm">A 3-day taster. Subscribe to unlock your full weekly plan, nutrition, assessment & monthly re-scans.</div>
                    </div>
                    <a href="/upgrade" className="shrink-0 px-5 py-2.5 rounded-xl text-sm font-bold text-black text-center" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Subscribe →</a>
                  </div>
                )}
                <div>
                  <MedicalDisclaimer className="mb-5" />
                  {activeTab === 'assessment' && <AssessmentTab assessment={plans.trainer_assessment} />}
                  {activeTab === 'workout' && <WorkoutTab workoutPlan={plans.workout_plan} isFree={isFree} />}
                  {activeTab === 'nutrition' && (isFree
                    ? <Paywall title="Your nutrition plan is locked" desc="Personalised, allergen-safe nutrition is part of a subscription. Upgrade to unlock your full meal plan." />
                    : <NutritionTab nutritionPlan={plans.nutrition_plan} />)}
                  {activeTab === 'progress' && <ProgressTab history={history} />}
                </div>
              </>
            ) : (
              <div className="rounded-2xl p-10 text-center" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                <div className="text-4xl mb-4">🧬</div>
                <h2 className="font-syne font-bold text-xl text-white mb-3">No plans yet</h2>
                <p className="text-white/40 mb-6">Complete your onboarding to generate your personalised plans.</p>
                <a href="/onboard" className="inline-block px-6 py-3 rounded-xl font-semibold text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Start Onboarding →</a>
              </div>
            )}
          </motion.div>
        )}
      </main>

      {plans && <AIChat memberId={userId} />}
    </div>
  )
}
