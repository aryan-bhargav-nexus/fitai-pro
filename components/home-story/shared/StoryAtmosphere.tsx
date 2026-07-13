// Final Visual Atmosphere Pass — a shared, lightweight background layer
// used by every section from Hero through the Footer to create a gradual
// colour journey (near-black/blue/cyan -> indigo -> violet -> blue+violet)
// without touching any section's actual content, copy, or layout.
//
// Intensity Correction Pass: the original implementation (gradient opacity
// 0.05-0.14, texture opacity 0.02-0.06) was confirmed by Founder manual QA
// on the live production site to be imperceptible. A layering audit
// (position/z-index/background painting order, re-verified against every
// section file that renders this component) found the stacking order was
// already correct — section background -> atmosphere -> content — so the
// fix here is intensity and coverage only, not architecture. Every value
// below was increased meaningfully (roughly 2-2.5x on gradient opacity, up
// to 3x on texture opacity, plus larger ellipse coverage so more of each
// section is actually touched by the glow, not just a small corner), not
// nudged by a few percentage points.
//
// Still CSS/SVG only — no image files, no new dependency, no
// `filter: blur()` anywhere (radial-gradient's native falloff is cheaper to
// paint than a blur filter on a large element).
//
// Positioning: `position: absolute; inset: 0; z-index: -1` inside a
// `position: relative` section (every section that uses this already has
// `className="relative ..."`) guarantees this layer paints behind ALL of
// that section's own content, above that section's own opaque background —
// re-confirmed correct during this pass, not changed.
'use client'

import { useId } from 'react'
import CinematicScene from './CinematicScene'

type Act = 1 | 2 | 3 | 4 | 5 | 6

interface ActConfig {
  glowA: string
  glowB: string
  dotOpacity: number
  // Desktop network-line opacity; mobile renders its own, reduced pass
  // (see NetworkLines) rather than omitting the texture entirely.
  linesOpacity: number
  linesOpacityMobile: number
}

const ACT_CONFIG: Record<Act, ActConfig> = {
  1: {
    glowA: 'radial-gradient(ellipse 85% 75% at 75% 30%, rgba(59,130,246,0.22) 0%, transparent 72%)',
    glowB: 'radial-gradient(ellipse 75% 65% at 15% 80%, rgba(34,211,238,0.16) 0%, transparent 72%)',
    dotOpacity: 0.07,
    linesOpacity: 0,
    linesOpacityMobile: 0,
  },
  2: {
    glowA: 'radial-gradient(ellipse 90% 80% at 20% 20%, rgba(59,130,246,0.18) 0%, transparent 72%)',
    glowB: 'radial-gradient(ellipse 80% 70% at 85% 75%, rgba(99,102,241,0.20) 0%, transparent 72%)',
    dotOpacity: 0.08,
    linesOpacity: 0.06,
    linesOpacityMobile: 0.035,
  },
  3: {
    glowA: 'radial-gradient(ellipse 90% 80% at 80% 25%, rgba(99,102,241,0.24) 0%, transparent 72%)',
    glowB: 'radial-gradient(ellipse 85% 75% at 15% 75%, rgba(139,92,246,0.20) 0%, transparent 72%)',
    dotOpacity: 0.09,
    linesOpacity: 0.13,
    linesOpacityMobile: 0.07,
  },
  4: {
    glowA: 'radial-gradient(ellipse 95% 85% at 25% 30%, rgba(99,102,241,0.28) 0%, transparent 72%)',
    glowB: 'radial-gradient(ellipse 95% 85% at 80% 70%, rgba(139,92,246,0.28) 0%, transparent 72%)',
    dotOpacity: 0.10,
    linesOpacity: 0.18,
    linesOpacityMobile: 0.10,
  },
  5: {
    glowA: 'radial-gradient(ellipse 90% 80% at 80% 30%, rgba(139,92,246,0.22) 0%, transparent 72%)',
    glowB: 'radial-gradient(ellipse 80% 70% at 20% 75%, rgba(168,85,247,0.15) 0%, transparent 72%)',
    dotOpacity: 0.08,
    linesOpacity: 0.09,
    linesOpacityMobile: 0.05,
  },
  6: {
    glowA: 'radial-gradient(ellipse 95% 85% at 50% 20%, rgba(59,130,246,0.26) 0%, transparent 72%)',
    glowB: 'radial-gradient(ellipse 85% 80% at 50% 90%, rgba(139,92,246,0.22) 0%, transparent 72%)',
    dotOpacity: 0.07,
    linesOpacity: 0.06,
    linesOpacityMobile: 0.035,
  },
}

