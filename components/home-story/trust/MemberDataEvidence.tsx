'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// Website Phase 8 — product evidence for "What happens to member data?"
// Two real, distinct capabilities, both cross-checked against the source
// files: an instant self-service export (app/api/member/export/route.ts)
// and formal data-rights requests (lib/services/dataRequests.ts's
// DataRequestType union — access_export/correction/deletion/
// consent_withdrawal). Deliberately does not claim any compliance
// certification or encryption standard — the real Privacy Policy
// (app/privacy/page.tsx) states it is an "interim version... pending final
// legal review," so no certification language is used anywhere here.
const REQUEST_TYPES = ['Access', 'Correction', 'Deletion', 'Consent Withdrawal']

export default function MemberDataEvidence() {
  const reduceMotion = useReducedMotion()
  const { member } = memberStory
  const filename = `vytal-my-data-${new Date().toISOString().slice(0, 10)}.json`

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 10 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-white/40 text-xs uppercase tracking-widest">{member.name}&rsquo;s data controls</span>
        <DemoMemberBadge />
      </div>

      <motion.div {...reveal(0)} className="rounded-xl p-3 mb-3" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
        <div className="flex items-center gap-2.5">
          <span className="text-base" aria-hidden="true">📄</span>
          <div className="min-w-0">
            <div className="text-white text-xs font-mono truncate">{filename}</div>
            <div className="text-white/30 text-[10px] mt-0.5">Instant self-service export</div>
          </div>
        </div>
      </motion.div>

      <motion.div {...reveal(0.15)} className="text-white/30 text-[10px] uppercase tracking-wider mb-2">Formal data-rights requests</motion.div>
      <div className="grid grid-cols-2 gap-2">
        {REQUEST_TYPES.map((type, i) => (
          <motion.div key={type} {...reveal(0.2 + i * 0.08)} className="rounded-lg px-2.5 py-2 text-center" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <span className="text-white/60 text-[11px]">{type}</span>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
