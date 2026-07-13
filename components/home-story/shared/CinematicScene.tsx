// Cinematic Scene System — Scenes 1–3.
//
// Genuinely visible, layered background "scenes" that replace the previous
// faint atmosphere for the first three narrative acts:
//   Scene 1 — Discovery    (Hero / Problem / Trainer Positioning)   blue/cyan
//   Scene 2 — Member Data  (Member Story / Member Experience)       blue→indigo
//   Scene 3 — Intelligence (Intelligence Resolution / Perspective)  indigo→violet
//
// KEY LESSON FROM THE FAILED PASSES (and iteration 1 of this pass): localized
// radial blooms over pure #000 leave large BLACK gaps in tall sections, so the
// effect reads as "black" in most of the viewport. Fix: every scene now has a
// clearly-coloured FULL-COVERAGE base wash (deep navy/indigo/violet — never
// pure black) UNDER the blooms, so the whole section is tinted and the blooms
// add dimension on top. Distinct base colour per scene = clearly different
// scenes. No image assets, no new dependency, no WebGL, no blur filters.
//
// SAFETY: renders exactly where the old StoryAtmosphere did — an
// `absolute inset-0; z-index:-1` layer INSIDE each already-`relative` section,
// painting above that section's opaque background and below its content. Never
// wraps a section; adds no transform/filter/overflow to a section parent. The
// Great Zoom Out section uses no atmosphere at all, so it is entirely untouched.
// Revert: delete this file and restore StoryAtmosphere.tsx.
'use client'

import { useId } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

export type SceneId = 1 | 2 | 3 | 4 | 5 | 6

// Distributed system-network for Scene 4 (gym-wide scale) — larger + wider than
// the focused Scene 3 convergence, to read as "the whole system pulled back".
const NET4: [number, number][] = [
  [8, 20], [24, 12], [40, 24], [58, 14], [74, 26], [90, 18],
  [14, 44], [34, 52], [52, 40], [70, 50], [88, 44],
  [10, 72], [30, 80], [50, 68], [68, 80], [86, 72], [46, 90],
]
const NET4_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6], [2, 8], [4, 9], [6, 7], [7, 8],
  [8, 9], [9, 10], [6, 11], [8, 13], [9, 14], [11, 12], [12, 13], [13, 14], [14, 15], [13, 16],
]

// Static film-grain / texture — one turbulence filter, no animation, blended
// so it reads as filmic texture rather than a grey veil. The "not flat" element.
function Grain({ opacity }: { opacity: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg aria-hidden="true" className="absolute inset-0 w-full h-full" style={{ opacity, mixBlendMode: 'overlay' }}>
      <filter id={`grain-${id}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#grain-${id})`} />
    </svg>
  )
}

// Contrast control (Brightness Correction pass) — the Founder reported the
// scenes were too bright and reduced foreground contrast. This is now a
// FULL-COVERAGE darkening layer, not just a soft central spot: it keeps the
// centre readable (0.34) and pulls the brighter edges/blooms down hard (0.60),
// so the environment always sits BELOW the headlines / product UI / CTAs in the
// visual hierarchy. Depth is preserved (the colour + blooms still read), just
// controlled. Tune these two stops to raise/lower overall scene brightness.
function ReadabilityScrim() {
  return (
    <div
      className="absolute inset-0"
      style={{ background: 'radial-gradient(ellipse 92% 84% at 50% 44%, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.60) 100%)' }}
    />
  )
}

