'use client'

import Sheet from '@/components/ui/Sheet'
import Button from '@/components/ui/Button'
import type { WorkoutVisualContext } from './palette'

interface ConfirmSheetProps {
  open: boolean
  title: string
  children?: React.ReactNode
  confirmLabel: string
  cancelLabel?: string
  loading?: boolean
  danger?: boolean
  context?: WorkoutVisualContext
  onConfirm: () => void
  onClose: () => void
}

// One reusable bottom-sheet confirm shell — Parts 15/16/18 (skip reason,
// finish confirmation, abandon confirmation) all use this instead of three
// near-identical modals. Phase 4A Step 7 — now a thin content wrapper
// around the shared components/ui/Sheet shell (same public API as before,
// zero behavior change for any existing call site). `context` still selects
// only the color palette (Part 10: "do not fork the component tree just to
// change colours"); defaults to 'individual' unchanged.
export default function ConfirmSheet({ open, title, children, confirmLabel, cancelLabel = 'Cancel', loading, danger, context = 'individual', onConfirm, onClose }: ConfirmSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title} context={context} widthClassName="sm:w-[420px]" preventClose={loading}>
      {children}
      <div className="flex flex-col gap-2 mt-5">
        <Button variant={danger ? 'danger' : 'primary'} context={context} onClick={onConfirm} loading={loading} fullWidth size="lg">
          {loading ? 'Please wait…' : confirmLabel}
        </Button>
        <Button variant="ghost" context={context} onClick={onClose} disabled={loading} fullWidth size="sm">
          {cancelLabel}
        </Button>
      </div>
    </Sheet>
  )
}
