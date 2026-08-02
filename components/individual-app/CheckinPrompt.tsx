'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

interface CheckinQuestion {
  domain: string
  questionId: string
  text: string
  type: 'scale_1_5' | 'yes_no' | 'short_text'
}

// Vytal Individual's adaptive check-in, surfaced on Home (Phase 4 Part 15,
// Part 20). Exactly one lightweight question at a time — eligibility
// (whether to show anything at all, and which single question) is decided
// entirely server-side (lib/individual/checkinEligibility.ts), never here.
export default function CheckinPrompt() {
  const [question, setQuestion] = useState<CheckinQuestion | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetch('/api/vyra/checkin')
      .then(r => r.json())
      .then(data => setQuestion(data.question || null))
      .catch(() => {})
  }, [])

  const submit = async (response: string) => {
    if (!question) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/vyra/checkin', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: question.domain, response }),
      })
      if (res.ok) {
        toast.success('Thanks — noted.')
        setDismissed(true)
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error || 'Could not save that.')
      }
    } catch {
      toast.error('Something went wrong.')
    }
    setSubmitting(false)
  }

  if (!question || dismissed) return null

  return (
    <div className="rounded-2xl p-5 mb-6" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: tokens.textMuted }}>Quick check-in</div>
      <p className="text-sm mb-4" style={{ color: tokens.textPrimary }}>{question.text}</p>
      {question.type === 'scale_1_5' && (
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} type="button" disabled={submitting} onClick={() => submit(String(n))}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}>
              {n}
            </button>
          ))}
        </div>
      )}
      {question.type === 'yes_no' && (
        <div className="flex gap-2">
          <button type="button" disabled={submitting} onClick={() => submit('yes')} className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}>Yes</button>
          <button type="button" disabled={submitting} onClick={() => submit('no')} className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}>No</button>
        </div>
      )}
      <button type="button" onClick={() => setDismissed(true)} className="text-xs mt-3" style={{ color: tokens.textMuted }}>Skip for now</button>
    </div>
  )
}
