import { Resend } from 'resend'
import { escapeHtml } from '@/lib/html-escape'

function getResend() {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set')
  return new Resend(process.env.RESEND_API_KEY)
}

const FROM_EMAIL = 'Vytal <noreply@getvytal.in>'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
const ADMIN_ALERT_EMAIL = process.env.ADMIN_ALERT_EMAIL || 'cpt.aryanbhargav@gmail.com'

// Sends a critical-error alert to the super admin's inbox.
export async function sendErrorAlertEmail(
  source: string,
  message: string,
  context?: Record<string, unknown> | null
) {
  const resend = getResend()
  const when = new Date().toISOString()
  const contextRows = context
    ? Object.entries(context)
        .map(([k, v]) => `<tr><td style="color:#666;padding:2px 12px 2px 0">${escapeHtml(k)}</td><td style="color:#ccc;font-family:monospace">${escapeHtml(v)}</td></tr>`)
        .join('')
    : ''
  const { data, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: ADMIN_ALERT_EMAIL,
    subject: `🚨 Vytal alert: ${source}`,
    html: `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  body { font-family: Inter, -apple-system, sans-serif; background:#000; color:#fff; margin:0; padding:0; }
  .container { max-width:600px; margin:0 auto; padding:40px 20px; }
  .logo { font-size:22px; font-weight:800; background:linear-gradient(135deg,#3B82F6,#22D3EE); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
  .badge { display:inline-block; background:rgba(239,68,68,0.15); color:#f87171; border:1px solid rgba(239,68,68,0.3); font-size:11px; font-weight:700; padding:4px 10px; border-radius:20px; text-transform:uppercase; letter-spacing:1px; margin:16px 0; }
  .card { background:#111; border:1px solid #1a1a1a; border-radius:12px; padding:24px; margin:16px 0; }
  .msg { font-family:monospace; color:#f87171; font-size:14px; background:#0a0a0a; padding:12px 16px; border-radius:8px; border:1px solid #1a1a1a; word-break:break-word; }
  .footer { color:#333; font-size:12px; margin-top:32px; }
</style></head>
<body><div class="container">
  <div class="logo">Vytal</div>
  <div class="badge">Critical Error</div>
  <div class="card">
    <p style="color:#888;margin:0 0 8px">Source: <strong style="color:#fff">${escapeHtml(source)}</strong></p>
    <p style="color:#888;margin:0 0 12px">Time: ${when}</p>
    <div class="msg">${escapeHtml(message)}</div>
    ${contextRows ? `<table style="margin-top:16px;font-size:13px">${contextRows}</table>` : ''}
  </div>
  <div class="footer">© 2026 Vytal · Automated system alert</div>
</div></body></html>
    `,
  })
  if (error) throw new Error(`Failed to send alert email: ${error.message}`)
  return data
}

