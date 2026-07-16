'use client'

import { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'

type Tab = 'assessment' | 'workout' | 'nutrition' | 'feasibility' | 'ai'

const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: 'assessment', label: 'Assessment', icon: '🧬' },
  { id: 'workout', label: 'Workout', icon: '🏋️' },
  { id: 'nutrition', label: 'Nutrition', icon: '🥗' },
  { id: 'feasibility', label: 'Goal check', icon: '🎯' },
  { id: 'ai', label: 'AI assistant', icon: '💬' },
]

const bodyStats = [
  { k: 'Weight', v: '92 kg' },
  { k: 'Body fat', v: '27%' },
  { k: 'Muscle mass', v: '34 kg' },
  { k: 'BMR', v: '1,880 kcal' },
]

const workout = [
  { day: 'Mon', focus: 'Upper push', items: 'Incline DB press · Shoulder press · Cable fly · Triceps rope' },
  { day: 'Tue', focus: 'Lower', items: 'Goblet squat · Romanian deadlift · Leg press · Calf raise' },
  { day: 'Wed', focus: 'Active recovery', items: '30 min brisk walk · Mobility · Core circuit' },
  { day: 'Thu', focus: 'Upper pull', items: 'Lat pulldown · Seated row · Face pull · DB curl' },
  { day: 'Fri', focus: 'Full body + cardio', items: 'Kettlebell swing · Split squat · 20 min intervals' },
]

const meals = [
  {
    meal: 'Breakfast',
    kcal: '420 kcal',
    options: ['Moong dal chilla + mint chutney', 'Vegetable poha + peanuts', 'Besan cheela + curd-free tomato dip'],
  },
  {
    meal: 'Lunch',
    kcal: '620 kcal',
    options: ['Rajma + brown rice + salad', 'Chana masala + 2 phulka + cucumber', 'Tofu bhurji + jeera rice'],
  },
  {
    meal: 'Snack',
    kcal: '260 kcal',
    options: ['Roasted chana + fruit', 'Sprout chaat', 'Peanut butter on multigrain toast'],
  },
  {
    meal: 'Dinner',
    kcal: '520 kcal',
    options: ['Paneer-free soy curry + roti', 'Mixed dal + sautéed veg', 'Vegetable khichdi + salad'],
  },
]

const macros = [
  { k: 'Calories', v: '1,820 / day', c: '#22D3EE' },
  { k: 'Protein', v: '135 g', c: '#3B82F6' },
  { k: 'Carbs', v: '190 g', c: '#8B5CF6' },
  { k: 'Fats', v: '52 g', c: '#22D3EE' },
]

const chat = [
  { role: 'user', text: 'Can I swap the rajma lunch for something lighter?' },
  {
    role: 'ai',
    text: 'Sure. Try the tofu bhurji with jeera rice option — similar protein, a little lighter on carbs, and it fits your vegetarian, lactose-free preferences. Want me to rebalance your dinner to keep you on target?',
  },
]

