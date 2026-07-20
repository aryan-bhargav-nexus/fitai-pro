// Phase 7 Part 4 — pure authorization check for the Day 5/6 trial-reminder
// cron endpoint, extracted so it's testable without constructing a real
// NextRequest/Headers object. This repo deploys to Vercel (README "Step 10
// — Deploy to Vercel"); Vercel Cron automatically attaches
// `Authorization: Bearer <CRON_SECRET>` to its invocations when a
// `CRON_SECRET` env var exists on the project — it does NOT send a custom
// `x-cron-secret` header. Both are accepted here, whichever the caller
// actually sends, so Vercel's real invocation and this codebase's existing
// manual/`x-cron-secret` convention (used by the sibling cron routes) both
// keep working. No secret is ever accepted if CRON_SECRET itself is unset —
// an unset secret must never make the route treat every request as
// authorized.
export function isAuthorizedCronRequest(
  headers: { authorization: string | null; xCronSecret: string | null },
  expectedSecret: string | undefined | null,
): boolean {
  if (!expectedSecret) return false
  if (headers.authorization === `Bearer ${expectedSecret}`) return true
  if (headers.xCronSecret === expectedSecret) return true
  return false
}