// Sends a Founding Partner / demo application to the Vytal inbox.
export async function sendFoundingPartnerEmail(data: {
  name: string
  email: string
  businessName?: string
  businessType?: string
  city?: string
  count?: string
  phone?: string
  message?: string
}) {
  const resend = getResend()
  const rows = ([
    ['Name', data.name],
    ['Email', data.email],
    ['Business', data.businessName],
    ['Type', data.businessType],
    ['City', data.city],
    ['Members / clients', data.count],
    ['Phone', data.phone],
    ['Message', data.message],
  ] as [string, string | undefined][])
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#888;white-space:nowrap;vertical-align:top">${k}</td><td style="color:#fff">${(v && v.trim()) ? escapeHtml(v) : '—'}</td></tr>`)
    .join('')
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: ['get.vital.ai@gmail.com', ADMIN_ALERT_EMAIL],
    subject: `🚀 Founding Partner application — ${data.businessName || data.name}`,
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,-apple-system,sans-serif;background:#0a0a0a;color:#fff;margin:0;padding:32px">
      <div style="font-size:20px;font-weight:800;background:linear-gradient(135deg,#3B82F6,#22D3EE);-webkit-background-clip:text;-webkit-text-fill-color:transparent">Vytal</div>
      <h2 style="margin:16px 0 4px">New Founding Partner application</h2>
      <table style="font-size:14px;margin-top:12px;border-collapse:collapse">${rows}</table>
    </body></html>`,
  })
  if (error) throw new Error(`Failed to send founding-partner email: ${error.message}`)
  return sent
}

// Sends a "Book a Demo" request from the new website to the Vytal inbox.
export async function sendDemoRequestEmail(data: {
  name: string
  email: string
  gymName?: string
  memberCount?: string
  phone?: string
  role?: string
  currentSoftware?: string
  message?: string
}) {
  const resend = getResend()
  const rows = ([
    ['Name', data.name],
    ['Work email', data.email],
    ['Gym', data.gymName],
    ['Approx. members', data.memberCount],
    ['Role', data.role],
    ['Phone / WhatsApp', data.phone],
    ['Current software', data.currentSoftware],
    ['Message', data.message],
  ] as [string, string | undefined][])
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#888;white-space:nowrap;vertical-align:top">${k}</td><td style="color:#fff">${(v && v.trim()) ? escapeHtml(v) : '—'}</td></tr>`)
    .join('')
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: ['get.vital.ai@gmail.com', ADMIN_ALERT_EMAIL],
    subject: `📅 Demo request — ${data.gymName || data.name}`,
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,-apple-system,sans-serif;background:#0a0a0a;color:#fff;margin:0;padding:32px">
      <div style="font-size:20px;font-weight:800;background:linear-gradient(135deg,#3B82F6,#22D3EE);-webkit-background-clip:text;-webkit-text-fill-color:transparent">Vytal</div>
      <h2 style="margin:16px 0 4px">New demo request</h2>
      <table style="font-size:14px;margin-top:12px;border-collapse:collapse">${rows}</table>
    </body></html>`,
  })
  if (error) throw new Error(`Failed to send demo-request email: ${error.message}`)
  return sent
}

// Sends a short confirmation to the prospect after a successful demo request.
// Best-effort only — never blocks or reverses the lead being stored.
export async function sendDemoConfirmationEmail(data: { name: string; email: string; gymName?: string }) {
  const resend = getResend()
  const firstName = data.name.trim().split(' ')[0] || data.name
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: data.email,
    subject: `We've got your demo request, ${firstName}`,
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,-apple-system,sans-serif;background:#0a0a0a;color:#fff;margin:0;padding:32px">
      <div style="font-size:20px;font-weight:800;background:linear-gradient(135deg,#3B82F6,#22D3EE);-webkit-background-clip:text;-webkit-text-fill-color:transparent">Vytal</div>
      <h2 style="margin:16px 0 8px">Thanks, ${escapeHtml(firstName)} — we've got it.</h2>
      <p style="color:#888;line-height:1.6">Your demo request${data.gymName ? ` for ${escapeHtml(data.gymName)}` : ''} has been received. Our team will reach out shortly to schedule a time.</p>
      <p style="color:#888;line-height:1.6">In the meantime, feel free to reply to this email with any questions.</p>
    </body></html>`,
  })
  if (error) throw new Error(`Failed to send demo-confirmation email: ${error.message}`)
  return sent
}

// Notifies the founder inbox of a new Vytal Individual private-beta
// waitlist signup. Mirrors sendDemoRequestEmail's field-table layout.
export async function sendIndividualWaitlistNotification(data: {
  firstName: string
  lastName: string
  email: string
  fitnessGoal: string
  currentGym?: string
  country: string
}) {
  const resend = getResend()
  const rows = ([
    ['Name', `${data.firstName} ${data.lastName}`],
    ['Email', data.email],
    ['Fitness goal', data.fitnessGoal],
    ['Current gym', data.currentGym],
    ['Country', data.country],
    ['Timestamp', new Date().toISOString()],
  ] as [string, string | undefined][])
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#888;white-space:nowrap;vertical-align:top">${k}</td><td style="color:#fff">${(v && v.trim()) ? escapeHtml(v) : '—'}</td></tr>`)
    .join('')
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: [ADMIN_ALERT_EMAIL],
    subject: `New Vytal Individual Waitlist Signup`,
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,-apple-system,sans-serif;background:#0a0a0a;color:#fff;margin:0;padding:32px">
      <div style="font-size:20px;font-weight:800;background:linear-gradient(135deg,#3B82F6,#10B981);-webkit-background-clip:text;-webkit-text-fill-color:transparent">Vytal Individual</div>
      <h2 style="margin:16px 0 4px">New private-beta waitlist signup</h2>
      <table style="font-size:14px;margin-top:12px;border-collapse:collapse">${rows}</table>
    </body></html>`,
  })
  if (error) throw new Error(`Failed to send individual-waitlist notification email: ${error.message}`)
  return sent
}

// Best-effort welcome/confirmation sent to the person who just joined the
// Vytal Individual waitlist. No release date or feature promises — this is
// a private beta, and the copy must not imply otherwise.
export async function sendIndividualWaitlistConfirmation(data: { firstName: string; email: string }) {
  const resend = getResend()
  const firstName = data.firstName.trim() || 'there'
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: data.email,
    subject: `You're on the Vytal Individual waitlist`,
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,-apple-system,sans-serif;background:#071018;color:#fff;margin:0;padding:0">
      <div style="max-width:560px;margin:0 auto;padding:40px 24px">
        <div style="font-size:22px;font-weight:800;background:linear-gradient(135deg,#3B82F6,#10B981);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:28px">Vytal</div>
        <div style="background:#111827;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:28px">
          <h1 style="font-size:22px;font-weight:700;margin:0 0 12px;color:#fff">Hi ${escapeHtml(firstName)}, you're on the list.</h1>
          <p style="color:#9CA3AF;line-height:1.7;margin:0 0 16px">Thanks for your interest in Vytal Individual. You've joined our private beta waitlist — the same intelligence platform trusted by gyms, now being built for individual members.</p>
          <p style="color:#9CA3AF;line-height:1.7;margin:0 0 16px">We're currently focused on partnering with gyms, and Vytal Individual is being developed alongside that platform. We don't have a release date to share yet, but we'll keep you updated as things evolve.</p>
          <p style="color:#9CA3AF;line-height:1.7;margin:0">In the meantime, feel free to reply to this email with any questions.</p>
        </div>
        <p style="color:#374151;font-size:12px;margin-top:28px">© ${new Date().getFullYear()} Vytal. This email was sent to ${escapeHtml(data.email)} because you joined the Vytal Individual waitlist.</p>
      </div>
    </body></html>`,
  })
  if (error) throw new Error(`Failed to send individual-waitlist confirmation email: ${error.message}`)
  return sent
}

// Phase 6 Part 9/10/11, reconciled to the 7-day trial by Phase 6.7 Part 7/8
// — Day 5/6 trial reminders. Same disclosure content both days (current
// Starter trial access, selected plan, exact amount, exact charge date,
// recurring-billing notice, manage/cancel path per Phase 0.6 Section 8's
// no-manufactured-urgency rule) — only the headline urgency differs, and
// even that stays factual ("in 2 days" / "tomorrow"), never manipulative.
//
// Phase 6.7 Part 4/7: CURRENT trial access (always Starter) and the
// UPCOMING selected paid plan (Starter/Pro/Elite) are never conflated —
// the copy states both explicitly, exactly as Part 7's worked example
// requires ("You're currently enjoying Vytal Starter during your free
// trial. Your selected Pro subscription is scheduled to begin on...").
function trialReminderHtml(opts: { firstName: string; headline: string; selectedPlanLabel: string; selectedPriceInr: number; chargeDate: string }) {
  const inr = '₹' + opts.selectedPriceInr.toLocaleString('en-IN')
  const body = `You're currently enjoying Vytal Starter during your free trial. Your selected ${opts.selectedPlanLabel} subscription is scheduled to begin on ${opts.chargeDate} at ${inr}/month.`
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,-apple-system,sans-serif;background:#071018;color:#fff;margin:0;padding:0">
    <div style="max-width:560px;margin:0 auto;padding:40px 24px">
      <div style="font-size:22px;font-weight:800;background:linear-gradient(135deg,#3B82F6,#10B981);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:28px">Vytal</div>
      <div style="background:#111827;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:28px">
        <h1 style="font-size:22px;font-weight:700;margin:0 0 12px;color:#fff">Hi ${escapeHtml(opts.firstName)}, ${escapeHtml(opts.headline)}</h1>
        <p style="color:#9CA3AF;line-height:1.7;margin:0 0 16px">${escapeHtml(body)}</p>
        <table style="width:100%;font-size:14px;margin:20px 0;border-collapse:collapse">
          <tr><td style="padding:6px 0;color:#6B7280">Current access</td><td style="padding:6px 0;color:#fff;text-align:right">Vytal Starter (trial)</td></tr>
          <tr><td style="padding:6px 0;color:#6B7280">Selected plan</td><td style="padding:6px 0;color:#fff;text-align:right">${escapeHtml(opts.selectedPlanLabel)}</td></tr>
          <tr><td style="padding:6px 0;color:#6B7280">Price after trial</td><td style="padding:6px 0;color:#fff;text-align:right">${inr}/month</td></tr>
          <tr><td style="padding:6px 0;color:#6B7280">First charge</td><td style="padding:6px 0;color:#fff;text-align:right">${escapeHtml(opts.chargeDate)}</td></tr>
        </table>
        <p style="color:#6B7280;line-height:1.7;margin:0 0 16px;font-size:13px">Your subscription will renew automatically each month according to your payment authorization, until you cancel. You can manage or cancel any time from Settings.</p>
        <a href="${APP_URL}/individual/app/subscription" style="display:inline-block;background:linear-gradient(135deg,#3B82F6,#10B981);color:#000;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;font-size:14px;margin-top:8px">Manage subscription →</a>
      </div>
      <p style="color:#374151;font-size:12px;margin-top:28px">© ${new Date().getFullYear()} Vytal.</p>
    </div>
  </body></html>`
}

export async function sendTrialDay5ReminderEmail(data: { to: string; firstName: string; selectedPlanLabel: string; selectedPriceInr: number; chargeDate: string }) {
  const resend = getResend()
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: data.to,
    subject: 'Your Vytal trial ends in 2 days',
    html: trialReminderHtml({
      firstName: data.firstName,
      headline: 'your 7-day trial ends in 2 days.',
      selectedPlanLabel: data.selectedPlanLabel,
      selectedPriceInr: data.selectedPriceInr,
      chargeDate: data.chargeDate,
    }),
  })
  if (error) throw new Error(`Failed to send trial day-5 reminder: ${error.message}`)
  return sent
}

export async function sendTrialDay6ReminderEmail(data: { to: string; firstName: string; selectedPlanLabel: string; selectedPriceInr: number; chargeDate: string }) {
  const resend = getResend()
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: data.to,
    subject: 'Your Vytal trial ends tomorrow',
    html: trialReminderHtml({
      firstName: data.firstName,
      headline: 'your Vytal trial ends tomorrow.',
      selectedPlanLabel: data.selectedPlanLabel,
      selectedPriceInr: data.selectedPriceInr,
      chargeDate: data.chargeDate,
    }),
  })
  if (error) throw new Error(`Failed to send trial day-6 reminder: ${error.message}`)
  return sent
}

// Phase 6.5 Part 14, reconciled to the 7-day trial by Phase 6.7 Part 15/22 —
// the Vytal Individual waitlist launch announcement. Built and ready; NOT
// wired to any automatic trigger anywhere in this codebase — only
// /api/admin/waitlist-launch can call this, and only a super_admin, in an
// explicit `send` or `test` request, can reach that route. No trial
// language: the 7-day trial has not been verified against a real/TEST-mode
// Razorpay account (Phase 6 report Section 2), so this copy stays
// deliberately trial-silent until the production billing/trial funnel
// passes final launch verification (Phase 6.7 Part 15) — never advertise a
// duration this codebase hasn't proven end-to-end.
export async function sendLaunchAnnouncementEmail(data: { to: string; firstName: string }) {
  const resend = getResend()
  const firstName = (data.firstName || 'there').trim() || 'there'
  const { data: sent, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to: data.to,
    subject: 'Vytal Individual is officially live.',
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,-apple-system,sans-serif;background:#071018;color:#fff;margin:0;padding:0">
      <div style="max-width:560px;margin:0 auto;padding:40px 24px">
        <div style="font-size:22px;font-weight:800;background:linear-gradient(135deg,#3B82F6,#10B981);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:28px">Vytal</div>
        <div style="background:#111827;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:28px">
          <h1 style="font-size:24px;font-weight:700;margin:0 0 16px;color:#fff">Your fitness should understand you.</h1>
          <p style="color:#9CA3AF;line-height:1.7;margin:0 0 16px">Hi ${escapeHtml(firstName)}, the wait is over.</p>
          <p style="color:#9CA3AF;line-height:1.7;margin:0 0 16px">Vytal Individual is now live — a personal fitness intelligence system designed to understand your goals, training, nutrition and progress, and adapt as you do.</p>
          <p style="color:#9CA3AF;line-height:1.7;margin:0 0 24px">Meet VYRA, powered by Vytal Intelligence — your AI fitness companion that understands your Vytal journey and helps you make sense of and adapt your training and nutrition as life changes.</p>
          <a href="${APP_URL}/individual" style="display:inline-block;background:linear-gradient(135deg,#3B82F6,#10B981);color:#000;font-weight:700;padding:16px 32px;border-radius:12px;text-decoration:none;font-size:16px">Get Started →</a>
        </div>
        <p style="color:#374151;font-size:12px;margin-top:28px">© ${new Date().getFullYear()} Vytal. This email was sent to ${escapeHtml(data.to)} because you joined the Vytal Individual waitlist. <a href="mailto:get.vital.ai@gmail.com?subject=Unsubscribe" style="color:#4B5563">Unsubscribe</a></p>
      </div>
    </body></html>`,
  })
  if (error) throw new Error(`Failed to send launch announcement: ${error.message}`)
  return sent
}

