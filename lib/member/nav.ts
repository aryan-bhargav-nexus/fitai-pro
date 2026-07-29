// Vytal — Phase 4B shared member navigation. Pure active-state logic,
// factored out of MemberNavigation.tsx so it's unit-testable without a
// browser/DOM harness. Same rule IndividualShell already used inline:
// the root destination ("Home") only matches exactly, every other
// destination matches by prefix so a nested route (e.g. /training/history)
// still highlights its parent tab.
export function isNavItemActive(href: string, pathname: string, rootHref: string): boolean {
  if (href === rootHref) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}
