// Vytal Individual — adaptive check-in cadence configuration (Phase 4,
// Part 16). All timing/threshold constants live here, documented and
// centralized, rather than buried inline across UI components.

/** Never surface more than one unsolicited check-in prompt within this window. */
export const CHECKIN_MIN_INTERVAL_HOURS = 20

/** Don't re-ask the same domain again within this many days. */
export const CHECKIN_DOMAIN_COOLDOWN_DAYS = 3

/** How many recent check-ins in a domain to look at when checking for a pattern. */
export const PATTERN_WINDOW_SIZE = 3

/** A normalized score at or below this counts as "poor" for pattern purposes. */
export const PATTERN_POOR_THRESHOLD = 40

/** At least this many of the last PATTERN_WINDOW_SIZE must be poor to count as a pattern (Phase 4 Part 18: one bad day is not a pattern). */
export const PATTERN_MIN_POOR_COUNT = 2
