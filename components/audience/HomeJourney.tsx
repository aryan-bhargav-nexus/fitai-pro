'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { motion, useInView } from 'framer-motion'

// A card that tilts in 3D toward the cursor.
function TiltCard({ children, className, style, glow }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; glow?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [t, setT] = useState({ rx: 0, ry: 0 })
  const onMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    setT({ rx: -py * 9, ry: px * 9 })
  }
  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() => setT({ rx: 0, ry: 0 })}
      className={className}
      style={{
        transform: `perspective(900px) rotateX(${t.rx}deg) rotateY(${t.ry}deg)`,
        transition: 'transform 0.15s ease-out',
        boxShadow: glow ? `0 0 40px ${glow}` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

const steps = [
  { n: '01', icon: '📷', title: 'Scan your body', desc: 'Upload one InBody scan. Vytal instantly reads every metric — body fat, muscle mass, BMR, visceral fat and more.', accent: '#3B82F6' },
  { n: '02', icon: '🧠', title: 'AI builds your entire plan', desc: 'In about 30 seconds you get a personalised workout plan, allergen-safe nutrition, and an honest fitness assessment — from your real numbers.', accent: '#22D3EE' },
  { n: '03', icon: '💬', title: 'Train with a 24/7 coach', desc: 'Follow your plan and ask your AI coach anything, anytime. Re-scan to track progress and let it adapt with you.', accent: '#60A5FA' },
]

const features = [
  { icon: '⚡', title: 'Plans in 30 seconds', desc: 'No forms, no waiting. One scan turns into a full plan.' },
  { icon: '📊', title: 'Built on your real body', desc: 'Every plan starts from your actual InBody metrics, not guesswork.' },
  { icon: '🥗', title: 'Allergen-safe nutrition', desc: 'Meals that respect your diet and every allergy you flag.' },
  { icon: '🎯', title: 'Honest goal checks', desc: 'It tells you if a goal and timeline are realistic — before you get hurt.' },
  { icon: '💬', title: '24/7 AI coach', desc: 'Ask about form, swaps or motivation, any time of day.' },
  { icon: '📈', title: 'Progress tracking', desc: 'Re-scan over time and watch your numbers move.' },
]

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40, rotateX: -12 }}
      animate={inView ? { opacity: 1, y: 0, rotateX: 0 } : {}}
      transition={{ duration: 0.6, delay }}
      style={{ transformPerspective: 1000 }}
    >
      {children}
    </motion.div>
  )
}

export default function HomeJourney() {
  return (
    <>
      {/* WHAT IS VYTAL */}
      <section className="py-24 px-4" style={{ background: '#060606' }}>
        <div className="max-w-3xl mx-auto text-center">
          <Reveal>
            <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#22D3EE' }}>What is Vytal</div>
            <h2 className="font-syne font-black text-3xl md:text-5xl text-white leading-tight mb-5">
              A personal trainer, nutritionist and coach — in one app.
            </h2>
            <p className="text-white/50 text-lg leading-relaxed">
              Vytal reads your InBody scan and uses AI to build a workout plan, nutrition plan and fitness assessment made entirely around your body — then coaches you 24/7. What used to take a trainer hours takes 30 seconds.
            </p>
          </Reveal>
        </div>
      </section>

      {/* HOW IT WORKS — 3D journey */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="text-center mb-16">
              <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>How it works</div>
              <h2 className="font-syne font-black text-3xl md:text-5xl text-white">From scan to plan in three steps</h2>
            </div>
          </Reveal>

          <div className="grid md:grid-cols-3 gap-6">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.12}>
                <TiltCard
                  className="rounded-3xl p-8 h-full relative overflow-hidden"
                  style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}
                  glow={`${s.accent}22`}
                >
                  <div
                    className="absolute -top-10 -right-8 w-40 h-40 rounded-full pointer-events-none"
                    style={{ background: `radial-gradient(circle, ${s.accent}22 0%, transparent 70%)` }}
                  />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-6">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl"
                        style={{ background: `${s.accent}18`, border: `1px solid ${s.accent}55` }}
                      >
                        {s.icon}
                      </div>
                      <span className="font-syne font-black text-4xl" style={{ color: `${s.accent}44` }}>{s.n}</span>
                    </div>
                    <h3 className="font-syne font-bold text-xl text-white mb-2">{s.title}</h3>
                    <p className="text-white/50 text-sm leading-relaxed">{s.desc}</p>
                  </div>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-24 px-4" style={{ background: '#060606' }}>
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="text-center mb-16">
              <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#22D3EE' }}>Why Vytal</div>
              <h2 className="font-syne font-black text-3xl md:text-5xl text-white">Everything, tailored to your body</h2>
            </div>
          </Reveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <Reveal key={i} delay={(i % 3) * 0.08}>
                <TiltCard className="rounded-2xl p-6 h-full" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
                  <div className="text-2xl mb-3">{f.icon}</div>
                  <div className="font-syne font-bold text-white mb-1">{f.title}</div>
                  <p className="text-white/50 text-sm leading-relaxed">{f.desc}</p>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CLOSING CTA */}
      <section className="py-28 px-4">
        <Reveal>
          <div
            className="max-w-3xl mx-auto text-center rounded-3xl p-12 relative overflow-hidden"
            style={{ background: '#0b0b0b', border: '1px solid #1a1a1a' }}
          >
            <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 0%, rgba(59,130,246,0.18) 0%, transparent 70%)' }} />
            <div className="relative z-10">
              <h2 className="font-syne font-black text-3xl md:text-5xl text-white mb-4">See your plan in 30 seconds</h2>
              <p className="text-white/50 mb-8 max-w-lg mx-auto">Try your first scan free — no card needed — and watch Vytal build a plan around your body.</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link href="/try" className="px-8 py-4 rounded-full font-bold text-black text-base" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 40px rgba(59,130,246,0.4)' }}>
                  Try your first scan free →
                </Link>
                <Link href="/individuals" className="px-8 py-4 rounded-full font-semibold text-white text-base" style={{ border: '1px solid #2a2a2a' }}>
                  See plans &amp; pricing
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  )
}
