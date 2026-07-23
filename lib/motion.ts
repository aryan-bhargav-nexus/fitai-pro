// Shared Framer Motion vocabulary (Vytal Phase 1 responsive/motion
// foundation). Deliberately small — only the values that were already
// duplicated verbatim across Individual and Gym surfaces, not a general
// animation framework. Components still own their own reduced-motion
// fallback (Framer Motion has no single global switch for that), typically
// by branching on `useReducedMotion()` and passing a near-zero duration.
export const MOTION_FAST = { duration: 0.15 } // hover/press feedback, toggles
export const MOTION_STANDARD = { duration: 0.2 } // tab switches, small content swaps
export const MOTION_SHEET_SPRING = { type: 'spring' as const, damping: 28, stiffness: 300 } // bottom sheets / side drawers/panels