export default function DemoExperience() {
  const [tab, setTab] = useState<Tab>('assessment')

  return (
    <main className="bg-black min-h-screen">
      <nav className="fixed top-0 left-0 right-0 z-50 px-5 py-4 flex items-center justify-between" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(16px)' }}>
        <Link href="/" className="font-syne font-black text-2xl sm:text-3xl" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Vytal
        </Link>
        <Link href="/gyms-legacy" className="text-sm text-white/60 hover:text-white transition-colors">Book a demo</Link>
      </nav>

      <div className="max-w-4xl mx-auto px-5 pt-28 pb-24">
        <div className="text-center mb-8">
          <span
            className="inline-block px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest mb-4"
            style={{ background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.4)', color: '#a78bfa' }}
          >
            Sample data — illustrative only
          </span>
          <h1 className="font-syne font-black text-3xl sm:text-4xl text-white mb-3">See what a Vytal plan looks like</h1>
          <p className="text-white/55 text-sm max-w-xl mx-auto">
            This is a fictional example built to show the output. Real plans are generated from each
            person&rsquo;s own body composition report.
          </p>
        </div>

        {/* profile card */}
        <div className="rounded-2xl p-5 sm:p-6 mb-6" style={{ background: 'rgba(13,13,13,0.9)', border: '1px solid #1a1a1a' }}>
          <div className="flex flex-wrap items-center gap-4 justify-between">
            <div>
              <div className="text-white font-semibold text-lg">Alex — sample member</div>
              <div className="text-white/40 text-sm">28 · Male · 180 cm · Goal: fat loss + retain muscle</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {bodyStats.map((s) => (
                <div key={s.k} className="rounded-lg px-3 py-2 text-center" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                  <div className="text-white/35 text-[10px] uppercase tracking-wider">{s.k}</div>
                  <div className="text-white text-sm font-semibold">{s.v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* tabs */}
        <div className="flex flex-wrap gap-2 mb-5">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="px-4 py-2 rounded-full text-sm font-medium transition-colors"
              style={
                tab === t.id
                  ? { background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', color: '#000' }
                  : { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)' }
              }
            >
              <span className="mr-1">{t.icon}</span>{t.label}
            </button>
          ))}
        </div>

        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-2xl p-6 sm:p-8"
          style={{ background: 'rgba(13,13,13,0.9)', border: '1px solid #1a1a1a' }}
        >
          {tab === 'assessment' && (
            <div className="space-y-4">
              <h2 className="text-white font-syne font-bold text-xl">Fitness assessment</h2>
              <p className="text-white/60 text-sm leading-relaxed">
                Alex is carrying higher body fat with a solid muscle base. The priority is a moderate
                calorie deficit that protects lean mass, paired with resistance training 4&ndash;5 days a
                week and daily steps for recovery and adherence.
              </p>
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  { k: 'Focus', v: 'Fat loss, retain muscle' },
                  { k: 'Training split', v: '4–5 days / week' },
                  { k: 'Weekly target', v: '~0.7% bodyweight' },
                ].map((x) => (
                  <div key={x.k} className="rounded-xl p-4" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                    <div className="text-white/35 text-[11px] uppercase tracking-wider mb-1">{x.k}</div>
                    <div className="text-white text-sm font-semibold">{x.v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'workout' && (
            <div className="space-y-3">
              <h2 className="text-white font-syne font-bold text-xl mb-2">Weekly workout plan</h2>
              {workout.map((w) => (
                <div key={w.day} className="rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                  <div className="flex items-center gap-3 sm:w-40 shrink-0">
                    <span className="w-9 h-9 rounded-lg flex items-center justify-center text-black text-xs font-bold" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>{w.day}</span>
                    <span className="text-white text-sm font-semibold">{w.focus}</span>
                  </div>
                  <span className="text-white/50 text-sm">{w.items}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'nutrition' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-white font-syne font-bold text-xl">Nutrition plan</h2>
                <span className="text-white/40 text-xs">Vegetarian · Lactose intolerant · Indian food · 4 meals/day</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {macros.map((m) => (
                  <div key={m.k} className="rounded-xl p-4 text-center" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                    <div className="text-white/35 text-[11px] uppercase tracking-wider mb-1">{m.k}</div>
                    <div className="text-sm font-bold" style={{ color: m.c }}>{m.v}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                {meals.map((m) => (
                  <div key={m.meal} className="rounded-xl p-4" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white font-semibold text-sm">{m.meal}</span>
                      <span className="text-[#22D3EE] text-xs font-medium">{m.kcal}</span>
                    </div>
                    <div className="grid sm:grid-cols-3 gap-2">
                      {m.options.map((o, i) => (
                        <div key={i} className="rounded-lg px-3 py-2 text-white/60 text-xs" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #161616' }}>
                          <span className="text-white/30 mr-1">Option {i + 1}</span><br />{o}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-white/25 text-[11px]">3 options per meal, kept within a set monthly food budget.</p>
            </div>
          )}

          {tab === 'feasibility' && (
            <div className="space-y-4">
              <h2 className="text-white font-syne font-bold text-xl">Goal feasibility check</h2>
              <p className="text-white/60 text-sm leading-relaxed">
                When Alex asked to lose 20&nbsp;kg in 8 weeks, Vytal flagged it rather than pretending it
                was achievable:
              </p>
              <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.25)' }}>
                <span className="text-lg mt-0.5" style={{ color: '#f87171' }}>⚠</span>
                <p className="text-white/60 text-sm">Not realistic or safe in 8 weeks — that pace risks muscle loss and is hard to sustain.</p>
              </div>
              <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.25)' }}>
                <span className="text-lg mt-0.5" style={{ color: '#22D3EE' }}>✓</span>
                <p className="text-white/60 text-sm">Suggested: aim for ~5&ndash;6 months at a steady rate, with a plan built to protect muscle.</p>
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <h2 className="text-white font-syne font-bold text-xl">24/7 AI assistant</h2>
              <div className="space-y-3">
                {chat.map((c, i) => (
                  <div key={i} className={`flex ${c.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className="max-w-[80%] rounded-2xl px-4 py-3 text-sm"
                      style={
                        c.role === 'user'
                          ? { background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', color: '#000' }
                          : { background: '#0a0a0a', border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.7)' }
                      }
                    >
                      {c.text}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-white/25 text-[11px]">Members can ask about their plan any time and get context-aware answers.</p>
            </div>
          )}
        </motion.div>

        {/* disclaimer + CTA */}
        <div className="mt-8 rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #161616' }}>
          <p className="text-white/40 text-xs leading-relaxed">
            This sample uses fictional data for illustration. Vytal is an AI-powered fitness assistant,
            not a medical service, and nothing here is certified medical, nutritional, or health advice.
            Always consult a qualified professional before starting any workout or diet.
          </p>
        </div>

        <div className="text-center mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/gyms-legacy" className="px-7 py-3.5 rounded-full font-semibold text-black text-sm" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.35)' }}>
            Book a live demo →
          </Link>
          <Link href="/signup" className="px-7 py-3.5 rounded-full font-semibold text-white text-sm" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.15)' }}>
            Get started
          </Link>
        </div>
      </div>
    </main>
  )
}