export async function sendWelcomeEmail(
  to: string,
  name: string,
  tempPassword: string,
  gymName: string
) {
  const resend = getResend()
  const { data, error } = await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Welcome to ${gymName} — Your Vytal Account`,
    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Inter, -apple-system, sans-serif; background: #000; color: #fff; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
    .logo { font-size: 28px; font-weight: 800; background: linear-gradient(135deg, #3B82F6, #22D3EE); -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 32px; }
    .card { background: #111; border: 1px solid #1a1a1a; border-radius: 16px; padding: 32px; margin: 24px 0; }
    h1 { font-size: 28px; font-weight: 700; margin: 0 0 16px; }
    p { color: #888; line-height: 1.6; margin: 0 0 16px; }
    .cred-label { font-size: 12px; color: #555; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }
    .cred-value { font-family: monospace; font-size: 16px; color: #3B82F6; background: #0a0a0a; padding: 12px 16px; border-radius: 8px; border: 1px solid #1a1a1a; margin-bottom: 16px; }
    .btn { display: inline-block; background: linear-gradient(135deg, #3B82F6, #22D3EE); color: #000; font-weight: 700; padding: 16px 32px; border-radius: 12px; text-decoration: none; font-size: 16px; margin: 16px 0; }
    .footer { color: #333; font-size: 12px; margin-top: 40px; }
    .steps { counter-reset: step; }
    .step { display: flex; gap: 16px; margin-bottom: 20px; }
    .step-num { background: #3B82F6; color: #000; font-weight: 700; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 13px; }
    .step-text p { margin: 0; }
    .step-text strong { color: #fff; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">Vytal</div>
    <div class="card">
      <h1>Welcome, ${escapeHtml(name)}! 👋</h1>
      <p>Your ${escapeHtml(gymName)} trainer has set up your Vytal account. You now have access to AI-powered personalised workout plans, nutrition guides, and your own 24/7 AI assistant.</p>

      <p>Here are your login credentials:</p>

      <div class="cred-label">Email Address</div>
      <div class="cred-value">${escapeHtml(to)}</div>

      <div class="cred-label">Temporary Password</div>
      <div class="cred-value">${tempPassword}</div>

      <a href="${APP_URL}/login" class="btn">Log In Now →</a>

      <p style="margin-top: 24px; font-size: 13px;">After logging in, you'll be guided through a quick onboarding — upload your body composition report and get your personalised plans generated in under 30 seconds.</p>
    </div>

    <div class="card">
      <h2 style="margin: 0 0 20px; font-size: 18px;">Getting started</h2>
      <div class="steps">
        <div class="step">
          <div class="step-num">1</div>
          <div class="step-text"><strong>Log in</strong> with the credentials above</div>
        </div>
        <div class="step">
          <div class="step-num">2</div>
          <div class="step-text"><strong>Enter your goals</strong> and health information</div>
        </div>
        <div class="step">
          <div class="step-num">3</div>
          <div class="step-text"><strong>Upload your body composition report</strong> photo</div>
        </div>
        <div class="step">
          <div class="step-num">4</div>
          <div class="step-text"><strong>Get your plans</strong> in under 30 seconds</div>
        </div>
      </div>
    </div>

    <div class="footer">
      <p>© 2026 Vytal. This email was sent to ${escapeHtml(to)} because your gym created an account for you.</p>
    </div>
  </div>
</body>
</html>
    `,
  })

  if (error) throw new Error(`Failed to send welcome email: ${error.message}`)
  return data
}

