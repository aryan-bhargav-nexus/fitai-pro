export type AudienceKey = 'gyms' | 'trainers' | 'academies' | 'individuals'
export type CtaType = 'demo' | 'waitlist'

export interface Audience {
  key: AudienceKey
  label: string        // toggle label
  navLabel: string
  path: string
  accent: string       // per-audience accent colour
  badge: string
  heroTitle: string    // split into words for the animated hero
  heroSubtitle: string
  ctaType: CtaType
  ctaLabel: string
  pains: { title: string; desc: string }[]
  features: { icon: string; title: string; desc: string }[]
  steps: { title: string; desc: string }[]
  pricing: { headline: string; detail: string }
  plans: { title: string; price: number; note?: string; highlight?: boolean; features?: string[] }[]
}

export const audiences: Record<AudienceKey, Audience> = {
  gyms: {
    key: 'gyms',
    label: 'Gyms',
    navLabel: 'For Gyms',
    path: '/gyms',
    accent: '#3B82F6',
    badge: '✦ For Gyms & Studios',
    heroTitle: 'Onboard every member in 30 seconds',
    heroSubtitle:
      'Turn a single InBody scan into a personalised workout plan, nutrition guide and trainer assessment — automatically, the moment anyone joins your gym.',
    ctaType: 'waitlist',
    ctaLabel: 'Join Waitlist',
    pains: [
      { title: '2–3 hours per member', desc: 'Trainers burn hours writing plans by hand instead of coaching on the floor.' },
      { title: 'Generic, forgettable plans', desc: 'Cookie-cutter programmes that ignore InBody data and get abandoned in a week.' },
      { title: 'Members drift and churn', desc: 'Without a personal plan from day one, new members lose momentum and cancel.' },
    ],
    features: [
      { icon: '⚡', title: 'Instant onboarding', desc: 'Scan-to-plan in under 30 seconds for every new member.' },
      { icon: '📊', title: 'InBody-driven', desc: 'Plans built from real body-composition data, not guesswork.' },
      { icon: '🧑‍🏫', title: 'Trainer assessments', desc: 'Professional written assessments generated for your coaches.' },
      { icon: '📈', title: 'Full visibility', desc: 'Every member, plan and metric in one owner dashboard.' },
      { icon: '📨', title: 'Auto reports', desc: 'Plans land in your trainers’ inbox the second they’re ready.' },
      { icon: '🔁', title: 'Re-scan tracking', desc: 'Progress charts across every InBody scan over time.' },
    ],
    steps: [
      { title: 'Add a member', desc: 'Create the member in your dashboard — they get instant login details.' },
      { title: 'Upload the InBody', desc: 'Snap the InBody report; the AI reads every metric.' },
      { title: 'Plans generate', desc: 'Workout, nutrition and assessment appear in seconds.' },
      { title: 'Member trains', desc: 'They open their portal with a plan and a 24/7 AI trainer.' },
    ],
    pricing: {
      headline: 'See it work on your gym floor',
      detail: 'Book a live demo and watch Vytal turn a single InBody scan into a full member plan in under a minute.',
    },
    plans: [
      { title: 'Up to 50 members', price: 4999 },
      { title: 'Up to 100 members', price: 8999, highlight: true },
      { title: 'Up to 150 members', price: 11999 },
    ],
  },

  trainers: {
    key: 'trainers',
    label: 'Trainers',
    navLabel: 'Private Trainers',
    path: '/trainers',
    accent: '#5AC8FA',
    badge: '✦ For Private & Personal Trainers',
    heroTitle: 'Your coaching, cloned by AI',
    heroSubtitle:
      'Give every client a plan that reflects their body, their equipment and their goals — in seconds. Look like a team of ten while staying a team of one.',
    ctaType: 'waitlist',
    ctaLabel: 'Join Waitlist',
    pains: [
      { title: 'Capped by your hours', desc: 'You can only write so many plans a week — your income has a ceiling.' },
      { title: 'Plans that ignore reality', desc: 'Clients train at home with random kit; generic templates don’t fit.' },
      { title: 'Admin eats your evenings', desc: 'Programming, tweaking and nutrition math steal the time you’d rather coach in.' },
    ],
    features: [
      { icon: '🏋️', title: 'Equipment-aware', desc: 'Plans use exactly what each client owns — bands, dumbbells or a full rack.' },
      { icon: '🎯', title: 'Goal-specific', desc: 'Marathon, first pull-up, fat loss — programming tuned to the target.' },
      { icon: '🥗', title: 'Allergen-safe nutrition', desc: 'Meal plans that respect every allergy and dietary preference.' },
      { icon: '📱', title: 'Client portal', desc: 'Each client gets their own app with a 24/7 AI trainer in your style.' },
      { icon: '⏱️', title: 'Minutes not hours', desc: 'Onboard a new client between sessions, not after midnight.' },
      { icon: '📊', title: 'Progress tracking', desc: 'InBody trends and check-ins keep clients accountable.' },
    ],
    steps: [
      { title: 'Add your client', desc: 'Set them up in your trainer workspace in a tap.' },
      { title: 'Capture their body + kit', desc: 'InBody scan plus the equipment they actually have.' },
      { title: 'AI builds the programme', desc: 'Goal-specific workouts and allergen-safe nutrition, instantly.' },
      { title: 'You review & send', desc: 'Tweak anything, then push it to their portal.' },
    ],
    pricing: {
      headline: 'See it work with your clients',
      detail: 'Book a demo and watch Vytal turn one InBody scan into a full client plan in under a minute.',
    },
    plans: [
      { title: 'Up to 5 clients', price: 1299 },
      { title: 'Up to 10 clients', price: 1799, highlight: true },
      { title: 'Up to 15 clients', price: 2599 },
    ],
  },

  academies: {
    key: 'academies',
    label: 'Academies',
    navLabel: 'Sports Academies',
    path: '/academies',
    accent: '#6EE7B7',
    badge: '✦ For Sports Academies & Clubs',
    heroTitle: 'Sport-specific performance at scale',
    heroSubtitle:
      'From explosive plyometrics for basketball to endurance blocks for marathon squads — give every athlete a programme engineered for their sport, body and season.',
    ctaType: 'waitlist',
    ctaLabel: 'Join Waitlist',
    pains: [
      { title: 'One programme for all', desc: 'A single sheet can’t serve a sprinter and a lineman at the same time.' },
      { title: 'No body-composition lens', desc: 'Talent is coached blind without objective InBody and readiness data.' },
      { title: 'Coaches spread thin', desc: 'Strength staff can’t individualise for 200 athletes by hand.' },
    ],
    features: [
      { icon: '🏀', title: 'Sport-tuned training', desc: 'Plyometrics, agility, power or endurance matched to the sport.' },
      { icon: '📅', title: 'Season timelines', desc: 'Peak athletes for a specific date — trials, tournaments, combines.' },
      { icon: '🧬', title: 'InBody screening', desc: 'Body-composition baselines and trends for every athlete.' },
      { icon: '🚦', title: 'Realistic targets', desc: 'AI flags when a goal and timeline don’t add up — before injury does.' },
      { icon: '🥗', title: 'Fuelling plans', desc: 'Sport-specific nutrition that respects allergies and dietary needs.' },
      { icon: '📈', title: 'Squad dashboards', desc: 'Track a whole roster’s progress in one place.' },
    ],
    steps: [
      { title: 'Enrol athletes', desc: 'Add your roster; each athlete gets a profile.' },
      { title: 'Screen & set the goal', desc: 'InBody scan, sport and the date they’re building toward.' },
      { title: 'Engineer the block', desc: 'Sport-specific training + fuelling generated per athlete.' },
      { title: 'Coach with data', desc: 'Staff monitor readiness and progress across the squad.' },
    ],
    pricing: {
      headline: 'See it work for your squad',
      detail: 'Book a demo and watch Vytal build a sport-specific plan for an athlete in seconds.',
    },
    plans: [
      { title: 'Up to 15 students', price: 1999 },
      { title: 'Up to 30 students', price: 3999, highlight: true },
      { title: 'Up to 70 students', price: 5999 },
      { title: 'Up to 100 students', price: 8999 },
    ],
  },

  individuals: {
    key: 'individuals',
    label: 'Individuals',
    navLabel: 'For You',
    path: '/individuals',
    accent: '#A78BFA',
    badge: '✦ For Individuals',
    heroTitle: 'Your own AI coach, built around your body',
    heroSubtitle:
      'Upload one InBody scan, tell us your goal and what equipment you have — and get a workout plan, allergen-safe nutrition and a 24/7 AI trainer that actually knows you.',
    ctaType: 'waitlist',
    ctaLabel: 'Join Waitlist',
    pains: [
      { title: 'Generic app plans', desc: 'One-size-fits-all routines that ignore your body and your kit.' },
      { title: 'No idea if it’s realistic', desc: '“Run a 10K in 6 weeks” — but is that even safe for where you are today?' },
      { title: 'Nutrition guesswork', desc: 'Calorie apps that don’t account for your allergies or goals.' },
    ],
    features: [
      { icon: '🧠', title: 'Knows your body', desc: 'Every plan is built from your real InBody metrics.' },
      { icon: '🏠', title: 'Uses your equipment', desc: 'Home, gym or a single kettlebell — plans fit what you own.' },
      { icon: '🎯', title: 'Goal + timeline', desc: 'Set a target and a date; the AI paces you toward it.' },
      { icon: '🚦', title: 'Reality check', desc: 'Honest feedback if your goal and timeline are unrealistic.' },
      { icon: '🥗', title: 'Allergen-safe meals', desc: 'Nutrition that avoids every allergen you flag.' },
      { icon: '💬', title: '24/7 AI trainer', desc: 'Ask anything, anytime — form, swaps, motivation.' },
    ],
    steps: [
      { title: 'Tell us about you', desc: 'Goal, timeline, allergies and the equipment you have.' },
      { title: 'Upload your InBody', desc: 'One photo of your scan — the AI reads it all.' },
      { title: 'Get your plan', desc: 'Workout, nutrition and a feasibility verdict in seconds.' },
      { title: 'Train with your coach', desc: 'Follow the plan and chat with your AI trainer daily.' },
    ],
    pricing: {
      headline: 'See your plan built live',
      detail: 'Book a demo to see it in action — or start free and build your first plan right now.',
    },
    plans: [
      {
        title: 'Starter', price: 249, note: 'Your AI coach, one solid plan at a time.',
        features: ['AI workout & nutrition plan', 'InBody-driven personalisation', 'Goal feasibility check', '24/7 AI coach chat'],
      },
      {
        title: 'Pro', price: 499, highlight: true, note: 'Deeper plans that keep up with you.',
        features: ['Everything in Starter', 'More detailed, priority plans', 'Unlimited progress re-scans', '5-day training splits'],
      },
      {
        title: 'Elite', price: 999, note: 'The most comprehensive coaching.',
        features: ['Everything in Pro', 'Most in-depth 6-day programmes', 'Supplement & recovery guidance', 'Adaptive weekly adjustments'],
      },
    ],
  },
}

export const audienceList: Audience[] = [
  audiences.gyms,
  audiences.trainers,
  audiences.academies,
  audiences.individuals,
]

// Vytal — Electric Blue theme active.
