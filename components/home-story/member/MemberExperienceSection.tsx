'use client'

import { useEffect, useRef, useState, type ComponentType } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import BcaMock from '../mocks/BcaMock'
import AssessmentMock from '../mocks/AssessmentMock'
import WorkoutPlanMock from '../mocks/WorkoutPlanMock'
import NutritionPlanMock from '../mocks/NutritionPlanMock'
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

interface Step {
  id: string
  eyebrow: string
  headline: string
  support: string
  Mock: ComponentType
}

const STEPS: Step[] = [
  {
    id: 'bca', eyebrow: 'Start with the member', headline: 'Understand where they are today.',
    support: 'Vytal turns body-composition data into structured context for personalization.',
    Mock: BcaMock,
  },
  {
    id: 'assessment', eyebrow: 'Turn data into context', headline: 'A plan should begin with understanding.',
    support: "Vytal uses the member's profile, goals, and body-composition data to create a structured fitness assessment.",
    Mock: AssessmentMock,
  },
  {
    id: 'workout', eyebrow: 'Personalized training', headline: 'Built around the member. Not the average user.',
    support: "Training structure is built around the member's goals, experience, availability, and current fitness context.",
    Mock: WorkoutPlanMock,
  },
  {
    id: 'nutrition', eyebrow: 'Connected personalization', headline: 'The same member. The same context.',
    support: "Nutrition recommendations are built around the member's goals, preferences, and fitness context.",
    Mock: NutritionPlanMock,
  },
  {
    id: 'checkins', eyebrow: 'The member keeps changing', headline: 'A plan is only the beginning.',
    support: 'Weekly check-ins add new information about recovery, energy, adherence, and the member experience.',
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
    <div className="relative min-h-[55vh] md:min-h-[70vh] flex items-center py-8 md:py-0">
      {/* Invisible sentinel — marks this step "active" for the desktop
          sticky stage whenever it crosses the vertical center band of the
          viewport. Re-fires on every pass (no `once`), so scrolling back up
          correctly re-activates an earlier step's product state. */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-x-0 top-1/2 h-px pointer-events-none"
        onViewportEnter={() => onActivate(index)}
        viewport={{ margin: '-45% 0px -45% 0px' }}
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