export default function CinematicScene({ scene }: { scene: SceneId }) {
  const reduce = useReducedMotion()
  const driftA = reduce ? {} : { animate: { scale: [1, 1.09, 1], x: [0, 16, 0], y: [0, -12, 0] }, transition: { duration: 26, repeat: Infinity, ease: 'easeInOut' as const } }
  const driftB = reduce ? {} : { animate: { scale: [1.06, 1, 1.06], x: [0, -14, 0], y: [0, 14, 0] }, transition: { duration: 33, repeat: Infinity, ease: 'easeInOut' as const } }

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: -1 }}>
      {/* ================= SCENE 1 — DISCOVERY (blue / cyan) ================= */}
      {scene === 1 && (
        <>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(155deg, #0a1a3e 0%, #071230 38%, #040c22 70%, #010512 100%)' }} />
          {/* perspective data-grid, masked to fade toward centre so copy stays clean */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(rgba(99,180,255,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(99,180,255,0.10) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
              maskImage: 'radial-gradient(ellipse 90% 80% at 72% 30%, #000 0%, transparent 78%)',
              WebkitMaskImage: 'radial-gradient(ellipse 90% 80% at 72% 30%, #000 0%, transparent 78%)',
            }}
          />
          <div className="absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent 0 3px, rgba(255,255,255,0.02) 3px 4px)' }} />
          <motion.div {...driftA} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 95% 85% at 80% 16%, rgba(59,130,246,0.55) 0%, transparent 62%)' }} />
          <motion.div {...driftB} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 80% at 10% 84%, rgba(34,211,238,0.40) 0%, transparent 64%)' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 60% at 46% 52%, rgba(59,130,246,0.18) 0%, transparent 70%)' }} />
          <svg aria-hidden="true" className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {[[82, 16], [64, 28], [90, 42], [20, 70], [8, 55], [50, 12]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="0.5" fill="#a9dcff" style={{ filter: 'drop-shadow(0 0 3px rgba(120,205,255,0.95))' }} />
            ))}
          </svg>
          <Grain opacity={0.12} />
          <ReadabilityScrim />
        </>
      )}

      {/* ================= SCENE 2 — MEMBER DATA (blue → indigo) ================= */}
      {scene === 2 && (
        <>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(160deg, #0a1636 0%, #0b0e2c 44%, #0a081f 74%, #040314 100%)' }} />
          {/* scan-like concentric contour depth */}
          <svg aria-hidden="true" className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {[10, 18, 26, 34, 42, 50, 58].map((r, i) => (
              <ellipse key={i} cx="74" cy="42" rx={r} ry={r * 0.8} fill="none" stroke="rgba(120,130,255,0.20)" strokeWidth="0.16" />
            ))}
          </svg>
          {/* floating data strata */}
          {[26, 48, 68].map((top, i) => (
            <motion.div
              key={i}
              {...(reduce ? {} : { animate: { x: [0, i % 2 ? 22 : -22, 0] }, transition: { duration: 24 + i * 5, repeat: Infinity, ease: 'easeInOut' as const } })}
              className="absolute left-0 right-0"
              style={{ top: `${top}%`, height: '16%', background: `linear-gradient(180deg, transparent, rgba(99,102,241,${0.16 - i * 0.03}), transparent)` }}
            />
          ))}
          <motion.div {...driftA} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 95% 85% at 18% 20%, rgba(59,130,246,0.42) 0%, transparent 64%)' }} />
          <motion.div {...driftB} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 100% 90% at 84% 78%, rgba(99,102,241,0.52) 0%, transparent 62%)' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(79,86,220,0.16) 0%, transparent 72%)' }} />
          <Grain opacity={0.11} />
          <ReadabilityScrim />
        </>
      )}

      {/* ================= SCENE 3 — INTELLIGENCE EMERGES (indigo → violet) ================= */}
      {scene === 3 && (
        <>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(160deg, #0e0b30 0%, #140b38 44%, #0c0726 74%, #060217 100%)' }} />
          {/* converging light beams toward a focal point — signals resolving */}
          <motion.div
            {...(reduce ? {} : { animate: { rotate: [0, 6, 0] }, transition: { duration: 44, repeat: Infinity, ease: 'easeInOut' as const } })}
            className="absolute inset-0"
            style={{
              background:
                'conic-gradient(from 200deg at 62% 40%, transparent 0deg, rgba(139,92,246,0.30) 22deg, transparent 58deg, rgba(59,130,246,0.22) 128deg, transparent 172deg, rgba(139,92,246,0.24) 248deg, transparent 300deg)',
              maskImage: 'radial-gradient(ellipse 85% 85% at 62% 40%, #000 0%, transparent 80%)',
              WebkitMaskImage: 'radial-gradient(ellipse 85% 85% at 62% 40%, #000 0%, transparent 80%)',
            }}
          />
          <motion.div {...driftA} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 92% 82% at 80% 24%, rgba(99,102,241,0.54) 0%, transparent 62%)' }} />
          <motion.div {...driftB} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 80% at 14% 78%, rgba(139,92,246,0.50) 0%, transparent 62%)' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 60% at 48% 50%, rgba(124,80,220,0.18) 0%, transparent 72%)' }} />
          {/* brighter converging network of nodes */}
          <svg aria-hidden="true" className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {([[62, 40, 30, 20], [62, 40, 82, 30], [62, 40, 50, 68], [62, 40, 24, 52], [62, 40, 88, 60]] as const).map(([x1, y1, x2, y2], i) => (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(180,155,255,0.34)" strokeWidth="0.16" />
            ))}
            {([[30, 20], [82, 30], [50, 68], [24, 52], [88, 60]] as const).map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="0.7" fill="#b9a6ff" style={{ filter: 'drop-shadow(0 0 3px rgba(185,166,255,0.95))' }} />
            ))}
            <circle cx="62" cy="40" r="1.1" fill="#d4c8ff" style={{ filter: 'drop-shadow(0 0 6px rgba(212,200,255,1))' }} />
          </svg>
          <Grain opacity={0.12} />
          <ReadabilityScrim />
        </>
      )}

      {/* ================= SCENE 4 — GYM-WIDE SYSTEM SCALE (indigo/violet + magenta) ================= */}
      {scene === 4 && (
        <>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(160deg, #0e0a32 0%, #150a38 44%, #0d0726 74%, #060218 100%)' }} />
          <motion.div {...driftA} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 100% 92% at 24% 28%, rgba(99,102,241,0.52) 0%, transparent 62%)' }} />
          <motion.div {...driftB} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 100% 92% at 82% 72%, rgba(139,92,246,0.50) 0%, transparent 62%)' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 80% 70% at 55% 55%, rgba(196,64,182,0.14) 0%, transparent 72%)' }} />
          {/* expansive distributed system network — the camera has pulled back */}
          <svg aria-hidden="true" className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {NET4_EDGES.map(([a, b], i) => (
              <line key={i} x1={NET4[a][0]} y1={NET4[a][1]} x2={NET4[b][0]} y2={NET4[b][1]} stroke="rgba(150,140,255,0.22)" strokeWidth="0.14" />
            ))}
            {NET4.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 4 === 0 ? 0.8 : 0.5} fill="#aaa0ff" style={{ filter: 'drop-shadow(0 0 3px rgba(165,155,255,0.85))' }} />
            ))}
          </svg>
          <Grain opacity={0.12} />
          <ReadabilityScrim />
        </>
      )}

      {/* ================= SCENE 5 — PRODUCT DEPTH + TRUST (calm violet / magenta) ================= */}
      {scene === 5 && (
        <>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(165deg, #0b0820 0%, #0e0924 50%, #0a0618 78%, #050310 100%)' }} />
          {/* soft architectural light shafts — refined, minimal movement */}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(115deg, transparent 30%, rgba(139,92,246,0.15) 46%, transparent 62%)' }} />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(115deg, transparent 56%, rgba(168,85,247,0.11) 71%, transparent 85%)' }} />
          <motion.div {...driftA} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 80% at 78% 26%, rgba(139,92,246,0.34) 0%, transparent 64%)' }} />
          <motion.div {...driftB} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 85% 78% at 18% 80%, rgba(150,72,200,0.22) 0%, transparent 66%)' }} />
          <Grain opacity={0.10} />
          <ReadabilityScrim />
        </>
      )}

      {/* ================= SCENE 6 — CONVERSION RESOLUTION (violet → blue → cyan, full circle) ================= */}
      {scene === 6 && (
        <>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #0c0a28 0%, #0a0f30 45%, #08142f 75%, #030c1f 100%)' }} />
          <motion.div {...driftA} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 72% at 50% 10%, rgba(139,92,246,0.30) 0%, transparent 60%)' }} />
          <motion.div {...driftB} className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 95% 88% at 28% 82%, rgba(59,130,246,0.48) 0%, transparent 62%)' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 80% 72% at 76% 88%, rgba(34,211,238,0.36) 0%, transparent 64%)' }} />
          <Grain opacity={0.11} />
          <ReadabilityScrim />
        </>
      )}
    </div>
  )
}
