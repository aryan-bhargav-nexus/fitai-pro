'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { MOTION_SHEET_SPRING } from '@/lib/motion'

interface ConfirmSheetProps {
  open: boolean
  title: string
  children?: React.ReactNode
  confirmLabel: string
  cancelLabel?: string
  loading?: boolean
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}

// One reusable bottom-sheet confirm shell — Parts 15/16/18 (skip reason,
// finish confirmation, abandon confirmation) all use this instead of three
// near-identical modals. Same bottom-sheet-on-mobile/centered-on-desktop
// pattern as RegeneratePlanSheet, for visual consistency across the app.
export default function ConfirmSheet({ open, title, children, confirmLabel, cancelLabel = 'Cancel', loading, danger, onConfirm, onClose }: ConfirmSheetProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center" role="dialog" aria-label={title} aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60"
            onClick={loading ? undefined : onClose}
          />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={MOTION_SHEET_SPRING}
            className="relative w-full sm:w-[420px] max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-6"
            style={{ background: INDIVIDUAL_COLORS.bg, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
          >
            <h2 className="text-white font-syne font-bold text-lg mb-3">{title}</h2>
            {children}
            <div className="flex flex-col gap-2 mt-5">
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className="w-full py-3.5 rounded-xl font-bold text-sm min-h-[48px]"
                style={{
                  background: danger ? 'rgba(239,68,68,0.15)' : INDIVIDUAL_COLORS.gradient,
                  border: danger ? '1px solid #EF4444' : 'none',
                  color: danger ? '#F87171' : '#000',
                }}
              >
                {loading ? 'Please wait…' : confirmLabel}
              </button>
              <button type="button" onClick={onClose} disabled={loading} className="w-full py-2.5 text-xs min-h-[40px]" style={{ color: INDIVIDUAL_COLORS.textFaint }}>
                {cancelLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
