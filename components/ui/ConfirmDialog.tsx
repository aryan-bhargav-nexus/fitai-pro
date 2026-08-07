'use client'

import type { ReactNode } from 'react'
import Modal from './Modal'
import Button from './Button'
import type { ThemeContext } from '@/lib/design/memberTokens'

interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  /** Short explanation of the consequences of confirming. */
  description?: ReactNode
  /** Extra content below the description (e.g. a reason picker) — mirrors ConfirmSheet's children slot. */
  children?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  loading?: boolean
  /** Styles the confirm button as destructive. Defaults to true — most confirm dialogs guard a destructive action. */
  danger?: boolean
  context?: ThemeContext
}

// The centered-dialog counterpart to workout/ConfirmSheet.tsx (which is
// deliberately a bottom sheet for the mobile-first workout flow). This is
// for settings/account-level destructive actions — e.g. PrivacyActions'
// "delete my account" — that read better as a centered modal than an
// inline expanding block or a bottom sheet. Table-row destructive actions
// (member delete, gym deactivate) intentionally keep their own inline
// 2-click confirm — a modal per row action would be heavier UX, not better.
export default function ConfirmDialog({
  open, onClose, onConfirm, title, description, children,
  confirmLabel = 'Confirm', cancelLabel = 'Cancel', loading, danger = true, context = 'individual',
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} context={context} widthClassName="sm:w-[420px]" preventClose={loading}>
      {description && <p className="text-white/50 text-sm mb-4 leading-relaxed">{description}</p>}
      {children}
      <div className="flex gap-2 justify-end mt-2">
        <Button variant="ghost" context={context} onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} context={context} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
