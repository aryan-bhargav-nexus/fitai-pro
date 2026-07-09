# Email verification — Supabase setup

The code changes add email-ownership verification to **individual** self-serve
signups (`/try` free and `/signup` paid). Org-owner signups (`/get-started`) and
admin-created members/gyms are unchanged (still auto-confirmed).

For it to work end to end, complete these one-time steps in the Supabase
dashboard (project `vurfbjsweattpiswmoft`). Until step 1 is done, the app keeps
working exactly as before (the signup route returns `verified: true` and users go
straight in) — so you can deploy the code first and flip this on when ready.

## 1. Turn on email confirmation
Authentication → **Sign In / Providers** → Email → enable **Confirm email**. Save.

This is what actually blocks unconfirmed accounts from logging in.

## 2. Set the Site URL and allowed redirect URLs
Authentication → **URL Configuration**:

- **Site URL:** `https://getvytal.vercel.app`
- **Redirect URLs** — add all of these:
  - `https://getvytal.vercel.app/onboard`
  - `https://getvytal.vercel.app/upgrade`
  - `https://getvytal.vercel.app/auth/confirm`
  - `http://localhost:3000/onboard`
  - `http://localhost:3000/upgrade`
  - `http://localhost:3000/auth/confirm`

(Or a wildcard `https://getvytal.vercel.app/**` and `http://localhost:3000/**`.)

## 3. Update the "Confirm signup" email template
Authentication → **Email Templates** → **Confirm signup**. Replace the confirm
link so it points at our callback using a **token hash** (this makes the link
work even when opened on a different device/browser than the one used to sign up):

```html
<h2>Confirm your Vytal account</h2>
<p>Tap below to verify your email and unlock your plan.</p>
<p>
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}">
    Confirm my email
  </a>
</p>
```

The important part is the `href`. Keep `type=email` and the `{{ .TokenHash }}` /
`{{ .RedirectTo }}` template variables exactly as shown.

## 4. (Recommended) Custom SMTP so emails actually deliver at scale
Supabase's built-in email sender has a low hourly cap and is meant for testing.
For production, set up custom SMTP (Authentication → Emails → SMTP Settings) —
you can point it at Resend once you've verified a sending domain there. Note the
app's own transactional sender is still `onboarding@resend.dev`, which only
delivers to your own address until a domain is verified in Resend.

---

## How the flow works after setup
1. User signs up on `/try` or `/signup`.
2. `POST /api/signup-individual` calls Supabase `signUp`, which emails a link.
   No session is returned, so the page shows a **"Check your email"** screen.
3. User clicks the link → `GET /auth/confirm` verifies the token, sets the
   session cookie, and redirects to `next` (`/onboard` for free, `/upgrade` for
   paid, where they complete payment).
4. If an unverified user tries to log in, the login page detects the
   "email not confirmed" error and automatically resends a fresh link.

If **Confirm email** is left OFF (step 1 skipped), signups behave as before —
the code detects the returned session and signs the user straight in.
