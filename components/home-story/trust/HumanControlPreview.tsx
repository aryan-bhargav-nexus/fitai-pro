'use client'

import { motion, useReducedMotion } from 'framer-motion'

// Narrative Reorder Pass — a concise, GENERIC preview of the human-control
// principle, deliberately not tied to Arjun (who has not been introduced
// yet at this point in the page) and deliberately not reusing
// HumanControlEvidence.tsx's specific "Recovery Concern" evidence (that
// exact demonstration is Arjun's own story, told in full later by
// IntelligenceResolutionSection and echoed again in TrustSection's late
// Human Control tab — reusing it here would spoil that reveal and create
// obvious repetition, per this task's explicit instruction).
//
// Uses "Attendance Declining" instead — the same lightweight, already-
// established generic secondary-member reason used since the Phase 2 Hero
// mockup (never Arjun's data), and the real recommended-action text for
// that signal type (lib/intelligence/config.ts's RECOMMENDED_ACTIONS,
// unchanged and re-verified from the Phase 4 audit) — real terminology,
// nothing fabricated, nothing member-specific.
const STEPS = [
  { label: 'Member Context', value: 'Attendance, check-ins, body composition, plans.' },
  { label: 'Vytal Detects', value: 'Attendance Declining' },
  { label: 'Why + Evidence', value: 'A pattern across recent visits — not a single data point.' },
  { label: 'Recommended Action', value: 'Review the recent attendance decline and speak with the member.' },
] as const

export default function HumanControlPreview() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 10 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full max-w-lg mx-auto rounded-2xl p-5 sm:p-6 bg-card border border-border" style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="relative mb-5">
        {!reduceMotion && (
          <motion.div
            aria-hidden="true"
            className="absolute left-[7px] top-2 bottom-2 w-px origin-top"
            style={{ background: 'linear-gradient(180deg, rgb(var(--color-accent)), rgb(var(--color-accent-light)))' }}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
          />
        )}
        <div className="space-y-3.5">
          {STEPS.map((s, i) => (
            <motion.div key={s.label} {...reveal(i * 0.12)} className="relative pl-6">
              <span aria-hidden="true" className="absolute left-0 top-1 w-[15px] h-[15px] rounded-full bg-surface border-2 border-accent" />
              <div className="text-[10px] font-bold uppercase tracking-widest mb-0.5 text-accent-light">{s.label}</div>
              <p className="text-white/60 text-xs sm:text-sm leading-relaxed">{s.value}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* The human-control boundary — a deliberate visual break: Vytal's
          role (intelligence display) ends here, human workflow begins. */}
      <motion.div
        {...reveal(0.55)}
        className="rounded-xl p-4 bg-accent-light/5 border border-accent-light/30"
      >
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[10px] font-bold uppercase tracking-widest text-accent-light">Human Control</span>
          <span className="text-white/25 text-[10px]">— Vytal&rsquo;s role ends here</span>
        </div>
        <div className="flex flex-wrap gap-2 mb-2">
          <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/[0.08] border border-accent/25 text-accent">Acknowledge</span>
          <span className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Mark Actioned</span>
          <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white/[0.03] border border-border text-white/40">Dismiss</span>
        </div>
        <p className="text-white/70 text-xs sm:text-sm font-medium">Your trainer decides what happens next.</p>
      </motion.div>
    </div>
  )
}
