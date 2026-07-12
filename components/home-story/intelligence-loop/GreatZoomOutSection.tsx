'use client'

import { useRef } from 'react'
import { motion, useScroll, useTransform, useReducedMotion, type MotionStyle, type MotionValue } from 'framer-motion'
import GymOwnerRecapCard from './GymOwnerRecapCard'
import { INTELLIGENCE_LOOP_STAGES, LOOP_CLOSURE_TARGET_ID, LOOP_CLOSURE_LABEL, type LoopStage } from '@/lib/home-story/intelligenceLoop'

// Website Phase 6 — The Great Zoom Out. Begins exactly where Phase 5's Gym
// Owner Experience ended and pulls the visitor back to reveal the complete
// Vytal Intelligence Loop. Desktop gets a pinned, scroll-driven "camera
// pullback" (useScroll + useTransform, transform/opacity only — no browser
// zoom, no scroll hijack: the user's scroll position always maps 1:1 to
// progress, and normal scrolling resumes automatically once the tall
// wrapper's scroll range is exhausted). Mobile gets a deliberately
// different, non-sticky progressive reveal in natural document flow
// (Part 27-29) using the exact same 7-stage data.
//
// Loop closure accuracy (Phase 6 Part 26): reading lib/services/
// memberState.ts's computeStatePatch confirmed intelligence.acknowledged/
// actioned/dismissed are NOT among the event types that update member_state
// (its switch statement has no case for them; they fall through to
// `default: return null`). So the loop does NOT visually connect
// "Human Action" back into "Structured Context" — it closes into
// "New Member Events" instead (LOOP_CLOSURE_TARGET_ID), reflecting that a
// workflow action is recorded but it's the member's own continuing activity
// that feeds new context back into the system. See lib/home-story/
// intelligenceLoop.ts for the full audit trail.

const ELLIPSE_RX = 40
const ELLIPSE_RY = 34
const CENTER_X = 50
const CENTER_Y = 48

function nodePosition(index: number, total: number) {
  const angle = -Math.PI / 2 + (index / total) * 2 * Math.PI
  return {
    x: CENTER_X + ELLIPSE_RX * Math.cos(angle),
    y: CENTER_Y + ELLIPSE_RY * Math.sin(angle),
  }
}

const NODE_POSITIONS = INTELLIGENCE_LOOP_STAGES.map((_, i) => nodePosition(i, INTELLIGENCE_LOOP_STAGES.length))
const FORWARD_PATH = NODE_POSITIONS.map(p => `${p.x},${p.y}`).join(' L ')
const closureFrom = NODE_POSITIONS[INTELLIGENCE_LOOP_STAGES.length - 1]
const closureTo = NODE_POSITIONS[INTELLIGENCE_LOOP_STAGES.findIndex(s => s.id === LOOP_CLOSURE_TARGET_ID)]
const CLOSURE_PATH = `M ${closureFrom.x},${closureFrom.y} Q ${CENTER_X},${CENTER_Y} ${closureTo.x},${closureTo.y}`

function LoopNode({ stage, style }: { stage: LoopStage; style: MotionStyle }) {
  const pos = NODE_POSITIONS[stage.index]
  return (
    <motion.div
      className="absolute w-[128px] sm:w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-xl p-2.5 sm:p-3 text-center"
      style={{ left: `${pos.x}%`, top: `${pos.y}%`, background: '#111', border: '1px solid #1a1a1a', ...style }}
    >
      <div className="font-mono text-[10px]" style={{ color: '#22D3EE' }}>{String(stage.index + 1).padStart(2, '0')}</div>
      <div className="text-white text-xs sm:text-[13px] font-semibold mt-0.5">{stage.label}</div>
    </motion.div>
  )
}

