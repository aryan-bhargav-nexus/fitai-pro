'use client'

import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'

const steps = [
  {
    number: '01',
    title: 'Member gets a login',
    desc: 'Gym owner creates a member account in seconds. Member receives login credentials by email.',
    detail: 'No complex setup. Just enter the member\'s name and email — FitAI Pro handles the rest.',
    mockup: (
      <div className="w-full max-w-xs mx-auto rounded-2xl overflow-hidden" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <div className="p-4 border-b border-white/5 text-center">
          <div className="font-syne font-bold text-white text-sm">FitAI Pro</div>
          <div className="text-white/30 text-xs mt-1">Member Login</div>
        </div>
        <div className="p-6 space-y-3">
          <div>
            <div className="text-white/30 text-xs mb-1.5">Email</div>
            <div className="rounded-xl px-4 py-3 text-white/60 text-sm font-mono" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>alex@gym.com</div>
          </div>
          <div>
            <div className="text-white/30 text-xs mb-1.5">Password</div>
            <div className="rounded-xl px-4 py-3 text-white/60 text-sm font-mono" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>••••••••••</div>
          </div>
          <div className="w-full py-3 rounded-xl text-center text-black font-semibold text-sm" style={{ background: 'linear-gradient(135deg, #B4FF3A, #34D399)' }}>
            Sign In →
          </div>
        </div>
      </div>
    ),
  },
  {
    number: '02',
    title: 'They upload their InBody',
    desc: 'Member logs in, enters health info and uploads a photo of their InBody report printout.',
    detail: 'Works with any InBody printout — just take a photo with your phone. AI reads every number.',
    mockup: (
      <div className="w-full max-w-xs mx-auto rounded-2xl overflow-hidden" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <div className="p-4 border-b border-white/5">
          <div className="text-white font-semibold text-sm">Upload InBody Report</div>
        </div>
        <div className="p-6">
          <div
            className="w-full h-36 rounded-xl flex flex-col items-center justify-center gap-3"
            style={{ background: 'rgba(180,255,58,0.05)', border: '2px dashed rgba(180,255,58,0.3)' }}
          >
            <div className="text-3xl">📸</div>
            <div className="text-white/40 text-xs text-center">Drag & drop or tap to upload<br />your InBody printout photo</div>
          </div>
          <div className="mt-4 py-3 w-full rounded-xl text-center font-semibold text-sm" style={{ background: 'rgba(180,255,58,0.1)', border: '1px solid rgba(180,255,58,0.3)', color: '#B4FF3A' }}>
            Choose Photo
          </div>
        </div>
      </div>
    ),
  },
  {
    number: '03',
    title: 'AI generates everything',
    desc: 'Our AI reads the InBody data and generates a complete trainer assessment, workout plan and nutrition plan in under 30 seconds.',
    detail: 'Powered by Gemini 1.5 Flash — the world\'s fastest multimodal AI model.',
    mockup: (
      <div className="w-full max-w-xs mx-auto rounded-2xl overflow-hidden" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <div className="p-6 text-center">
          <div className="mx-auto w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: 'rgba(180,255,58,0.1)', border: '1px solid rgba(180,255,58,0.3)' }}>
            <div style={{ width: 32, height: 32, border: '3px solid #B4FF3A', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          </div>
          <div className="text-white font-semibold text-sm mb-1">Generating your plans...</div>
          <div className="text-white/40 text-xs mb-4">Analysing your InBody data</div>
          <div className="space-y-2">
            {['Reading InBody report...', 'Building assessment...', 'Creating workout plan...'].map((s, i) => (
              <div key={i} className="flex items-center gap-2 text-xs" style={{ color: i === 0 ? '#B4FF3A' : 'rgba(255,255,255,0.2)' }}>
                <div className="w-1.5 h-1.5 rounded-full" style={{ background: i === 0 ? '#B4FF3A' : 'rgba(255,255,255,0.1)' }} />
                {s}
              </div>
            ))}
          </div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    ),
  },
  {
    number: '04',
    title: 'Member gets their plan',
    desc: 'Plans are displayed instantly in their personal dashboard. Trainer gets a full email report.',
    detail: 'Everything in one place — assessment, workout day by day, full nutrition plan, and an AI trainer to chat with 24/7.',
    mockup: (
      <div className="w-full max-w-xs mx-auto rounded-2xl overflow-hidden" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <div className="p-4 border-b border-white/5 flex items-center justify-between">
          <div className="text-white font-semibold text-sm">Your Plans</div>
          <div className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(180,255,58,0.15)', color: '#B4FF3A' }}>Ready ✓</div>
        </div>
        <div className="p-4 space-y-2">
          {[
            { icon: '📋', label: 'Trainer Assessment', sub: 'Personalised for your goals' },
            { icon: '🏋️', label: 'Workout Plan', sub: '5 days / week · Progressive' },
            { icon: '🥗', label: 'Nutrition Plan', sub: '2,200 kcal · High protein' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
              <div className="text-lg">{item.icon}</div>
              <div>
                <div className="text-white text-xs font-semibold">{item.label}</div>
                <div className="text-white/30 text-[10px]">{item.sub}</div>
              </div>
              <div className="ml-auto text-white/20 text-xs">→</div>
            </div>
          ))}
        </div>
      </div>
    ),
  },
]

export default function HowItWorks() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })

  return (
    <section id="how-it-works" ref={ref} className="py-24 px-4 overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-20"
        >
          <h2 className="font-syne font-black text-4xl md:text-5xl text-white mb-4">
            How it works
          </h2>
          <p className="text-white/50 text-lg">Four simple steps. Under two minutes.</p>
        </motion.div>

        <div className="space-y-24">
          {steps.map((step, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 40 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: i * 0.15 }}
              className={`grid md:grid-cols-2 gap-12 items-center ${i % 2 === 1 ? 'md:[direction:rtl]' : ''}`}
            >
              <div className={i % 2 === 1 ? 'md:[direction:ltr]' : ''}>
                <div
                  className="inline-block font-mono text-sm font-bold px-3 py-1 rounded-full mb-4"
                  style={{ background: 'rgba(180,255,58,0.1)', color: '#B4FF3A', border: '1px solid rgba(180,255,58,0.2)' }}
                >
                  Step {step.number}
                </div>
                <h3 className="font-syne font-black text-3xl text-white mb-4">{step.title}</h3>
                <p className="text-white/60 text-lg leading-relaxed mb-4">{step.desc}</p>
                <p className="text-white/30 text-sm leading-relaxed">{step.detail}</p>
              </div>
              <div className={i % 2 === 1 ? 'md:[direction:ltr]' : ''}>{step.mockup}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
