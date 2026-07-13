'use client'

import { useEffect, useRef, useState, type ComponentType } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import DataContextMock from '../mocks/DataContextMock'
import WeeklyCheckInMock from '../mocks/WeeklyCheckInMock'
import EmergingPatternMock from '../mocks/EmergingPatternMock'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// The immersive Member Experience sequence (Website Phase 3). Desktop: a
// sticky product stage on the right crossfades between states as the
// visitor scrolls past each narrative step on the left — driven entirely
// by Framer Motion's IntersectionObserver-backed onViewportEnter, never a
// manual scroll-position calculation or scroll-hijack. Mobile: no sticky
// mechanic at all — each step's copy is followed immediately by its own
// mock in normal document flow (Part 26).
//
// Arjun Journey Compression (3-beat pass): the original 6-step sequence
// (BCA / Assessment / Workout / Nutrition / Check-ins / Pattern) is
// compressed into 3 decisive beats — Data+Context, New Events, Emerging
// Pattern — reusing the identical sticky-crossfade/mobile-flow architecture
// unchanged (only STEPS shrank), per the explicit instruction to reuse
// rather than rebuild. Beat 1 uses a new compact summary mock
// (DataContextMock) covering what 4 separate full-detail mocks previously
// demonstrated one at a time; Beats 2-3 reuse WeeklyCheckInMock and
// EmergingPatternMock unchanged — both already told exactly this part of
// the story on their own. BcaMock/AssessmentMock/WorkoutPlanMock/
// NutritionPlanMock remain in the repository (still real, working
// components, still reused by memberStory-driven data), simply no longer
// part of this specific scroll sequence.

interface Step {
  id: string
  eyebrow: string
  headline: string
  support: string
  Mock: ComponentType
}

const STEPS: Step[] = [
  {
    id: 'data-context', eyebrow: 'Start with the member', headline: 'Real information, connected into context.',
    support: 'Body composition, fitness assessment, training and nutrition all build from the same connected member context — not separate, disconnected tools.',
    Mock: DataContextMock,
  },
  {
    id: 'new-events', eyebrow: 'The member keeps changing', headline: 'Vytal keeps listening after the plan is set.',
    support: 'Weekly check-ins add new information about recovery, energy, and adherence — every week adds to what Vytal understands.',
    Mock: WeeklyCheckInMock,
  },
  {
    id: 'pattern', eyebrow: 'Context builds over time', headline: 'One check-in is data. A pattern is intelligence.',
    support: 'As check-ins and activity accumulate, Vytal can identify meaningful changes that isolated records would miss.',
    Mock: EmergingPatternMock,
  },
]

function NarrativeBlock({ step, index, onActivate }: { step: Step; index: number; onActivate: (i: number) => void }) {
  const reduceMotion = useReducedMotion()
  const StepMock = step.Mock

  return (
    <div className="relative min-h-[40vh] md:min-h-[54vh] flex items-center py-8 md:py-0">
      {/* Activation sentinel — fires when roughly half of THIS step's own
          block is on screen. Replaces the earlier thin-line + narrow
          (-45%/-45%) viewport-center-band technique, which relied on a 1px
          line reliably sweeping through a fixed ~10vh window; once the
          3-beat compression shortened blocks and tightened the gaps
          between them, that band became unreliable and left the desktop
          stage stuck on Beat 1. Tying activation to `amount` (fraction of
          the block itself visible) instead of a fixed viewport slice stays
          correct at any block height. Re-fires every pass (no `once`), so
          scrolling back up correctly re-activates an earlier beat. */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        onViewportEnter={() => onActivate(index)}
        viewport={{ amount: 0.5 }}
      />

      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }}
        transition={{ duration: 0.6 }}
        className="max-w-md mx-auto md:mx-0 text-center md:text-left"
      >
        <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#22D3EE' }}>{step.eyebrow}</div>
        <h3 className="font-syne font-black text-2xl sm:text-3xl text-white mb-4 leading-tight">{step.headline}</h3>
        <p className="text-white/50 text-sm sm:text-base leading-relaxed">{step.support}</p>

        {/* Mobile only — no sticky stage exists below md, so the mock
            follows its own step directly in normal flow. */}
        <div className="md:hidden mt-8">
          <StepMock />
        </div>
      </motion.div>
    </div>
  )
}

export default function MemberExperienceSection() {
  const [activeStep, setActiveStep] = useState(0)
  const [sectionVisible, setSectionVisible] = useState(false)
  const reduceMotion = useReducedMotion()
  const ActiveMock = STEPS[activeStep].Mock
  const sectionRef = useRef<HTMLElement>(null)

  // Mobile progress pill (Part 17/18) should only occupy screen space while
  // this section is actually the thing the visitor is scrolling through —
  // a single IntersectionObserver (event-driven, not a scroll listener) on
  // the section itself, not the per-step sentinels above.
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setSectionVisible(entry.isIntersecting),
      { rootMargin: '-15% 0px -15% 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} id="member-experience" className="relative isolate w-full py-16 md:py-24 px-4 sm:px-6" style={{ background: '#060606' }}>
      <StoryAtmosphere act={2} />
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16 md:mb-20">
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>How Vytal builds understanding</div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white">From first scan to an emerging pattern</h2>
        </div>

        {/* Mobile-only story-progress affordance — reuses the exact same
            `activeStep` state the sentinel elements below already maintain
            (that tracking was never md-gated), so this costs no new scroll
            logic beyond the single visibility observer above. Only rendered
            while the section is on screen, so it never lingers into later
            sections of the page. */}
        <AnimatePresence>
          {sectionVisible && (
            <motion.div
              className="md:hidden fixed right-3 bottom-24 z-40 flex flex-col items-center gap-1.5 rounded-full px-2 py-3 pointer-events-none"
              style={{ background: 'rgba(10,10,10,0.7)', border: '1px solid #1a1a1a', backdropFilter: 'blur(8px)' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              aria-hidden="true"
            >
              {STEPS.map((s, i) => (
                <span
                  key={s.id}
                  className="rounded-full transition-all duration-300"
                  style={{
                    width: i === activeStep ? 6 : 4,
                    height: i === activeStep ? 6 : 4,
                    background: i === activeStep ? '#3B82F6' : '#2a2a2a',
                  }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid md:grid-cols-2 gap-12 md:gap-16">
          <div>
            {STEPS.map((step, i) => (
              <NarrativeBlock key={step.id} step={step} index={i} onActivate={setActiveStep} />
            ))}
          </div>

          {/* Desktop-only sticky product stage — no sticky mechanic is
              attempted on mobile at all (Part 26). */}
          <div className="hidden md:block">
            <div className="sticky top-28">
              <AnimatePresence mode="wait">
                <motion.div
                  key={STEPS[activeStep].id}
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: 0.35 }}
                >
                  <ActiveMock />
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-center gap-2 mt-6" aria-hidden="true">
                {STEPS.map((s, i) => (
                  <span
                    key={s.id}
                    className="h-1 rounded-full transition-all duration-300"
                    style={{ width: i === activeStep ? 20 : 6, background: i === activeStep ? '#3B82F6' : '#1a1a1a' }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
