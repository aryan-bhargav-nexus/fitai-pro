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
import type { Profile, InBodyReport, Plans } from '@/types'

interface Props {
  profile: Profile | null
  inbody: InBodyReport | null
  plans: Plans | null
  history: InBodyReport[]
  userId: string
  isFree?: boolean
}

type Tab = 'assessment' | 'workout' | 'nutrition' | 'progress'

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

export default function MemberDashboardClient({ profile, inbody, plans, history, userId, isFree = false }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('assessment')
  const router = useRouter()
  const supabase = createClient()

  const handleSignOut = async () => {
    // Clear the client session, then do a FULL navigation through the server
    // sign-out route so the auth cookies are truly cleared and middleware
    // re-evaluates. A soft router.push left the session alive.
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    window.location.href = '/auth/signout'
  }

  const firstName = profile?.name?.split(' ')[0] || 'there'

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'assessment', label: 'Assessment', icon: '📋' },
    { id: 'workout', label: 'Workout Plan', icon: '🏋️' },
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
            {profile?.role === 'super_admin' && (
              <a
                href="/admin"
                className="px-3 py-1.5 rounded-xl text-sm text-white/60 hover:text-white transition-colors"
                style={{ border: '1px solid #1a1a1a' }}
              >
                ← Admin
              </a>
            )}
            <div className="hidden md:flex flex-col items-end">
              <span className="text-white text-sm font-medium">{profile?.name}</span>
              <span
                className="text-xs px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(59,130,246,0.1)', color: '#3B82F6', border: '1px solid rgba(59,130,246,0.2)' }}
              >
                {profile?.role === 'super_admin' ? 'Super Admin' : 'Member'}
              </span>
            </div>
            <a
              href="/profile"
              className="px-3 py-1.5 rounded-xl text-sm text-white/60 hover:text-white transition-colors"
              style={{ border: '1px solid #1a1a1a' }}
            >
              Profile
            </a>
            <button
              onClick={handleSignOut}
              className="px-3 py-1.5 rounded-xl text-sm text-white/40 hover:text-white transition-colors"
              style={{ border: '1px solid #1a1a1a' }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8 flex items-start justify-between gap-4"
        >
          <div>
            <h1 className="font-syne font-black text-3xl md:text-4xl text-white mb-1">
              {getGreeting()}, {firstName} 👋
            </h1>
            <p className="text-white/40">
              {plans ? 'Your personalised plans are ready.' : 'Complete your onboarding to get your plans.'}
            </p>
          </div>
          {plans && (
            <a
              href={isFree ? '/upgrade' : '/onboard?rescan=1'}
              className="shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold text-black whitespace-nowrap"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
            >
              {isFree ? 'Subscribe to re-scan' : '+ New InBody report'}
            </a>
          )}
        </motion.div>

        {inbody && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
          >
            <MetricCard
              label="Body Fat"
              value={inbody.body_fat_percentage ? `${inbody.body_fat_percentage}%` : '—'}
              sub="Percentage"
              icon="💧"
            />
            <MetricCard
              label="Muscle Mass"
              value={inbody.smm_kg ? `${inbody.smm_kg} kg` : '—'}
              sub="Skeletal muscle"
              icon="💪"
            />
            <MetricCard
              label="BMR"
              value={inbody.bmr_kcal ? `${inbody.bmr_kcal}` : '—'}
              sub="kcal / day"
              icon="🔥"
            />
            <MetricCard
              label="InBody Score"
              value={inbody.inbody_score ? `${inbody.inbody_score}` : '—'}
              sub={inbody.inbody_score ? (inbody.inbody_score >= 80 ? '✦ Excellent' : inbody.inbody_score >= 60 ? 'Above average' : 'Keep going') : ''}
              icon="🏆"
            />
          </motion.div>
        )}

        {plans ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {isFree && (
              <div className="mb-6 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.3)' }}>
                <div>
                  <div className="text-white font-semibold">You’re on the free preview</div>
                  <div className="text-white/50 text-sm">A 3-day taster. Subscribe to unlock your full weekly plan, nutrition, assessment & monthly re-scans.</div>
                </div>
                <a href="/upgrade" className="shrink-0 px-5 py-2.5 rounded-xl text-sm font-bold text-black text-center" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Subscribe →</a>
              </div>
            )}

            <div
              className="flex gap-1 mb-6 p-1 rounded-2xl w-full md:w-auto md:inline-flex"
              style={{ background: '#111', border: '1px solid #1a1a1a' }}
            >
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200"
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

            <div>
              <MedicalDisclaimer className="mb-5" />
              {activeTab === 'assessment' && <AssessmentTab assessment={plans.trainer_assessment} />}
              {activeTab === 'workout' && <WorkoutTab workoutPlan={plans.workout_plan} isFree={isFree} />}
              {activeTab === 'nutrition' && (isFree
                ? <Paywall title="Your nutrition plan is locked" desc="Personalised, allergen-safe nutrition is part of a subscription. Upgrade to unlock your full meal plan." />
                : <NutritionTab nutritionPlan={plans.nutrition_plan} />)}
              {activeTab === 'progress' && <ProgressTab history={history} />}
            </div>
          </motion.div>
        ) : (
          <div
            className="rounded-2xl p-10 text-center"
            style={{ background: '#111', border: '1px solid #1a1a1a' }}
          >
            <div className="text-4xl mb-4">🧬</div>
            <h2 className="font-syne font-bold text-xl text-white mb-3">No plans yet</h2>
            <p className="text-white/40 mb-6">Complete your onboarding to generate your personalised plans.</p>
            <a
              href="/onboard"
              className="inline-block px-6 py-3 rounded-xl font-semibold text-black"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
            >
              Start Onboarding →
            </a>
          </div>
        )}
      </main>

      {plans && <AIChat memberId={userId} />}
    </div>
  )
}
