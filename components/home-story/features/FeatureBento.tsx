'use client'

import { type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { PRODUCT_DEPTH_FEATURES, type ProductDepthFeature } from '@/lib/home-story/productDepth'
import AICoachMock from './AICoachMock'
import OnboardingMock from './OnboardingMock'
import CheckinHistoryMock from './CheckinHistoryMock'
import MemberSearchMock from './MemberSearchMock'
import DataExportMock from './DataExportMock'

// Website Phase 7 — the asymmetric Bento grid. Desktop: a 6-column grid
// where col-span + min-height alone create the size hierarchy — no
// row-span anywhere, so every row's height is driven only by that row's
// own content, with zero risk of a tile overflowing or misaligning a
// fixed row-span cell. DOM order (primary -> secondary x2 -> supporting
// x2, matching PRODUCT_DEPTH_FEATURES) plus col-span alone naturally
// produces: full-width primary row, then a row of 2 equal medium secondary
// tiles, then a row of 2 equal, shorter supporting tiles. Mobile: the same
// 5 tiles in natural single-column flow, primary feature first (Part 25).
// Motion is deliberately simple `whileInView` entrance only — a pacing
// change from Phase 6's cinematic scroll-driven camera sequence to an
// "exploratory" feel (Part 24), not another scroll-progress spectacle.

const MOCKS: Record<string, ReactNode> = {
  'ai-coach': <AICoachMock />,
  onboarding: <OnboardingMock />,
  'checkin-history': <CheckinHistoryMock />,
  'member-search': <MemberSearchMock />,
  'data-export': <DataExportMock />,
}

const DESKTOP_SPAN: Record<string, string> = {
  'ai-coach': 'md:col-span-6',
  onboarding: 'md:col-span-3',
  'checkin-history': 'md:col-span-3',
  'member-search': 'md:col-span-3',
  'data-export': 'md:col-span-3',
}

const MIN_HEIGHT: Record<string, string> = {
  'ai-coach': 'min-h-[420px]',
  onboarding: 'min-h-[260px]',
  'checkin-history': 'min-h-[260px]',
  'member-search': 'min-h-[220px]',
  'data-export': 'min-h-[220px]',
}

function Tile({ feature, index }: { feature: ProductDepthFeature; index: number }) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay: reduceMotion ? 0 : index * 0.08 }}
      className={`col-span-1 ${DESKTOP_SPAN[feature.id]} ${MIN_HEIGHT[feature.id]} flex flex-col`}
    >
      <div className="mb-3">
        <div className={`text-[11px] font-bold uppercase tracking-widest mb-1.5 ${feature.tier === 'primary' ? 'text-accent-light' : 'text-accent'}`}>
          {feature.eyebrow}
        </div>
        <h3 className={`font-syne font-bold text-white leading-snug ${feature.tier === 'primary' ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'}`}>
          {feature.headline}
        </h3>
        <p className="text-white/40 text-xs sm:text-sm leading-relaxed mt-1.5">{feature.support}</p>
      </div>
      <div className="flex-1 min-h-0">{MOCKS[feature.id]}</div>
    </motion.div>
  )
}

export default function FeatureBento() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-6 gap-5 md:gap-6">
      {PRODUCT_DEPTH_FEATURES.map((feature, i) => (
        <Tile key={feature.id} feature={feature} index={i} />
      ))}
    </div>
  )
}
