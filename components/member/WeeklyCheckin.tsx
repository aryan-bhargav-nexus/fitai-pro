'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { CORE_QUESTIONS, OPTIONAL_NOTE_MAX_LENGTH, OPTIONAL_NOTE_PROMPT, type CoreDimension } from '@/lib/checkins/questions'
import { determineFollowups, type CoreAnswers } from '@/lib/checkins/followupRules'
import { resolveBrandTokens } from '@/lib/design/theme'
import { Zap, BatteryCharging, Dumbbell, Salad, Dna, CheckCircle2, type LucideIcon } from 'lucide-react'

type Phase = 'loading' | 'idle' | 'not_eligible' | 'flow' | 'note' | 'submitting' | 'done'

interface CurrentResponse {
  eligible: boolean
  nextDueAt: string | null
  inProgress: { id: string; started_at: string } | null
  lastCompleted: { completed_at: string } | null
}

interface HistoryItem {
  id: string
  completed_at: string
  energy_score: number
  recovery_score: number
  soreness_score: number
  workout_difficulty_score: number
  nutrition_adherence_score: number
  optional_note: string | null
}

const DIMENSION_LABELS: { key: keyof HistoryItem; label: string; icon: LucideIcon }[] = [
  { key: 'energy_score', label: 'Energy', icon: Zap },
  { key: 'recovery_score', label: 'Recovery', icon: BatteryCharging },
  { key: 'soreness_score', label: 'Soreness', icon: Dumbbell },
  { key: 'workout_difficulty_score', label: 'Workout fit', icon: Dumbbell },
  { key: 'nutrition_adherence_score', label: 'Nutrition', icon: Salad },
]