function DesktopZoomOutStage() {
  const reduceMotion = useReducedMotion()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: wrapperRef, offset: ['start start', 'end end'] })

  // Act I: the recap card dominates the viewport, centered, then fades as
  // the pullback begins.
  const recapOpacity = useTransform(scrollYProgress, [0, 0.1, 0.26], [1, 1, 0])
  const recapScale = useTransform(scrollYProgress, [0, 0.26], [1, 0.85])
  const departureCaptionOpacity = useTransform(scrollYProgress, [0, 0.06, 0.16], [1, 1, 0])

  // Act II: "the system behind Vytal" copy, then each ring node.
  const revealCopyOpacity = useTransform(scrollYProgress, [0.14, 0.24], [0, 1])
  const revealCopyY = useTransform(scrollYProgress, [0.14, 0.24], [16, 0])

  // Act III: connecting paths + final payoff.
  const forwardPathLength = useTransform(scrollYProgress, [0.58, 0.84], [0, 1])
  const closurePathLength = useTransform(scrollYProgress, [0.86, 0.96], [0, 1])
  const payoffOpacity = useTransform(scrollYProgress, [0.88, 1], [0, 1])
  const payoffY = useTransform(scrollYProgress, [0.88, 1], [16, 0])
  const vignetteOpacity = useTransform(scrollYProgress, [0, 0.3], [0, 0.5])

  // Each of the 7 nodes fades/scales into its orbital slot across a
  // staggered slice of the 0.28-0.58 range — including the 'intelligence'
  // node, which crossfades in as the large centered recap card fades out,
  // creating the illusion that the same card the visitor was just looking
  // at has become one node within the larger system.
  const nodeRanges = INTELLIGENCE_LOOP_STAGES.map((_, i) => {
    const start = 0.28 + i * 0.04
    return [start, start + 0.1] as [number, number]
  })

  if (reduceMotion) {
    return (
      <div className="relative w-full py-16 px-4 sm:px-6">
        <StaticLoopComposition />
      </div>
    )
  }

  return (
    <div ref={wrapperRef} className="relative w-full" style={{ height: '280vh' }}>
      <div className="sticky top-0 h-screen w-full overflow-hidden flex items-center justify-center">
        <motion.div aria-hidden="true" className="absolute inset-0" style={{ opacity: vignetteOpacity, background: 'radial-gradient(ellipse 70% 60% at 50% 45%, rgba(59,130,246,0.12) 0%, transparent 70%)' }} />

        <motion.p
          className="absolute top-24 left-1/2 -translate-x-1/2 text-white/30 text-xs uppercase tracking-widest text-center px-4"
          style={{ opacity: departureCaptionOpacity }}
        >
          Continuing from the Gym Owner Experience
        </motion.p>

        {/* Act I — the familiar, close-up recap. */}
        <motion.div className="absolute" style={{ opacity: recapOpacity, scale: recapScale }}>
          <GymOwnerRecapCard />
        </motion.div>

        {/* Act II copy. */}
        <motion.div
          className="absolute top-20 left-1/2 -translate-x-1/2 text-center px-4"
          style={{ opacity: revealCopyOpacity, y: revealCopyY }}
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#3B82F6' }}>The system behind Vytal</div>
          <h2 className="font-syne font-black text-2xl sm:text-3xl text-white leading-tight">
            You&rsquo;ve seen the member.<br />You&rsquo;ve seen the gym.<br />Now see what connects them.
          </h2>
        </motion.div>

        {/* The orbital system nodes + connecting paths. */}
        <div className="absolute inset-0">
          <svg aria-hidden="true" className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
            <motion.path d={`M ${FORWARD_PATH}`} fill="none" stroke="#3B82F6" strokeWidth="0.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ pathLength: forwardPathLength }} />
            <motion.path d={CLOSURE_PATH} fill="none" stroke="#22D3EE" strokeWidth="0.4" strokeDasharray="2 1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ pathLength: closurePathLength }} />
          </svg>

          {INTELLIGENCE_LOOP_STAGES.map((stage, i) => {
            const [start, end] = nodeRanges[i]
            return (
              <NodeReveal key={stage.id} stage={stage} scrollYProgress={scrollYProgress} range={[start, end]} />
            )
          })}
        </div>

        {/* Act III payoff. */}
        <motion.div
          className="absolute bottom-16 left-1/2 -translate-x-1/2 text-center px-4 max-w-lg"
          style={{ opacity: payoffOpacity, y: payoffY }}
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#22D3EE' }}>The Vytal Intelligence Loop</div>
          <h3 className="font-syne font-black text-xl sm:text-2xl text-white mb-3 leading-tight">
            The more context Vytal has, the more useful the intelligence becomes.
          </h3>
          <p className="text-white/40 text-xs sm:text-sm leading-relaxed">{LOOP_CLOSURE_LABEL}</p>
        </motion.div>
      </div>
    </div>
  )
}

