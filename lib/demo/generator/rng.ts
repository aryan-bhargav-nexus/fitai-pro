// Deterministic PRNG for the Developer Demo Gym Generator. Every member
// spec/BCA/attendance/checkin/workout series is a pure function of
// (seed, index) — nothing here reads the clock for its randomness (Date.now()
// is only ever used as the anchor for "N days ago" arithmetic, never to seed
// entropy). This makes a batch call idempotent-in-shape: re-requesting
// members [15..30) of the same job always produces the same category/
// demographic mix, which is what lets the client paginate a job across many
// HTTP requests without a server-side job table.

/** Mulberry32 — small, fast, good-enough statistical quality for synthetic
 *  demo data (not cryptographic, never used for anything security-sensitive). */
export function mulberry32(seed: number): () => number {
  let a = seed
  return function next() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable string -> 32-bit int hash (djb2) so a human-readable seed string
 *  ("2026-07-30-my-gym") maps to a deterministic mulberry32 starting state. */
export function hashSeed(seed: string): number {
  let h = 5381
  for (let i = 0; i < seed.length; i++) {
    h = (h * 33) ^ seed.charCodeAt(i)
  }
  return h >>> 0
}

/** One RNG per member index, derived from (jobSeed, index) — NOT a shared
 *  stream advanced member-by-member. This is what makes generating member
 *  #37 alone (e.g. a single-member retry) produce byte-identical output to
 *  generating it as part of a full 0..500 run. */
export function memberRng(jobSeed: string, index: number): () => number {
  return mulberry32(hashSeed(`${jobSeed}:${index}`) ^ (index * 0x9e3779b1))
}

export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min
}

export function randFloat(rng: () => number, min: number, max: number, decimals = 1): number {
  const v = rng() * (max - min) + min
  const p = 10 ** decimals
  return Math.round(v * p) / p
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]
}

/** Weighted pick — weights need not sum to 1. */
export function pickWeighted<T>(rng: () => number, items: readonly { value: T; weight: number }[]): T {
  const total = items.reduce((s, i) => s + i.weight, 0)
  let r = rng() * total
  for (const item of items) {
    r -= item.weight
    if (r <= 0) return item.value
  }
  return items[items.length - 1].value
}

export function chance(rng: () => number, probability: number): boolean {
  return rng() < probability
}

/** Approximate standard normal via the Box-Muller transform — used for
 *  demographic/BCA jitter so values cluster realistically around a mean
 *  instead of a flat uniform spread. */
export function gaussian(rng: () => number, mean: number, stdDev: number): number {
  const u1 = Math.max(rng(), 1e-9)
  const u2 = rng()
  const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  return mean + z0 * stdDev
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
