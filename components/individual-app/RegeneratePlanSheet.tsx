'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { CHANGE_REQUEST_MAX_LENGTH, type RegenerationType } from '@/lib/individual/regeneration'
import { MOTION_SHEET_SPRING } from '@/lib/motion'

// Phase 2 — manual plan regeneration. A subtle secondary action off Home's
// plan area (never competing visually with Ask VYRA), opening one bottom
// sheet (mobile) / centered panel (desktop) with the type picker and the
// optional change request together, matching VyraOverlay's existing
// bottom-sheet pattern for visual consistency across Vytal Individual.

const TYPE_OPTIONS: { value: RegenerationType; label: string; description: string }[] = [
  { value: 'training', label: 'Training', description: 'New workout plan' },
  { value: 'nutrition', label: 'Nutrition', description: 'New nutrition plan' },
  { value: 'both', label: 'Both', description: 'New training + nutrition' },
]

const DESTINATION: Record<RegenerationType, string> = {
  training: '/individual/app/training',
  nutrition: '/individual/app/nutrition',
  both: '/individual/app',
}

type SheetState = 'idle' | 'submitting' | 'success' | 'error'

export default function RegeneratePlanSheet({ remaining, cap }: { remaining: number | null; cap: number | null }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<RegenerationType>('both')
  const [changeRequest, setChangeRequest] = useState('')
  const [state, setState] = useState<SheetState>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  const exhausted = remaining !== null && remaining <= 0

  const close = () => {
    if (state === 'submitting') return // never lose an in-flight request's outcome
    setOpen(false)
    // Reset for next open, but only once the sheet has actually closed.
    setTimeout(() => { setState('idle'); setType('both'); setChangeRequest(''); setErrorMessage('') }, 200)
  }

  const submit = async () => {
    setState('submitting')
    setErrorMessage('')
    try {
      const supabase = (await import('@/lib/supabase/client')).createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/individual/login'); return }

      const res = await fetch('/api/generate-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: user.id,
          source: 'regeneration',
          audience: 'individual',
          regenerationType: type,
          changeRequest: changeRequest.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMessage(data.error || "Couldn't regenerate your plan. Your existing plan is unchanged.")
        setState('error')
        return
      }
      setState('success')
      // Narrowest available revalidation — re-fetches Home's server data
      // without a full document reload (Part 12).
      router.refresh()
    } catch {
      setErrorMessage("Couldn't regenerate your plan. Your existing plan is unchanged.")
      setState('error')
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 -mx-3 rounded-lg transition-colors"
        style={{ color: INDIVIDUAL_COLORS.textMuted }}
      >
        Regenerate plan <span aria-hidden="true">↻</span>
      </button>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center" role="dialog" aria-label="Regenerate your plan" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60"
              onClick={close}
            />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={MOTION_SHEET_SPRING}
              className="relative w-full sm:w-[440px] sm:max-h-[85dvh] max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl flex flex-col"
              style={{ background: INDIVIDUAL_COLORS.bg, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
            >
              <div className="p-6">
                {state === 'success' ? (
                  <div className="text-center py-6">
                    <p className="text-white font-syne font-bold text-lg mb-2">Your updated plan is ready.</p>
                    <p className="text-white/40 text-sm mb-6">
                      {type === 'training' ? 'Your training plan has been updated.' : type === 'nutrition' ? 'Your nutrition plan has been updated.' : 'Your training and nutrition plans have been updated.'}
                    </p>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => { router.push(DESTINATION[type]); close() }}
                        className="w-full py-3 rounded-xl font-bold text-black text-sm"
                        style={{ background: INDIVIDUAL_COLORS.gradient }}
                      >
                        View updated plan
                      </button>
                      <button type="button" onClick={close} className="w-full py-2 text-xs" style={{ color: INDIVIDUAL_COLORS.textFaint }}>
                        Close
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-1">
                      <h2 className="text-white font-syne font-bold text-lg">Regenerate your plan</h2>
                      <button type="button" onClick={close} aria-label="Close" className="text-white/40 text-xl leading-none px-2 py-1">×</button>
                    </div>
                    {cap != null && (
                      <p className="text-xs mb-5" style={{ color: exhausted ? '#F59E0B' : INDIVIDUAL_COLORS.textFaint }}>
                        {exhausted ? 'No regenerations remaining this month.' : `${remaining} regeneration${remaining === 1 ? '' : 's'} remaining this month`}
                      </p>
                    )}

                    <p className="text-white/60 text-sm font-semibold mb-2">What would you like to update?</p>
                    <div className="grid grid-cols-3 gap-2 mb-5">
                      {TYPE_OPTIONS.map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setType(opt.value)}
                          disabled={state === 'submitting'}
                          className="rounded-xl py-3 px-2 text-center transition-colors min-h-[64px]"
                          style={{
                            background: type === opt.value ? 'rgba(59,130,246,0.15)' : INDIVIDUAL_COLORS.card,
                            border: `1px solid ${type === opt.value ? INDIVIDUAL_COLORS.blue : INDIVIDUAL_COLORS.cardBorder}`,
                          }}
                        >
                          <div className="text-white text-sm font-semibold">{opt.label}</div>
                        </button>
                      ))}
                    </div>

                    <label className="text-white/60 text-sm font-semibold mb-2 block">
                      What would you like to change? <span className="text-white/30 font-normal">(optional)</span>
                    </label>
                    <textarea
                      value={changeRequest}
                      onChange={e => setChangeRequest(e.target.value.slice(0, CHANGE_REQUEST_MAX_LENGTH))}
                      disabled={state === 'submitting'}
                      maxLength={CHANGE_REQUEST_MAX_LENGTH}
                      placeholder={'e.g. "Make my workouts 4 days instead of 5", "I want more vegetarian meals", "My schedule has changed"'}
                      rows={3}
                      className="w-full rounded-xl p-3 text-sm text-white placeholder-white/25 resize-none mb-1"
                      style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
                    />
                    <p className="text-right text-[10px] text-white/25 mb-5">{changeRequest.length}/{CHANGE_REQUEST_MAX_LENGTH}</p>

                    {state === 'error' && (
                      <p className="text-xs mb-4" style={{ color: '#F87171' }}>{errorMessage}</p>
                    )}

                    {exhausted ? (
                      <a
                        href="/upgrade"
                        className="block text-center w-full py-3 rounded-xl font-bold text-black text-sm"
                        style={{ background: INDIVIDUAL_COLORS.gradient }}
                      >
                        View plans
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={submit}
                        disabled={state === 'submitting'}
                        className="w-full py-3 rounded-xl font-bold text-black text-sm"
                        style={{ background: state === 'submitting' ? 'rgba(59,130,246,0.4)' : INDIVIDUAL_COLORS.gradient }}
                      >
                        {state === 'submitting' ? 'Updating your plan…' : 'Regenerate'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
