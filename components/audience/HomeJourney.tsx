'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence, useInView } from 'framer-motion'

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay }}
    >
      {children}
    </motion.div>
  )
}

/* ---------- Product-preview mockups for each step ---------- */

function ScanVisual() {
  const rows = [
    { label: 'Body Fat', value: '18.2%' },
    { label: 'Skeletal Muscle', value: '34.5 kg' },
    { label: 'BMR', value: '1,720 kcal' },
    { label: 'Overall Score', value: '79' },
  ]
  return (
    <div className="w-full max-w-sm mx-auto rounded-2xl p-6 relative overflow-hidden" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
      <motion.div
        className="absolute left-0 right-0 h-16 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, transparent, rgba(59,130,246,0.18), transparent)' }}
        animate={{ top: ['-10%', '110%'] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
      />
      <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#3B82F6' }}>Body Composition</div>
      <div className="space-y-3 relative z-10">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between">
            <span className="text-white/50 text-sm">{r.label}</span>
            <span className="font-mono font-bold text-white">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function PlanVisual() {
  const cards = [
    { icon: '🏋️', title: 'Workout Plan', sub: '4-day split · progressive overload' },
    { icon: '🥗', title: 'Nutrition Plan', sub: '2,650 kcal · allergen-safe' },
    { icon: '📋', title: 'Assessment', sub: 'Goal feasibility: realistic ✓' },
  ]
  return (
    <div className="w-full max-w-sm mx-auto space-y-3">
      {cards.map((c, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15 + i * 0.15, duration: 0.4 }}
          className="rounded-2xl p-4 flex items-center gap-4"
          style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}
        >
          <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl" style={{ background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.3)' }}>{c.icon}</div>
          <div>
            <div className="text-white font-semibold text-sm">{c.title}</div>
            <div className="text-white/40 text-xs">{c.sub}</div>
          </div>
          <span className="ml-auto text-[#22D3EE]">✓</span>
        </motion.div>
      ))}
    </div>
  )
}

function CoachVisual() {
  return (
    <div className="w-full max-w-sm mx-auto rounded-2xl p-5 space-y-3" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="ml-auto max-w-[80%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
        How do I fix my squat depth?
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="max-w-[85%] rounded-2xl rounded-bl-md px-4 py-2.5 text-sm text-white/70" style={{ background: '#151515', border: '1px solid #1f1f1f' }}>
        Add box squats to a target you can hit with a flat back, then lower it 2cm each week. I&apos;ve slotted them into your Monday session. 💪
      </motion.div>
    </div>
  )
}

const STEPS = [
  { n: '01', title: 'Upload your report', desc: 'Upload your body composition report. Vytal instantly reads every metric — body fat, muscle, BMR and more.', accent: '#3B82F6', Visual: ScanVisual },
  { n: '02', title: 'AI builds your entire plan', desc: 'In ~30 seconds you get personalised workout guidance, allergen-safe nutrition and an honest assessment — from your real numbers.', accent: '#22D3EE', Visual: PlanVisual },
  { n: '03', title: 'Train with a 24/7 AI assistant', desc: 'Follow your plan and ask your AI assistant anything, anytime. Re-upload a new report to track progress.', accent: '#60A5FA', Visual: CoachVisual },
]

function InteractiveWalkthrough() {
  const [active, setActive] = useState(0)

  // Auto-advance; resets whenever `active` changes (including manual clicks).
  useEffect(() => {
    const id = setTimeout(() => setActive(a => (a + 1) % STEPS.length), 5000)
    return () => clearTimeout(id)
  }, [active])

  const step = STEPS[active]
  const ActiveVisual = step.Visual

  return (
    <div className="grid lg:grid-cols-2 gap-10 items-center">
      {/* Step selector */}
      <div className="space-y-3">
        {STEPS.map((s, i) => {
          const on = i === active
          return (
            <button
              key={s.n}
              onClick={() => setActive(i)}
              className="w-full text-left rounded-2xl p-5 transition-all duration-300 flex items-start gap-4"
              style={{
                background: on ? `${s.accent}12` : '#0d0d0d',
                border: `1px solid ${on ? `${s.accent}88` : '#1a1a1a'}`,
              }}
            >
              <span className="font-syne font-black text-2xl shrink-0" style={{ color: on ? s.accent : 'rgba(255,255,255,0.2)' }}>{s.n}</span>
              <div>
                <div className="font-syne font-bold text-lg text-white">{s.title}</div>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.p
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="text-white/50 text-sm leading-relaxed mt-1 overflow-hidden"
                    >
                      {s.desc}
                    </motion.p>
                  )}
                </AnimatePresence>
                {/* progress bar under active step */}
                {on && (
                  <div className="mt-3 h-0.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
                    <motion.div key={active} initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 5, ease: 'linear' }} style={{ height: '100%', background: s.accent }} />
                  </div>
                )}
              </div>
            </button>
          )
        })}
      </div>

      {/* 3D stage */}
      <div style={{ perspective: 1200 }} className="min-h-[280px] flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, rotateY: 35, y: 20 }}
            animate={{ opacity: 1, rotateY: 0, y: 0 }}
            exit={{ opacity: 0, rotateY: -35, y: -20 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="w-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <ActiveVisual />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

const features = [
  { icon: '⚡', title: 'Plans in 30 seconds', desc: 'One scan turns into a full plan — no forms, no waiting.' },
  { icon: '📊', title: 'Built on your real body', desc: 'Every plan starts from your actual body composition metrics.' },
  { icon: '🥗', title: 'Allergen-safe nutrition', desc: 'Meals that respect your diet and every allergy you flag.' },
  { icon: '🎯', title: 'Honest goal checks', desc: 'It tells you if a goal and timeline are realistic.' },
  { icon: '💬', title: '24/7 AI assistant', desc: 'Ask about form, swaps or motivation, any time.' },
  { icon: '📈', title: 'Progress tracking', desc: 'Re-scan over time and watch your numbers move.' },
]

export default function HomeJourney() {
  return (
    <>
      {/* WHAT IS VYTAL */}
      <section className="py-24 px-4" style={{ background: '#060606' }}>
        <div className="max-w-3xl mx-auto text-center">
          <Reveal>
            <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#22D3EE' }}>The problem</div>
            <h2 className="font-syne font-black text-3xl md:text-5xl text-white leading-tight mb-5">
              Every member wants a plan built for them. You can&rsquo;t hire enough trainers for that.
            </h2>
            <p className="text-white/50 text-lg leading-relaxed">
              So most members get a generic plan, stop seeing results, and cancel. Vytal fixes that: it turns each member&rsquo;s body composition report into a personalised workout, nutrition plan and 24/7 AI assistant in 30 seconds — giving every member the individual attention that keeps them progressing and renewing, without growing your team.
            </p>
          </Reveal>
        </div>
      </section>

      {/* INTERACTIVE WALKTHROUGH */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="text-center mb-14">
              <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>How it works</div>
              <h2 className="font-syne font-black text-3xl md:text-5xl text-white">See it work, step by step</h2>
              <p className="text-white/40 mt-3 text-sm">Tap a step to explore — or watch it play through.</p>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <InteractiveWalkthrough />
          </Reveal>
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-24 px-4" style={{ background: '#060606' }}>
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="text-center mb-16">
              <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#22D3EE' }}>Features</div>
              <h2 className="font-syne font-black text-3xl md:text-5xl text-white">Everything, tailored to your body</h2>
            </div>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <Reveal key={i} delay={(i % 3) * 0.08}>
                <div className="rounded-2xl p-6 h-full transition-colors duration-300 hover:border-white/20" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
                  <div className="text-2xl mb-3">{f.icon}</div>
                  <div className="font-syne font-bold text-white mb-1">{f.title}</div>
                  <p className="text-white/50 text-sm leading-relaxed">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CLOSING CTA */}
      <section className="py-28 px-4">
        <Reveal>
          <div className="max-w-3xl mx-auto text-center rounded-3xl p-12 relative overflow-hidden" style={{ background: '#0b0b0b', border: '1px solid #1a1a1a' }}>
            <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 0%, rgba(59,130,246,0.18) 0%, transparent 70%)' }} />
            <div className="relative z-10">
              <h2 className="font-syne font-black text-3xl md:text-5xl text-white mb-4">Personalize every member — in 30 seconds</h2>
              <p className="text-white/50 mb-8 max-w-lg mx-auto">Book a live demo and watch Vytal build a full plan from one member&rsquo;s body composition report.</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link href="/gyms" className="px-8 py-4 rounded-full font-bold text-black text-base" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 40px rgba(59,130,246,0.4)' }}>
                  Book a Live Demo →
                </Link>
                <Link href="#founding-partner" className="px-8 py-4 rounded-full font-semibold text-white text-base" style={{ border: '1px solid #2a2a2a' }}>
                  Become a Founding Partner
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  )
}
