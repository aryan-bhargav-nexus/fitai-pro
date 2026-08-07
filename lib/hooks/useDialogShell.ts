import { useEffect, useRef } from 'react'
import { trapTabKey } from './useFocusTrap'

/**
 * The a11y shell shared by Modal/Sheet/Drawer: initial panel focus, Escape
 * to close, Tab/Shift+Tab trapped inside the panel, body-scroll lock while
 * open, and focus restored to whatever was focused before opening. Each
 * component still owns its own JSX, layout, and animation — this only
 * consolidates the behavior that was previously copy-pasted three times.
 */
export function useDialogShell(open: boolean, onClose: () => void, preventClose?: boolean) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    panelRef.current?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !preventClose) onClose()
      trapTabKey(e, panelRef.current)
    }
    document.addEventListener('keydown', onKeyDown)

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [open, preventClose, onClose])

  return panelRef
}