export async function sendPlanReadyEmail(
  to: string,
  trainerEmail: string,
  memberName: string,
  gymName: string,
  assessment: string,
  workoutPlan: string,
  nutritionPlan: string
) {
  const trainerHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Inter, -apple-system, sans-serif; background: #000; color: #fff; margin: 0; padding: 0; }
    .container { max-width: 700px; margin: 0 auto; padding: 40px 20px; }
    .logo { font-size: 24px; font-weight: 800; background: linear-gradient(135deg, #3B82F6, #22D3EE); -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 32px; }
    .badge { display: inline-block; background: #3B82F6; color: #000; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 20px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 24px; }
    h1 { font-size: 26px; font-weight: 700; margin: 0 0 8px; }
    h2 { font-size: 18px; font-weight: 600; color: #3B82F6; margin: 32px 0 16px; border-bottom: 1px solid #1a1a1a; padding-bottom: 8px; }
    p { color: #888; line-height: 1.6; margin: 0 0 16px; }
    .section { background: #111; border: 1px solid #1a1a1a; border-radius: 12px; padding: 24px; margin: 16px 0; }
    pre { white-space: pre-wrap; font-family: inherit; color: #ccc; font-size: 14px; margin: 0; line-height: 1.7; }
    .footer { color: #333; font-size: 12px; margin-top: 40px; border-top: 1px solid #111; padding-top: 24px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">Vytal</div>
    <div class="badge">New Member Plans Ready</div>
    <h1>Plans generated for ${escapeHtml(memberName)}</h1>
    <p>Vytal has successfully generated personalised plans for your new member. Review them below.</p>

    <h2>Trainer Assessment</h2>
    <div class="section"><pre>${escapeHtml(assessment)}</pre></div>

    <h2>Workout Plan (Summary)</h2>
    <div class="section"><pre>${escapeHtml(workoutPlan.substring(0, 1000))}...</pre></div>

    <h2>Nutrition Plan (Summary)</h2>
    <div class="section"><pre>${escapeHtml(nutritionPlan.substring(0, 1000))}...</pre></div>

    <div class="footer">
      <p>© 2026 Vytal — ${escapeHtml(gymName)}</p>
    </div>
  </div>
</body>
</html>
  `

  const resend = getResend()
  const promises = [
    resend.emails.send({
      from: FROM_EMAIL,
      to: trainerEmail,
      subject: `[Vytal] Plans ready for ${memberName} — ${gymName}`,
      html: trainerHtml,
    }),
  ]

  const results = await Promise.all(promises)
  return results
}
