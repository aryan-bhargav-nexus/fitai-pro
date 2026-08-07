import { randomInt } from 'crypto'

// Ambiguous characters (0/O, 1/I/l) are excluded so a temp password read
// aloud or hand-typed from an email doesn't get mistyped.
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'

// Uses crypto.randomInt (CSPRNG) rather than Math.random, which is not
// safe for generating credentials even short-lived, emailed ones.
export function generateTempPassword(length = 12): string {
  return Array.from({ length }, () => CHARS[randomInt(CHARS.length)]).join('')
}