function NodeReveal({
  stage, scrollYProgress, range,
}: {
  stage: LoopStage
  scrollYProgress: MotionValue<number>
  range: [number, number]
}) {
  const opacity = useTransform(scrollYProgress, range, [0, 1])
  const scale = useTransform(scrollYProgress, range, [0.7, 1])
  return <LoopNode stage={stage} style={{ opacity, scale }} />
}

// Reduced-motion / no-JS-scroll-progress fallback — the same 7 nodes and
// closure relationship, laid out as a plain readable grid with no camera
// movement, no large transforms, no sequencing delays (Part 30).
function StaticLoopComposition() {
  return (
    <div className="max-w-3xl mx-auto text-center">
      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#3B82F6' }}>The system behind Vytal</div>
      <h2 className="font-syne font-black text-2xl sm:text-3xl text-white leading-tight mb-8">
        You&rsquo;ve seen the member. You&rsquo;ve seen the gym. Now see what connects them.
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8 text-left">
        {INTELLIGENCE_LOOP_STAGES.map(stage => (
          <div key={stage.id} className="rounded-xl p-3" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
            <div className="font-mono text-[10px]" style={{ color: '#22D3EE' }}>{String(stage.index + 1).padStart(2, '0')}</div>
            <div className="text-white text-sm font-semibold mt-0.5 mb-1">{stage.label}</div>
            <div className="text-white/40 text-xs leading-relaxed">{stage.description}</div>
          </div>
        ))}
      </div>
      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#22D3EE' }}>The Vytal Intelligence Loop</div>
      <h3 className="font-syne font-black text-xl text-white mb-3">The more context Vytal has, the more useful the intelligence becomes.</h3>
      <p className="text-white/40 text-sm leading-relaxed">{LOOP_CLOSURE_LABEL}</p>
    </div>
  )
}

