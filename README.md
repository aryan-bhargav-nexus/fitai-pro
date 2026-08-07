# FitAI Pro — Complete Setup Guide

A world-class AI-powered gym member onboarding platform built with Next.js 14, Supabase, and Gemini AI.

---

## What You're Building

FitAI Pro lets gyms:
- Create member accounts that receive login credentials by email
- Have members upload their InBody report photo
- Get AI-generated trainer assessments, workout plans, and nutrition plans in 30 seconds
- Chat with an AI trainer 24/7

---

## Prerequisites (What You Need First)

Before starting, you need accounts at these free services:

| Service | Purpose | Free? |
|---------|---------|-------|
| [Supabase](https://supabase.com) | Database + Auth + Storage | ✓ Free |
| [Google AI Studio](https://aistudio.google.com) | Gemini AI API | ✓ Free |
| [Resend](https://resend.com) | Sending emails | ✓ Free tier |
| [Vercel](https://vercel.com) | Hosting | ✓ Free |
| [Node.js](https://nodejs.org) | Running the project locally | ✓ Free |

---

## Step 1 — Install Node.js

1. Go to [nodejs.org](https://nodejs.org)
2. Download the **LTS** version
3. Run the installer
4. Open a terminal and type `node --version` — you should see something like `v20.18.0`

---

## Step 2 — Set Up Supabase

1. Go to [supabase.com](https://supabase.com) and create a free account
2. Click **New Project**
3. Give it a name like "fitai-pro", set a strong database password, choose a region
4. Wait ~2 minutes for it to set up
5. Go to **SQL Editor** in the left sidebar
6. Open the file `supabase/schema.sql` from this project
7. Copy the **entire contents** and paste into the SQL Editor
8. Click **Run** — this creates all tables, security rules, and default AI prompts
9. Go to **Settings → API** and copy:
   - Project URL (looks like `https://xxx.supabase.co`)
   - `anon` public key
   - `service_role` secret key (keep this safe!)
10. Go to **Storage** → the `inbody-images` bucket is created automatically by the schema

---

## Step 3 — Get Your Gemini API Key

1. Go to [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
2. Click **Create API key**
3. Copy the key (starts with `AIza...`)

---

## Step 4 — Get Your Resend API Key

1. Go to [resend.com](https://resend.com) and create a free account
2. Go to **API Keys** and click **Create API Key**
3. Copy the key (starts with `re_...`)
4. **Important:** `lib/resend.ts` sends from `noreply@getvytal.in` — update `FROM_EMAIL` there if you're
   using a different verified domain. On the free plan, use `onboarding@resend.dev` for testing.

---

## Step 5 — Configure Environment Variables

1. In the `fitai-pro` folder, find `.env.local.example`
2. Create a copy named `.env.local` (remove `.example` from the name)
3. Fill in your values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
GEMINI_API_KEY=AIzaSy...your-key...
RESEND_API_KEY=re_your-resend-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_WHATSAPP_NUMBER=447700900000
```

Replace `447700900000` with your WhatsApp number (country code + number, no + sign, no spaces).

If you're working on billing or cron jobs, see `.env.local.example` for the additional
`RAZORPAY_*`, `CRON_SECRET`, and `ADMIN_ALERT_EMAIL` variables those features need — they're
optional for the core app to run locally.

---

## Step 6 — Run the Project Locally

Open a terminal in the `fitai-pro` folder and run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you should see the landing page!

Other useful scripts:

```bash
npm run typecheck   # TypeScript, no emit
npm run lint        # ESLint
npm run test        # Vitest unit tests
npm run build        # Production build
```

---

## Step 7 — Create Your Super Admin Account

1. Go to your Supabase project → **Authentication → Users**
2. Click **Add user → Create new user**
3. Enter your email and a password, click **Create User**
4. Now go to **SQL Editor** and run:
   ```sql
   UPDATE public.profiles SET role = 'super_admin' WHERE email = 'your-email@example.com';
   ```
5. Log in at [/login](http://localhost:3000/login) — you'll be redirected to `/admin`

---

## Step 8 — Create Your First Gym

1. In the Admin panel (`/admin`), click **Gyms → + Add Gym**
2. Enter the gym name, owner name, and owner email
3. Click Create — the gym owner gets a welcome email with their login credentials

---

## Step 9 — Members Get Their Plans

1. Gym owner logs in → clicks **+ Add Member** → enters member name + email
2. Member receives a welcome email with their login and temp password
3. Member logs in → goes through 3-step onboarding
4. Member uploads their InBody report photo
5. AI generates everything in ~30 seconds
6. Trainer gets an email with the full report

---

## Step 10 — Deploy to Vercel

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) → **New Project** → import your repo
3. Add all environment variables from `.env.local` in Vercel (Settings → Environment Variables)
4. Change `NEXT_PUBLIC_APP_URL` to your Vercel URL
5. Deploy!

---

## File Structure

```
fitai-pro/
├── app/
│   ├── page.tsx                    ← Redirects to /gyms (the real marketing homepage)
│   ├── layout.tsx                  ← Root layout (fonts, theme, toast)
│   ├── error.tsx / global-error.tsx ← App-wide error boundaries
│   ├── globals.css                 ← Global styles
│   ├── gyms/, about/, demo/, ...   ← Public marketing pages
│   ├── login/, signup/             ← Gym-side auth
│   ├── individual/                 ← Vytal Individual product (own auth, onboarding, app shell)
│   ├── onboard/page.tsx            ← Gym member onboarding
│   ├── member-dashboard/           ← Member dashboard + tabs
│   ├── gym-dashboard/              ← Gym owner / trainer dashboard
│   ├── admin/                      ← Super admin panel
│   └── api/                        ← API routes (60+), including:
│       ├── extract-inbody/, upload-inbody/  ← BCA/InBody image upload + AI reading
│       ├── generate-plans/         ← AI plan generation
│       ├── chat/, vyra/            ← Streaming AI chat / Vyra assistant
│       ├── create-member/, create-trainer/, create-gym/, delete-member/
│       ├── razorpay/                ← Billing (subscriptions, webhook)
│       ├── cron/                    ← Vercel Cron jobs (trial reminders, signals, retention)
│       └── admin/demo-generator/    ← Synthetic demo data (super-admin only)
├── components/                     ← UI components, grouped by product area (gym/, individual-app/, ui/, ...)
├── lib/
│   ├── supabase/client.ts          ← Browser Supabase client
│   ├── supabase/server.ts          ← Server Supabase client + service role
│   ├── gemini.ts                   ← All Gemini AI functions
│   ├── resend.ts                   ← Email functions
│   ├── razorpay.ts                 ← Billing/payment helpers
│   ├── error-logger.ts             ← Central error logging (error_logs table + critical-alert email)
│   └── services/                   ← Domain services (events, permissions, workout, memberState, ...)
├── types/index.ts                  ← TypeScript types
├── middleware.ts                   ← Auth routing middleware
├── supabase/                       ← Schema + migration .sql files (no CLI/link — paste into the SQL Editor by hand, one file at a time, in date order)
├── __tests__/                      ← Vitest unit tests
└── .env.local.example              ← Environment variable template
```

---

## User Roles

| Role | Access |
|------|--------|
| `super_admin` | Everything: all gyms, all members, edit AI prompts |
| `gym_owner` | Their gym's members only, can create members |
| `member` | Their own dashboard, plans, and AI chat only |

---

## Troubleshooting

**"RLS policy violation" errors**
→ Make sure you ran the full `schema.sql` in Supabase SQL Editor

**AI plans aren't generating**
→ Check your `GEMINI_API_KEY` is correct in `.env.local`

**Emails not sending**
→ Verify your `RESEND_API_KEY` and that you're using a verified sender email

**The 3D DNA helix is slow**
→ This is normal on low-end devices — Three.js requires a decent GPU

**Login redirects to wrong page**
→ Check the `profiles` table in Supabase — ensure the `role` column is set correctly

---

## Getting Started (Quick Reference):

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
