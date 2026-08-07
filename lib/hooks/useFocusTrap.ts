const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Keeps Tab/Shift+Tab cycling within the panel while a modal/sheet/drawer is open. */
export function trapTabKey(e: KeyboardEvent, panel: HTMLElement | null) {
  if (e.key !== 'Tab' || !panel) return

  const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null,
  )
  if (focusable.length === 0) {
    e.preventDefault()
    panel.focus()
    return
  }

  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  const active = document.activeElement

  if (e.shiftKey) {
    if (active === first || !panel.contains(active)) {
      e.preventDefault()
      last.focus()
    }
  } else {
    if (active === last || !panel.contains(active)) {
      e.preventDefault()
      first.focus()
    }
  }
}
