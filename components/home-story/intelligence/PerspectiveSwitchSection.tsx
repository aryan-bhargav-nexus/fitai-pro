'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import { priorityColor } from '@/lib/design/tokens'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { SECONDARY_MEMBERS } from '../hero/TrainerIntelligenceHeroMock'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Website Phase 4, Part B — Perspective Switch. The website's most
// important narrative transition: from the Member Experience (one member,
// Arjun) to the threshold of the Gym Owner Experience (many members). Does
// NOT build the full Gym Owner Experience/Attention Feed (that is a later
// phase) — it only needs to make the visitor feel the view widen from one
// resolved card to several.
//
// Reuses the exact same 2 subordinate demo members already shown in the
// Phase 2 Hero mockup (Priya Shah / Rohan Kulkarni) rather than inventing
// new fictional people, per Part 28's explicit instruction.
const D = { arjun: 0, caption: 0.35, secondary1: 0.55, secondary2: 0.75 }

export default function PerspectiveSwitchSection() {
  const reduceMotion = useReducedMotion()
  const { member, signal, intelligenceCard } = memberStory
  const arjunStyle = priorityColor[intelligenceCard.priorityLevel]

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay } }

  return (
    <section id="perspective-switch" className="relative isolate w-full py-20 md:py-28 px-4 sm:px-6" style={{ background: '#060606' }}>
      <StoryAtmosphere act={3} />
      <div className="max-w-3xl mx-auto text-center mb-14 md:mb-16">
        <motion.div {...reveal(0)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>
          One member was the beginning
        </motion.div>
        <motion.h2 {...reveal(0.1)} className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
          Now zoom out.
        </motion.h2>
        <motion.p {...reveal(0.2)} className="text-white/50 text-base leading-relaxed max-w-xl mx-auto">
          Vytal brings the same structured understanding across your member base — helping your team
          see who needs attention, understand why, and decide what to do next.
        </motion.p>
      </div>

      <div className="max-w-lg mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.03, y: 12 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: reduceMotion ? 0.3 : 0.6, delay: D.arjun }}
          className="rounded-xl p-4 mb-3"
          style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 12px 40px rgba(0,0,0,0.4)' }}
        >
          <div className="flex items-center flex-wrap gap-2 mb-2">
            <span className="font-semibold text-white text-sm">{member.name}</span>
            <DemoMemberBadge />
            <span
              className="text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider"
              style={{ background: arjunStyle.bg, border: `1px solid ${arjunStyle.border}`, color: arjunStyle.text }}
            >
              {intelligenceCard.priorityLevel.toUpperCase()}
            </span>
          </div>
          <div className="text-white/70 text-xs">{signal.primaryReasonLabel}</div>
        </motion.div>

        <motion.p {...reveal(D.caption)} className="text-white/25 text-[11px] uppercase tracking-widest text-center mb-3">
          Alongside every other member in your gym
        </motion.p>

        <div className="space-y-2">
          {SECONDARY_MEMBERS.map((m, i) => {
            const s = priorityColor[m.priority]
            return (
              <motion.div
                key={m.name}
                {...reveal(i === 0 ? D.secondary1 : D.secondary2)}
                className="flex items-center justify-between rounded-lg px-3.5 py-2.5"
                style={{ background: '#0a0a0a', border: '1px solid #161616' }}
              >
                <span className="text-white/60 text-xs">{m.name}</span>
                <span className="flex items-center gap-2">
                  <span className="text-white/30 text-[11px]">{m.reason}</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold tracking-wider" style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.text }}>
                    {m.priority.toUpperCase()}
                  </span>
                </span>
              </motion.div>
            )
          })}
        </div>
      </div>

      <motion.p {...reveal(D.secondary2 + 0.3)} className="text-white/30 text-sm text-center max-w-lg mx-auto mt-10 leading-relaxed">
        One member became explainable intelligence. Across your gym, that same understanding becomes
        visibility — for every member, all in one place.
      </motion.p>
    </section>
  )
}
