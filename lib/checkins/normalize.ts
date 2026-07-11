import type { Direction } from './questions'

// Deterministic, direction-aware 0-100 normalization. Never averaged across
// dimensions into an overall score — each stays independent, per Part 15/28.
export function normalizeScore(raw: number, direction: Direction): number {
  switch (direction) {
    case 'higher_better':
      return Math.round(((raw - 1) / 4) * 100)
    case 'lower_better':
      return Math.round(((5 - raw) / 4) * 100)
    case 'target_middle':
      return Math.round(100 - (Math.abs(raw - 3) / 2) * 100)
  }
}
