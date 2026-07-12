'use client'

import { motion, useReducedMotion, type Variants } from 'framer-motion'
import type { ReactNode, CSSProperties } from 'react'

// Shared Website Phase 3.5 primitive — the one genuinely-duplicated pattern
// this phase needs: a parent that reveals its children in sequence as it
// scrolls into view (not all at once), used by every member-experience mock
// on mobile to convey "information accumulating" rather than a single flat
// fade. Deliberately minimal — two small exports, not a generic animation
// system. Reduced-motion visitors get every child immediately, unconditionally
// visible with no scroll-triggered dependency at all.

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
}

interface StaggerProps {
  children: ReactNode
  className?: string
  style?: CSSProperties
}

export function StaggerGroup({ children, className, style, staggerChildren = 0.1 }: StaggerProps & { staggerChildren?: number }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return <div className={className} style={style}>{children}</div>

  return (
    <motion.div
      className={className}
      style={style}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-60px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren } } }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className, style }: StaggerProps) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return <div className={className} style={style}>{children}</div>

  return (
    <motion.div className={className} style={style} variants={itemVariants}>
      {children}
    </motion.div>
  )
}
