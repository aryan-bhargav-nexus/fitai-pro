# Vytal — Incident Response Runbook (startup-appropriate)

Not a SOC/SIEM. A short checklist for what to actually do if something looks wrong. Keep this document current as the team/vendors grow; it should stay readable in under 5 minutes during an actual incident.

## 1. Identify

Something looks like an incident if: unexpected data access patterns appear, a vendor notifies you of a breach on their end, credentials appear compromised, or a member/gym reports something suspicious. When in doubt, treat it as an incident and start this checklist — false alarms are cheap, missed real incidents are not.

## 2. Immediate containment

- **Revoke sessions**: for a specific compromised account, use Supabase Auth's admin API to force sign-out (the app already does `signOut({scope:'global'})` for normal sign-out — the same global-revocation capability is available to an admin for a compromised account via the Supabase dashboard's Auth section).
- **Rotate secrets** (in order of urgency, via the relevant vendor dashboard — do this from a trusted device):
  1. `SUPABASE_SERVICE_ROLE_KEY` — full DB bypass access; rotate first if this is suspected leaked.
  2. `GEMINI_API_KEY`
  3. `RESEND_API_KEY`
  4. `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`
  5. `CRON_SECRET`, `SEED_KEY`, `RAZORPAY_SETUP_KEY` — internal-only secrets, lower urgency but still worth rotating if in doubt.
  - After rotating, update the value in Vercel's environment variables and redeploy.

## 3. Scope the incident

- **Which gym(s)/member(s) affected**: query `member_events` for unusual activity in the relevant time window; check `auth.users.last_sign_in_at` / sign-in history in the Supabase Auth dashboard for the suspected account(s).
- **What data was exposed**: cross-reference the Data Inventory (Phase 2.5A audit) against what the compromised access point could reach — a leaked member session exposes only that member's own RLS-visible data; a leaked service-role key exposes everything.
- **Likely timeframe**: `error_logs` and `member_events` timestamps bound the window; Supabase's own audit/access logs (dashboard) can help confirm.

## 4. Preserve evidence

Before rotating anything that would erase logs: export the relevant `error_logs` / `member_events` / `billing_events` rows for the affected window (a simple SQL `SELECT` export is sufficient — this doesn't need special tooling). Note the exact time containment actions were taken.

## 5. Vendor escalation

| Vendor | What they hold | Escalation |
|---|---|---|
| Supabase | Everything (DB, auth, storage) | Supabase support/dashboard — check their status page and support channel for their own incidents |
| Google (Gemini API) | Prompts/health data sent for AI generation | Google Cloud/AI Studio support channel for the account in use |
| Vercel | Hosting, deployment | Vercel support/dashboard |
| Resend | Email delivery, recipient addresses | Resend support/dashboard |
| Razorpay | Payment/billing data | Razorpay support/dashboard |

(Specific emergency contacts aren't listed here — capture them from each vendor's actual support channel when you set up the account, and keep this table updated rather than guessing at contact details.)

## 6. Internal incident log

Keep a simple record (a doc, a spreadsheet — not new infrastructure) of: what happened, when detected, when contained, who was affected, what was done, and the final resolution. This is what you'd need to answer a grievance/regulatory inquiry later, and what makes the next incident faster to handle.

## 7. Notification decision

Whether and who to notify (affected members, affected gyms, a regulator) is a founder + legal decision made per-incident based on what was actually exposed — this runbook doesn't pre-decide it. Have the scoping from step 3 ready before making that call.

## 8. Post-incident

- Confirm all rotated secrets are live in production (a stale key still active anywhere is a re-opened door).
- Update this runbook with anything that didn't work as expected.
- If the incident revealed a genuine architectural gap (not just "we got unlucky"), track it the same way any other engineering risk is tracked.
