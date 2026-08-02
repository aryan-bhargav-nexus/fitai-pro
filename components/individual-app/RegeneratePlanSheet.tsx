'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { resolveBrandTokens } from '@/lib/design/theme'
import { CHANGE_REQUEST_MAX_LENGTH, type RegenerationType } from '@/lib/individual/regeneration'

const tokens = resolveBrandTokens('individual')
import Sheet from '@/components/ui/Sheet'
import { Textarea } from '@/components/ui/Input'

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
        style={{ color: tokens.textMuted }}
      >
        Regenerate plan <span aria-hidden="true">↻</span>
      </button>

      <Sheet open={open} onClose={close} title="Regenerate your plan" widthClassName="sm:w-[440px]" preventClose={state === 'submitting'} hideTitle>
        {state === 'success' ? (
          <div className="text-center py-6">
            <p className="font-syne font-bold text-lg mb-2" style={{ color: tokens.textPrimary }}>Your updated plan is ready.</p>
            <p className="text-sm mb-6" style={{ color: tokens.textMuted }}>
              {type === 'training' ? 'Your training plan has been updated.' : type === 'nutrition' ? 'Your nutrition plan has been updated.' : 'Your training and nutrition plans have been updated.'}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => { router.push(DESTINATION[type]); close() }}
                className="w-full py-3 rounded-xl font-bold text-black text-sm"
                style={{ background: tokens.accentGradient }}
              >
                View updated plan
              </button>
              <button type="button" onClick={close} className="w-full py-2 text-xs" style={{ color: tokens.textMuted }}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-syne font-bold text-lg" style={{ color: tokens.textPrimary }}>Regenerate your plan</h2>
              <button type="button" onClick={close} aria-label="Close" className="text-xl leading-none px-2 py-1" style={{ color: tokens.textMuted }}>×</button>
            </div>
            {cap != null && (
              <p className="text-xs mb-5" style={{ color: exhausted ? tokens.warning : tokens.textMuted }}>
                {exhausted ? 'No regenerations remaining this month.' : `${remaining} regeneration${remaining === 1 ? '' : 's'} remaining this month`}
              </p>
            )}

            <p className="text-sm font-semibold mb-2" style={{ color: tokens.textSecondary }}>What would you like to update?</p>
            <div className="grid grid-cols-3 gap-2 mb-5">
              {TYPE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setType(opt.value)}
                  disabled={state === 'submitting'}
                  className="rounded-xl py-3 px-2 text-center transition-colors min-h-[64px]"
                  style={{
                    background: type === opt.value ? `${tokens.accent}26` : tokens.surface,
                    border: `1px solid ${type === opt.value ? tokens.accent : tokens.border}`,
                  }}
                >
                  <div className="text-sm font-semibold" style={{ color: tokens.textPrimary }}>{opt.label}</div>
                </button>
              ))}
            </div>

            <label className="text-sm font-semibold mb-2 block" style={{ color: tokens.textSecondary }}>
              What would you like to change? <span className="font-normal" style={{ color: tokens.textMuted }}>(optional)</span>
            </label>
            <Textarea
              value={changeRequest}
              onChange={e => setChangeRequest(e.target.value.slice(0, CHANGE_REQUEST_MAX_LENGTH))}
              disabled={state === 'submitting'}
              maxLength={CHANGE_REQUEST_MAX_LENGTH}
              placeholder={'e.g. "Make my workouts 4 days instead of 5", "I want more vegetarian meals", "My schedule has changed"'}
              rows={3}
              className="mb-1"
            />
            <p className="text-right text-[10px] mb-5" style={{ color: tokens.textMuted }}>{changeRequest.length}/{CHANGE_REQUEST_MAX_LENGTH}</p>

            {state === 'error' && (
              <p className="text-xs mb-4" style={{ color: tokens.danger }}>{errorMessage}</p>
            )}

            {exhausted ? (
              <a
                href="/upgrade"
                className="block text-center w-full py-3 rounded-xl font-bold text-black text-sm"
                style={{ background: tokens.accentGradient }}
              >
                View plans
              </a>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={state === 'submitting'}
                className="w-full py-3 rounded-xl font-bold text-black text-sm"
                style={{ background: state === 'submitting' ? `${tokens.accent}66` : tokens.accentGradient }}
              >
                {state === 'submitting' ? 'Updating your plan…' : 'Regenerate'}
              </button>
            )}
          </>
        )}
      </Sheet>
    </>
  )
}
