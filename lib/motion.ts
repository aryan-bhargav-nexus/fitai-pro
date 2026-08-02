// Shared Framer Motion vocabulary (Vytal Phase 1 responsive/motion
// foundation). Deliberately small — only the values that were already
// duplicated verbatim across Individual and Gym surfaces, not a general
// animation framework. Components still own their own reduced-motion
// fallback (Framer Motion has no single global switch for that), typically
// by branching on `useReducedMotion()` and passing a near-zero duration.
export const MOTION_FAST = { duration: 0.15 } // hover/press feedback, toggles
export const MOTION_STANDARD = { duration: 0.2 } // tab switches, small content swaps
export const MOTION_SHEET_SPRING = { type: 'spring' as const, damping: 28, stiffness: 300 } // bottom sheets / side drawers/panels

// Foundation Phase 1 additions — same "only what's actually duplicated"
// discipline as the three above. Tooltip/dropdown/popover-shaped UI (new in
// this phase) all shared the same near-instant-fade-in/quick-fade-out
// duplicated inline before this existed.
export const MOTION_POPOVER = { duration: 0.12 } // tooltips, dropdown menus — deliberately faster than MOTION_FAST; these must never feel laggy
export const EASE_STANDARD = [0.4, 0, 0.2, 1] as const // Framer Motion `ease` array equivalent of CSS ease-in-out; use when a spring is too playful for a small UI chrome transition
