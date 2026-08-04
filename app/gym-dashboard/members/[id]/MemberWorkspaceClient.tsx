'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import GymShell from '@/components/gym/GymShell'
import { Tabs } from '@/components/ui/Tabs'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import DropdownMenu from '@/components/ui/DropdownMenu'
import AssessmentTab from '@/components/member/AssessmentTab'
import WorkoutTab from '@/components/member/WorkoutTab'
import NutritionTab from '@/components/member/NutritionTab'
import ProgressTab from '@/components/member/ProgressTab'
import AttendanceHeatmap from '@/components/member/AttendanceHeatmap'
import MemberStreakBadge from '@/components/gym/MemberStreakBadge'
import MemberCheckinHistory from '@/components/gym/MemberCheckinHistory'
import MemberTimeline from '@/components/gym/MemberTimeline'
import WorkoutPlanEditor from '@/components/gym/plan-editor/WorkoutPlanEditor'
import NutritionPlanEditor from '@/components/gym/plan-editor/NutritionPlanEditor'
import AssessmentEditor from '@/components/gym/plan-editor/AssessmentEditor'
import { resolveBrandTokens } from '@/lib/design/theme'
import { getLabels } from '@/lib/audience-labels'
import type { InBodyReport } from '@/types'

const goalLabels: Record<string, string> = {
  fat_loss: '🔥 Fat Loss',
  muscle_gain: '💪 Muscle Gain',
  strength: '🏋️ Strength',
  fitness: '⚡ Fitness',
}

const expLabels: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

const sourceLabels: Record<string, string> = {
  ai_generation: 'AI Generated',
  gym_owner: 'Owner Edit',
  trainer: 'Trainer Edit',
  super_admin: 'Admin Edit',
  ai_recommendation: 'AI Recommendation',
}

interface MemberRow {
  id: string
  name: string
  email: string
  primary_goal: string | null
  training_experience: string | null
  created_at: string
  assigned_trainer_id: string | null
}

interface PlanData {
  id: string
  trainer_assessment: string
  workout_plan: string
  nutrition_plan: string
}

interface PlanVersionSummary {
  id: string
  version_number: number
  change_source: string
  change_reason: string | null
  creator_name: string | null
  created_at: string
}

interface Props {
  ownerProfile: { role: string; gym_id: string | null; name: string }
  gymName: string
  audience?: string
  member: MemberRow
  inbodyReports: InBodyReport[]
  currentPlan: PlanData | null
  attendance: { totalCheckins: number; checkinDates: string[] }
  trainers: { id: string; name: string }[]
}

type WorkspaceTab = 'overview' | 'workout' | 'nutrition' | 'progress' | 'attendance' | 'assessments' | 'plans' | 'timeline'