export default function WeeklyCheckin() {
  const supabase = createClient()
  const tokens = resolveBrandTokens('gym')
  const [phase, setPhase] = useState<Phase>('loading')
  const [checkinId, setCheckinId] = useState<string | null>(null)
  const [nextDueAt, setNextDueAt] = useState<string | null>(null)
  const [lastCompletedAt, setLastCompletedAt] = useState<string | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [answers, setAnswers] = useState<Partial<CoreAnswers>>({})
  const [followupAnswers, setFollowupAnswers] = useState<Record<string, string>>({})
  const [note, setNote] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState<HistoryItem[] | null>(null)

  async function authFetch(url: string, opts: RequestInit = {}) {
    const { data: { session } } = await supabase.auth.getSession()
    return fetch(url, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session?.access_token ?? ''}`,
        ...(opts.headers || {}),
      },
    })
  }

  useEffect(() => {
    ;(async () => {
      try {
        const res = await authFetch('/api/checkins/current')
        const data: CurrentResponse = await res.json()
        if (!res.ok) { setPhase('not_eligible'); return }
        setNextDueAt(data.nextDueAt)
        setLastCompletedAt(data.lastCompleted?.completed_at ?? null)
        if (data.inProgress) {
          setCheckinId(data.inProgress.id)
          setPhase('flow')
        } else if (data.eligible) {
          setPhase('idle')
        } else {
          setPhase('not_eligible')
        }
      } catch {
        setPhase('not_eligible')
      }
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleHistory() {
    const next = !showHistory
    setShowHistory(next)
    if (next && history === null) {
      try {
        const res = await authFetch('/api/checkins/history')
        const data = await res.json()
        if (res.ok) setHistory(data.history || [])
      } catch {
        setHistory([])
      }
    }
  }

  function HistorySection() {
    return (
      <div className="mt-3">
        <button onClick={toggleHistory} className="text-xs font-medium" style={{ color: tokens.accent }}>
          {showHistory ? 'Hide' : 'View'} recent check-ins
        </button>
        {showHistory && (
          <div className="mt-3 flex flex-col gap-2">
            {history === null ? (
              <p className="text-xs" style={{ color: tokens.textMuted }}>Loading…</p>
            ) : history.length === 0 ? (
              <p className="text-xs" style={{ color: tokens.textMuted }}>No completed check-ins yet.</p>
            ) : (
              history.map(h => (
                <div key={h.id} className="rounded-xl p-3" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
                  <div className="text-xs mb-2" style={{ color: tokens.textSecondary }}>{new Date(h.completed_at).toLocaleDateString('en-GB')}</div>
                  <div className="flex flex-wrap gap-3">
                    {DIMENSION_LABELS.map(d => (
                      <div key={d.key} className="text-xs flex items-center gap-1" style={{ color: tokens.textSecondary }}>
                        <d.icon size={12} aria-hidden="true" /> {d.label}: <span className="font-mono">{h[d.key]}</span>
                      </div>
                    ))}
                  </div>
                  {h.optional_note && <p className="text-xs mt-2 italic" style={{ color: tokens.textMuted }}>&ldquo;{h.optional_note}&rdquo;</p>}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    )
  }

  async function start() {
    setPhase('loading')
    try {
      const res = await authFetch('/api/checkins/start', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error || 'Could not start check-in'); setPhase('idle'); return }
      setCheckinId(data.checkin.id)
      setPhase('flow')
    } catch {
      toast.error('Network error. Please try again.')
      setPhase('idle')
    }
  }

  const allCoreAnswered = CORE_QUESTIONS.every(c => answers[c.key] !== undefined)
  const followups = allCoreAnswered ? determineFollowups(answers as CoreAnswers) : []
  const totalSteps = CORE_QUESTIONS.length + followups.length
  const onCoreStep = stepIndex < CORE_QUESTIONS.length
  const currentCore = onCoreStep ? CORE_QUESTIONS[stepIndex] : null
  const currentFollowup = !onCoreStep ? followups[stepIndex - CORE_QUESTIONS.length] : null

  function answerCore(dimension: CoreDimension, value: number) {
    setAnswers(prev => ({ ...prev, [dimension]: value }))
    // Re-evaluate follow-ups only becomes possible once all 5 core answers exist —
    // stepping into follow-up territory happens naturally once stepIndex passes the core count.
    setStepIndex(i => i + 1)
  }

  function answerFollowup(questionKey: string, value: string) {
    setFollowupAnswers(prev => ({ ...prev, [questionKey]: value }))
    setStepIndex(i => i + 1)
  }

  useEffect(() => {
    if (phase === 'flow' && stepIndex >= totalSteps && CORE_QUESTIONS.every(c => answers[c.key] !== undefined)) {
      setPhase('note')
    }
  }, [stepIndex, totalSteps, phase, answers])

  async function submit() {
    setPhase('submitting')
    try {
      const followupsPayload = determineFollowups(answers as CoreAnswers)
        .filter(q => followupAnswers[q.questionKey] !== undefined)
        .map(q => ({ ruleKey: q.ruleKey, answer: followupAnswers[q.questionKey] }))

      const res = await authFetch(`/api/checkins/${checkinId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ answers, followups: followupsPayload, optionalNote: note || null }),
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error || 'Could not complete check-in'); setPhase('note'); return }
      setLastCompletedAt(data.checkin.completed_at)
      setPhase('done')
      toast.success('Thanks — your check-in is saved!')
    } catch {
      toast.error('Network error. Please try again.')
      setPhase('note')
    }
  }

  const card = 'rounded-2xl p-5 mb-6'
  const cardStyle = { background: tokens.surface, border: `1px solid ${tokens.border}` }

  if (phase === 'loading') return null

  if (phase === 'not_eligible') {
    if (!nextDueAt && !lastCompletedAt) return null // no plan yet — nothing meaningful to show
    return (
      <div className={card} style={cardStyle}>
        <div className="flex items-center gap-3">
          <Dna size={20} style={{ color: tokens.textMuted }} aria-hidden="true" />
          <div>
            <div className="font-semibold text-sm" style={{ color: tokens.textPrimary }}>Weekly check-in</div>
            <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>
              {lastCompletedAt && <>Last completed {new Date(lastCompletedAt).toLocaleDateString('en-GB')}. </>}
              {nextDueAt && <>Next available {new Date(nextDueAt).toLocaleDateString('en-GB')}.</>}
            </div>
            <HistorySection />
          </div>
        </div>
      </div>
    )
  }

  if (phase === 'idle') {
    return (
      <div className={card} style={{ background: `${tokens.accent}14`, border: `1px solid ${tokens.accent}4D` }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Dna size={20} style={{ color: tokens.textMuted }} aria-hidden="true" />
            <div>
              <div className="font-semibold" style={{ color: tokens.textPrimary }}>Your weekly Vytal check-in is ready</div>
              <div className="text-sm" style={{ color: tokens.textSecondary }}>5 quick questions — about a minute.</div>
            </div>
          </div>
          <button
            onClick={start}
            className="shrink-0 px-5 py-2.5 rounded-xl text-sm font-bold text-black"
            style={{ background: '#F5F5F7' }}
          >
            Start check-in
          </button>
        </div>
        <HistorySection />
      </div>
    )
  }

  if (phase === 'done') {
    return (
      <div className={card} style={{ background: `${tokens.success}14`, border: `1px solid ${tokens.success}4D` }}>
        <div className="flex items-center gap-3">
          <CheckCircle2 size={20} style={{ color: tokens.success }} aria-hidden="true" />
          <div>
            <div className="font-semibold" style={{ color: tokens.textPrimary }}>Check-in complete</div>
            <div className="text-sm" style={{ color: tokens.textSecondary }}>Thanks for the update — see you next week.</div>
          </div>
        </div>
        <HistorySection />
      </div>
    )
  }

  // flow / note / submitting
  return (
    <div className={card} style={cardStyle}>
      <div className="flex items-center gap-2 mb-4">
        {Array.from({ length: totalSteps + 1 }, (_, i) => (
          <div
            key={i}
            className="h-1.5 rounded-full flex-1"
            style={{ background: i <= stepIndex ? tokens.accent : tokens.border }}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {currentCore && (
          <motion.div key={currentCore.key} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            <h3 className="font-semibold mb-4" style={{ color: tokens.textPrimary }}>{currentCore.text}</h3>
            <div className="grid grid-cols-1 gap-2">
              {currentCore.options.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => answerCore(currentCore.key, opt.value)}
                  className="px-4 py-3 rounded-xl text-left text-sm font-medium transition-all"
                  style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {currentFollowup && (
          <motion.div key={currentFollowup.questionKey} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            <h3 className="font-semibold mb-4" style={{ color: tokens.textPrimary }}>{currentFollowup.text}</h3>
            <div className="grid grid-cols-1 gap-2">
              {currentFollowup.options.map(opt => (
                <button
                  key={opt}
                  onClick={() => answerFollowup(currentFollowup.questionKey, opt)}
                  className="px-4 py-3 rounded-xl text-left text-sm font-medium transition-all"
                  style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {(phase === 'note' || phase === 'submitting') && (
          <motion.div key="note" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            <h3 className="font-semibold mb-3" style={{ color: tokens.textPrimary }}>{OPTIONAL_NOTE_PROMPT}</h3>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value.slice(0, OPTIONAL_NOTE_MAX_LENGTH))}
              rows={3}
              placeholder="Optional"
              className="w-full px-4 py-3 rounded-xl text-sm resize-none mb-4"
              style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary, outline: 'none' }}
            />
            <button
              onClick={submit}
              disabled={phase === 'submitting'}
              className="w-full py-3.5 rounded-xl font-bold text-black text-sm disabled:opacity-60"
              style={{ background: '#F5F5F7' }}
            >
              {phase === 'submitting' ? 'Saving…' : 'Complete check-in'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