// --- Mobile Motion Enhancement -------------------------------------------
// The mobile experience previously relied entirely on `whileInView` pops
// (fade in once, then sit still) — every element only knew "have I entered
// the viewport yet," never "how far has the visitor scrolled." That is
// exactly what read as "static card -> fade-in -> static card -> fade-in"
// to the Founder despite technically being animated. This enhancement
// gives mobile 3 of its own scroll-progress sources (one per act — Act I
// recession, Act II system reveal + connecting line, Act III payoff), each
// reused for multiple properties (Part 12's "reuse a single scroll progress
// source where practical"), so motion continuously tracks the visitor's own
// scroll position instead of firing once and stopping. This is deliberately
// NOT a pinned/sticky sequence — no scroll trapping, no forced scroll
// position; `useScroll`'s default target/viewport tracking works on an
// element scrolling through normal document flow just as well as on a
// sticky one. Desktop's DesktopZoomOutStage/LoopNode/NodeReveal/
// StaticLoopComposition above this comment are completely untouched by
// this change — verified by diff, see the enhancement report's Section 7/21.
function MobileZoomOutExperience() {
  const reduceMotion = useReducedMotion()

  const recapRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress: recapProgress } = useScroll({ target: recapRef, offset: ['start 0.9', 'start 0.2'] })

  const listRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress: listProgress } = useScroll({ target: listRef, offset: ['start 0.85', 'end 0.55'] })

  const payoffRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress: payoffProgress } = useScroll({ target: payoffRef, offset: ['start 0.9', 'start 0.45'] })

  // Act I — the product frame visibly recedes as you scroll, rather than
  // just settling from 1.15x to 1x once. Restrained magnitude (Part 11:
  // "moderate," not desktop-level) but a clearly perceptible, continuous
  // scale/drift/dim tied directly to scroll position (Part 5/9/10).
  const recapScale = useTransform(recapProgress, [0, 1], [1.18, 0.86])
  const recapY = useTransform(recapProgress, [0, 1], [0, -18])
  const recapOpacity = useTransform(recapProgress, [0, 0.7, 1], [1, 1, 0.55])
  const captionOpacity = useTransform(recapProgress, [0, 0.35], [1, 0])
  const vignetteOpacity = useTransform(recapProgress, [0, 1], [0, 0.4])
  const headlineOpacity = useTransform(recapProgress, [0.4, 0.9], [0, 1])
  const headlineY = useTransform(recapProgress, [0.4, 0.9], [18, 0])

  // Act II — the connecting line's growth is tied directly to how far
  // you've scrolled through the card list (Part 7), not a one-shot draw.
  const lineScaleY = reduceMotion ? 1 : listProgress

  // Act III — the payoff settles into place as its own scroll-tied moment,
  // rather than a single instant pop (Part 10).
  const payoffOpacity = useTransform(payoffProgress, [0, 1], [0, 1])
  const payoffY = useTransform(payoffProgress, [0, 1], [18, 0])
  const payoffScale = useTransform(payoffProgress, [0, 1], [0.96, 1])

  if (reduceMotion) {
    return (
      <div className="px-4">
        <div className="text-center mb-8">
          <p className="text-white/30 text-[11px] uppercase tracking-widest mb-4">Continuing from the Gym Owner Experience</p>
          <div className="flex justify-center mb-8"><GymOwnerRecapCard /></div>
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>The system behind Vytal</div>
          <h2 className="font-syne font-black text-2xl sm:text-3xl text-white leading-tight">
            You&rsquo;ve seen the member.<br />You&rsquo;ve seen the gym.<br />Now see what connects them.
          </h2>
        </div>
        <div className="max-w-sm mx-auto mb-10 space-y-3">
          {INTELLIGENCE_LOOP_STAGES.map(stage => (
            <div key={stage.id} className="relative pl-9">
              <span aria-hidden="true" className="absolute left-0 top-1 w-8 h-8 rounded-full flex items-center justify-center font-mono text-[11px]" style={{ background: '#0a0a0a', border: '2px solid #3B82F6', color: '#22D3EE' }}>
                {stage.index + 1}
              </span>
              <div className="rounded-xl p-3" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                <div className="text-white text-sm font-semibold mb-1">{stage.label}</div>
                <div className="text-white/40 text-xs leading-relaxed">{stage.description}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="text-center max-w-md mx-auto">
          <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#22D3EE' }}>The Vytal Intelligence Loop</div>
          <h3 className="font-syne font-black text-xl text-white mb-3 leading-tight">The more context Vytal has, the more useful the intelligence becomes.</h3>
          <p className="text-white/40 text-sm leading-relaxed">{LOOP_CLOSURE_LABEL}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4">
      <div ref={recapRef} className="relative text-center mb-8 py-6">
        <motion.div aria-hidden="true" className="absolute inset-0 -z-10" style={{ opacity: vignetteOpacity, background: 'radial-gradient(ellipse 80% 60% at 50% 40%, rgba(59,130,246,0.14) 0%, transparent 70%)' }} />
        <motion.p className="text-white/30 text-[11px] uppercase tracking-widest mb-4" style={{ opacity: captionOpacity }}>
          Continuing from the Gym Owner Experience
        </motion.p>
        <div className="flex justify-center mb-8">
          <motion.div style={{ scale: recapScale, y: recapY, opacity: recapOpacity }}>
            <GymOwnerRecapCard />
          </motion.div>
        </div>
        <motion.div style={{ opacity: headlineOpacity, y: headlineY }}>
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>The system behind Vytal</div>
          <h2 className="font-syne font-black text-2xl sm:text-3xl text-white leading-tight">
            You&rsquo;ve seen the member.<br />You&rsquo;ve seen the gym.<br />Now see what connects them.
          </h2>
        </motion.div>
      </div>

      <div ref={listRef} className="relative max-w-sm mx-auto mb-10">
        <motion.div
          aria-hidden="true"
          className="absolute left-[15px] top-2 bottom-2 w-px origin-top"
          style={{ background: 'linear-gradient(180deg, #3B82F6, #22D3EE)', scaleY: lineScaleY }}
        />
        <div className="space-y-3">
          {INTELLIGENCE_LOOP_STAGES.map((stage, i) => (
            <MobileLoopCard key={stage.id} stage={stage} index={i} total={INTELLIGENCE_LOOP_STAGES.length} listProgress={listProgress} />
          ))}
        </div>
      </div>

      <motion.div ref={payoffRef} className="text-center max-w-md mx-auto" style={{ opacity: payoffOpacity, y: payoffY, scale: payoffScale }}>
        <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#22D3EE' }}>The Vytal Intelligence Loop</div>
        <h3 className="font-syne font-black text-xl text-white mb-3 leading-tight">
          The more context Vytal has, the more useful the intelligence becomes.
        </h3>
        <p className="text-white/40 text-sm leading-relaxed">{LOOP_CLOSURE_LABEL}</p>
      </motion.div>
    </div>
  )
}

// One card's motion is a sub-range of the shared list-scroll progress
// (Part 6/8): restrained alternating horizontal entry (odd/even cards enter
// from opposite sides, +-14px — small enough to never risk horizontal
// overflow at 320px given the 16px page gutter, per Part 15), scale
// 0.94->1, opacity 0->1. Overlapping ranges (each card's window is wider
// than its even 1/total slice) keep the reveal feeling continuous rather
// than one-card-at-a-time-then-stop.
function MobileLoopCard({
  stage, index, total, listProgress,
}: {
  stage: LoopStage
  index: number
  total: number
  listProgress: MotionValue<number>
}) {
  const start = (index / total) * 0.75
  const end = start + 0.35
  const opacity = useTransform(listProgress, [start, end], [0, 1])
  const scale = useTransform(listProgress, [start, end], [0.94, 1])
  const x = useTransform(listProgress, [start, end], [index % 2 === 0 ? -14 : 14, 0])

  return (
    <motion.div className="relative pl-9" style={{ opacity, scale, x }}>
      <span
        aria-hidden="true"
        className="absolute left-0 top-1 w-8 h-8 rounded-full flex items-center justify-center font-mono text-[11px]"
        style={{ background: '#0a0a0a', border: '2px solid #3B82F6', color: '#22D3EE' }}
      >
        {stage.index + 1}
      </span>
      <div className="rounded-xl p-3" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
        <div className="text-white text-sm font-semibold mb-1">{stage.label}</div>
        <div className="text-white/40 text-xs leading-relaxed">{stage.description}</div>
      </div>
    </motion.div>
  )
}

export default function GreatZoomOutSection() {
  return (
    <section id="intelligence-loop" className="relative w-full py-16 md:py-0" style={{ background: '#000' }}>
      <div className="hidden md:block">
        <DesktopZoomOutStage />
      </div>
      <div className="md:hidden py-4">
        <MobileZoomOutExperience />
      </div>
    </section>
  )
}
