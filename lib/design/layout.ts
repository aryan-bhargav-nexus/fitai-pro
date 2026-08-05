// Vytal V2 — shared layout constants for elements that must coordinate with
// MemberNavigation's bottom-tab-bar variant (components/member/
// MemberNavigation.tsx: `min-h-[56px]` items + `env(safe-area-inset-bottom)`
// padding). Both VYRA entry points (VyraFloatingButton.tsx for Individual,
// AIChat.tsx for Gym) previously hardcoded their own bottom offset
// independently — Gym's guessed 1.5rem, well inside the nav bar's own
// height, so its trigger sat on top of the rightmost tab. One shared
// clearance value means neither can drift out of sync with the nav again.
export const BOTTOM_NAV_CLEARANCE_MOBILE = 'calc(6rem + env(safe-area-inset-bottom))'
export const BOTTOM_NAV_CLEARANCE_DESKTOP = '1.5rem'

/** Tailwind class fragment for a `fixed` bottom-right trigger that must never sit over the mobile bottom nav (z-20) or its content. */
export const VYRA_TRIGGER_POSITION_CLASS = 'fixed z-30 right-5 md:right-6'