// Sparse dot field — a tileable SVG pattern, always present. Radius bumped
// slightly (1.2 -> 1.4) alongside the opacity increase so the texture reads
// as a deliberate data-field rather than disappearing at low opacity.
function DotField({ opacity }: { opacity: number }) {
  const patternId = useId()
  if (opacity <= 0) return null
  return (
    <svg aria-hidden="true" className="absolute inset-0 w-full h-full" style={{ opacity }}>
      <defs>
        <pattern id={patternId} width="40" height="40" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="#fff" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  )
}

const NETWORK_POINTS: [number, number][] = [
  [8, 15], [28, 8], [52, 22], [74, 12], [90, 30],
  [18, 45], [45, 50], [68, 42], [88, 58],
  [12, 78], [38, 85], [62, 76], [85, 88],
]
const NETWORK_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [6, 10], [10, 11], [11, 12], [8, 12],
]

function NetworkSvg({ opacity, className }: { opacity: number; className: string }) {
  if (opacity <= 0) return null
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ opacity }}
    >
      {NETWORK_EDGES.map(([a, b], i) => (
        <line
          key={i}
          x1={NETWORK_POINTS[a][0]} y1={NETWORK_POINTS[a][1]} x2={NETWORK_POINTS[b][0]} y2={NETWORK_POINTS[b][1]}
          stroke="#fff" strokeWidth="0.2"
        />
      ))}
      {NETWORK_POINTS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.55" fill="#fff" />
      ))}
    </svg>
  )
}

// Faint constellation of connecting lines — the "intelligence/network"
// motif. Intensity Correction Pass: previously `hidden md:block` (fully
// omitted below the md breakpoint), which the Founder confirmed made
// mobile feel like it received no atmosphere pass at all. Now renders on
// both breakpoints, at two different opacities via separate mobile/desktop
// SVGs (`linesOpacityMobile` vs `linesOpacity`) rather than one shared
// value — mobile stays visibly lighter than desktop (still cheap: ~13
// lines, no filter) instead of being switched off entirely.
function NetworkLines({ desktopOpacity, mobileOpacity }: { desktopOpacity: number; mobileOpacity: number }) {
  return (
    <>
      <NetworkSvg opacity={mobileOpacity} className="md:hidden absolute inset-0 w-full h-full" />
      <NetworkSvg opacity={desktopOpacity} className="hidden md:block absolute inset-0 w-full h-full" />
    </>
  )
}

export default function StoryAtmosphere({ act }: { act: Act }) {
  // Cinematic Scene System — all six acts now render the scene renderer
  // (Discovery / Member Data / Intelligence / System Scale / Product Depth +
  // Trust / Conversion). The legacy gradient/dot layer below is retained in
  // this file (unused) only to make reverting trivial.
  return <CinematicScene scene={act} />
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function _LegacyStoryAtmosphere({ act }: { act: Act }) {
  const config = ACT_CONFIG[act]
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: -1 }}>
      <div className="absolute inset-0" style={{ backgroundImage: config.glowA }} />
      <div className="absolute inset-0" style={{ backgroundImage: config.glowB }} />
      <DotField opacity={config.dotOpacity} />
      <NetworkLines desktopOpacity={config.linesOpacity} mobileOpacity={config.linesOpacityMobile} />
    </div>
  )
}