// Vytal OS Milestone 5 (§9) — Member Workspace: one member, one URL, tabs
// switch via `?tab=` (deep-linkable, per §9 Interaction Rules). Progress and
// Attendance are the two components newly reused here read-only from the
// member's own app (§9 Engineering Notes) — both are already pure
// presentational components driven by pre-fetched props, so "read-only for
// staff" requires no new prop, just not wiring any write handlers into them.
export default function MemberWorkspaceClient({ ownerProfile, gymName, audience = 'gym', member, inbodyReports, currentPlan, attendance, trainers }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()
  const L = getLabels(audience)
  const isOwner = ownerProfile.role === 'gym_owner'
  const tokens = resolveBrandTokens('gym')

  const initialTab = (searchParams.get('tab') as WorkspaceTab) || 'overview'
  const [tab, setTab] = useState<WorkspaceTab>(initialTab)

  const [isEditingPlan, setIsEditingPlan] = useState(false)
  const [editAssessment, setEditAssessment] = useState(currentPlan?.trainer_assessment || '')
  const [editWorkout, setEditWorkout] = useState(currentPlan?.workout_plan || '')
  const [editNutrition, setEditNutrition] = useState(currentPlan?.nutrition_plan || '')
  const [editTab, setEditTab] = useState<'assessment' | 'workout' | 'nutrition'>('assessment')
  const [savingPlan, setSavingPlan] = useState(false)
  const [plan, setPlan] = useState(currentPlan)

  const [showHistory, setShowHistory] = useState(false)
  const [planHistory, setPlanHistory] = useState<PlanVersionSummary[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  const [reassigning, setReassigning] = useState(false)

  const setTabAndUrl = (t: WorkspaceTab) => {
    setTab(t)
    const url = new URL(window.location.href)
    url.searchParams.set('tab', t)
    router.replace(url.pathname + url.search, { scroll: false })
  }

  const signOut = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    window.location.href = '/auth/signout'
  }

  const startEditing = () => {
    if (!plan) return
    setEditAssessment(plan.trainer_assessment || '')
    setEditWorkout(plan.workout_plan || '')
    setEditNutrition(plan.nutrition_plan || '')
    setIsEditingPlan(true); setShowHistory(false)
  }

  const savePlanChanges = async () => {
    if (!plan) return
    setSavingPlan(true)
    try {
      const res = await fetch(`/api/plans/${plan.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trainer_assessment: editAssessment, workout_plan: editWorkout, nutrition_plan: editNutrition }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save plan')
      setPlan({ ...plan, trainer_assessment: editAssessment, workout_plan: editWorkout, nutrition_plan: editNutrition })
      setIsEditingPlan(false)
      toast.success('Plan saved')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save plan')
    } finally { setSavingPlan(false) }
  }

  const loadPlanHistory = async () => {
    if (!plan) return
    setShowHistory(true); setIsEditingPlan(false); setLoadingHistory(true)
    try {
      const res = await fetch(`/api/plans/${plan.id}/history`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load history')
      setPlanHistory(data.versions || [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load history')
      setShowHistory(false)
    } finally { setLoadingHistory(false) }
  }

  const reassignTrainer = async (trainerId: string | null) => {
    setReassigning(true)
    try {
      const res = await fetch('/api/assign-trainer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: member.id, trainerId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to reassign trainer')
      toast.success(trainerId ? 'Trainer reassigned' : 'Unassigned — now a general member')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reassign trainer')
    } finally { setReassigning(false) }
  }

  const latestReport = inbodyReports[inbodyReports.length - 1]

  return (
    <GymShell
      gymName={gymName}
      roleLabel={isOwner ? L.ownerRole : 'Trainer'}
      userName={ownerProfile.name || gymName}
      onSignOut={signOut}
      breadcrumbs={[
        { label: gymName, href: '/gym-dashboard' },
        { label: L.members, href: '/gym-dashboard' },
        { label: member.name },
      ]}
    >
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-syne font-black text-2xl mb-1" style={{ color: tokens.textPrimary }}>{member.name}</h1>
          <p className="text-sm" style={{ color: tokens.textMuted }}>{member.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <MemberStreakBadge memberId={member.id} />
          {isOwner && (
            <DropdownMenu
              context="gym"
              align="end"
              trigger={
                <span
                  className="px-3 py-2 rounded-xl text-xs font-semibold inline-block"
                  style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
                >
                  {reassigning ? 'Reassigning…' : 'Reassign trainer ⌄'}
                </span>
              }
              items={[
                { label: 'General (unassigned)', onSelect: () => reassignTrainer(null) },
                ...trainers.map(t => ({ label: t.name, onSelect: () => reassignTrainer(t.id) })),
              ]}
            />
          )}
        </div>
      </div>

      <div className="mb-6">
        <Tabs
          context="gym"
          value={tab}
          onValueChange={(v) => setTabAndUrl(v as WorkspaceTab)}
          items={[
            { value: 'overview', label: 'Overview' },
            { value: 'workout', label: 'Workout' },
            { value: 'nutrition', label: 'Nutrition' },
            { value: 'progress', label: 'Progress' },
            { value: 'attendance', label: 'Attendance' },
            { value: 'assessments', label: 'Assessments' },
            { value: 'plans', label: 'Plans' },
            { value: 'timeline', label: 'Timeline' },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Goal', value: member.primary_goal ? goalLabels[member.primary_goal] || member.primary_goal : '—' },
              { label: 'Experience', value: member.training_experience ? expLabels[member.training_experience] || member.training_experience : '—' },
              { label: 'BCA Score', value: latestReport?.inbody_score?.toString() || '—' },
              { label: 'Body Fat', value: latestReport?.body_fat_percentage ? `${latestReport.body_fat_percentage}%` : '—' },
            ].map((item, i) => (
              <div key={i} className="rounded-2xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
                <div className="text-xs mb-1" style={{ color: tokens.textMuted }}>{item.label}</div>
                <div className="font-mono font-bold text-sm" style={{ color: tokens.textPrimary }}>{item.value}</div>
              </div>
            ))}
          </div>
          <div className="rounded-2xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
            <div className="text-xs mb-1" style={{ color: tokens.textMuted }}>Member since</div>
            <div className="text-sm" style={{ color: tokens.textPrimary }}>
              {new Date(member.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}
            </div>
          </div>
          <MemberCheckinHistory memberId={member.id} />
          <p className="text-xs" style={{ color: tokens.textMuted }}>
            Looking for why this member was flagged? Check the{' '}
            <button onClick={() => router.push('/gym-dashboard')} className="underline underline-offset-2" style={{ color: tokens.accent }}>
              Attention feed
            </button>.
          </p>
        </div>
      )}

      {tab === 'workout' && (plan ? <WorkoutTab workoutPlan={plan.workout_plan} isFree={false} context="gym" /> : <NoPlanEmpty />)}
      {tab === 'nutrition' && (plan ? <NutritionTab nutritionPlan={plan.nutrition_plan} context="gym" /> : <NoPlanEmpty />)}
      {tab === 'progress' && <ProgressTab history={inbodyReports} context="gym" memberId={member.id} />}
      {tab === 'attendance' && (
        <AttendanceHeatmap attendanceCount={attendance.totalCheckins} recentDates={attendance.checkinDates} context="gym" />
      )}
      {tab === 'assessments' && (plan ? <AssessmentTab assessment={plan.trainer_assessment} context="gym" history={inbodyReports} /> : <NoPlanEmpty />)}

      {tab === 'plans' && (
        plan ? (
          <div className="space-y-4">
            {!isEditingPlan && !showHistory && (
              <div className="flex gap-2">
                <button onClick={startEditing} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: `${tokens.accent}14`, border: `1px solid ${tokens.accent}40`, color: tokens.accent }}>✏️ Edit plan</button>
                <button onClick={loadPlanHistory} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>🕐 History</button>
              </div>
            )}

            {isEditingPlan && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: tokens.textMuted }}>Editing plan</span>
                  <div className="flex gap-2">
                    <button onClick={() => setIsEditingPlan(false)} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>Cancel</button>
                    <button onClick={savePlanChanges} disabled={savingPlan} className="px-3 py-1.5 rounded-xl text-xs font-bold text-black flex items-center gap-1.5" style={{ background: tokens.accentGradient }}>
                      {savingPlan ? <><LoadingSpinner size={12} /> Saving...</> : 'Save Changes'}
                    </button>
                  </div>
                </div>
                <Tabs
                  context="gym"
                  value={editTab}
                  onValueChange={(v) => setEditTab(v as typeof editTab)}
                  items={[
                    { value: 'assessment', label: 'Assessment' },
                    { value: 'workout', label: 'Workout' },
                    { value: 'nutrition', label: 'Nutrition' },
                  ]}
                />
                {editTab === 'assessment' && <AssessmentEditor value={editAssessment} onChange={setEditAssessment} context="gym" />}
                {editTab === 'workout' && <WorkoutPlanEditor value={editWorkout} onChange={setEditWorkout} context="gym" />}
                {editTab === 'nutrition' && <NutritionPlanEditor value={editNutrition} onChange={setEditNutrition} context="gym" />}
              </div>
            )}

            {showHistory && (
              <div>
                <button onClick={() => setShowHistory(false)} className="flex items-center gap-1.5 text-xs mb-4" style={{ color: tokens.textMuted }}>← Back to plan</button>
                <h3 className="font-syne font-bold text-sm mb-3" style={{ color: tokens.textPrimary }}>Provenance history</h3>
                {loadingHistory ? (
                  <div className="flex items-center justify-center py-8"><LoadingSpinner size={24} /></div>
                ) : planHistory.length === 0 ? (
                  <p className="text-sm text-center py-8" style={{ color: tokens.textMuted }}>No edit history yet.</p>
                ) : (
                  <div className="space-y-2">
                    {planHistory.map(v => (
                      <div key={v.id} className="rounded-xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: `${tokens.accent}1A`, color: tokens.accent }}>v{v.version_number}</span>
                            <span className="text-xs" style={{ color: tokens.textSecondary }}>{sourceLabels[v.change_source] || v.change_source}</span>
                          </div>
                          <span className="text-xs" style={{ color: tokens.textMuted }}>{new Date(v.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        </div>
                        {v.creator_name && <p className="text-xs" style={{ color: tokens.textMuted }}>by {v.creator_name}</p>}
                        {v.change_reason && <p className="text-xs mt-1 italic" style={{ color: tokens.textMuted }}>&ldquo;{v.change_reason}&rdquo;</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!isEditingPlan && !showHistory && (
              <div className="space-y-3">
                <Tabs
                  context="gym"
                  value={editTab}
                  onValueChange={(v) => setEditTab(v as typeof editTab)}
                  items={[
                    { value: 'assessment', label: 'Assessment' },
                    { value: 'workout', label: 'Workout' },
                    { value: 'nutrition', label: 'Nutrition' },
                  ]}
                />
                <div className="pt-2">
                  {editTab === 'assessment' && <AssessmentTab assessment={plan.trainer_assessment} context="gym" />}
                  {editTab === 'workout' && <WorkoutTab workoutPlan={plan.workout_plan} isFree={false} context="gym" />}
                  {editTab === 'nutrition' && <NutritionTab nutritionPlan={plan.nutrition_plan} context="gym" />}
                </div>
              </div>
            )}
          </div>
        ) : <NoPlanEmpty />
      )}

      {tab === 'timeline' && <MemberTimeline memberId={member.id} />}
    </GymShell>
  )
}

function NoPlanEmpty() {
  return (
    <div className="py-16 text-center" style={{ color: 'rgb(var(--color-fg-muted))' }}>
      <div className="text-3xl mb-3">📋</div>
      <p>No plan generated yet for this member.</p>
    </div>
  )
}
