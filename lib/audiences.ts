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
    path: '/gyms-legacy',
    accent: '#3B82F6',
    badge: '✦ For Gyms & Studios',
    heroTitle: 'Know which members need attention — before they quit',
    heroSubtitle:
      'Vytal continuously reads every member’s check-ins, attendance and body composition, and tells your trainers who needs attention and why. Personalised workout plans, nutrition guidance and assessments come with it — built in seconds, not written by hand.',
    ctaType: 'demo',
    ctaLabel: 'Book a Live Demo',
    pains: [
      { title: 'Software stores data, it doesn’t explain it', desc: 'Attendance logs and check-ins pile up, but nothing tells your trainers which members actually need a conversation.' },
      { title: 'Personalization takes hours', desc: 'Writing tailored plans by hand pulls trainers off the floor and doesn’t scale past a handful of members.' },
      { title: 'Guidance stops when the trainer leaves', desc: 'Members need answers outside session hours — and rarely get them.' },
    ],
    features: [
      { icon: '🎯', title: 'Member intelligence', desc: 'Vytal flags who needs attention, explains why in plain language, and shows what changed.' },
      { icon: '📈', title: 'Continuous monitoring', desc: 'Check-ins, attendance and body composition are read continuously, not just at onboarding.' },
      { icon: '⚡', title: 'Personalization at scale', desc: 'Every member also gets an individual plan in seconds — no extra hours for your team.' },
      { icon: '📊', title: 'Body-composition driven', desc: 'Plans built from a real body composition report and member inputs, not templates.' },
      { icon: '🧾', title: 'Fitness assessments', desc: 'A clear written assessment generated for every member and their coach.' },
      { icon: '💬', title: '24/7 AI assistance', desc: 'Members get AI-powered guidance any hour — designed to support engagement.' },
    ],
    steps: [
      { title: 'Add a member', desc: 'Create the member in your dashboard — they get instant login details.' },
      { title: 'Upload the report', desc: 'Snap the member’s body composition report; the AI reads every metric.' },
      { title: 'Plans generate', desc: 'Workout guidance, nutrition guidance and an assessment appear in seconds.' },
      { title: 'Member trains', desc: 'They open their portal with a plan and a 24/7 AI assistant.' },
    ],
    pricing: {
      headline: 'See it work on your gym floor',
      detail: 'Book a live demo and watch Vytal turn a single body composition report into a full member plan in under a minute.',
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
    heroTitle: 'Take on more clients without the extra hours',
    heroSubtitle:
      'Give every client a plan built around their body, equipment and goals — generated in seconds and delivered in your workflow. Personalization at scale, without the late-night programming.',
    ctaType: 'demo',
    ctaLabel: 'Book a Live Demo',
    pains: [
      { title: 'Capped by your hours', desc: 'You can only write so many plans a week — your income has a ceiling.' },
      { title: 'Plans that ignore reality', desc: 'Clients train at home with random kit; generic templates don’t fit.' },
      { title: 'Admin eats your evenings', desc: 'Programming, tweaking and nutrition math steal the time you’d rather coach in.' },
    ],
    features: [
      { icon: '🏋️', title: 'Equipment-aware', desc: 'Plans use exactly what each client owns — bands, dumbbells or a full rack.' },
      { icon: '🎯', title: 'Goal-specific', desc: 'Marathon, first pull-up, fat loss — guidance tuned to the target.' },
      { icon: '🥗', title: 'Allergen-safe nutrition', desc: 'Nutrition guidance that respects every allergy and dietary preference.' },
      { icon: '📱', title: 'Client portal', desc: 'Each client gets their own app with a 24/7 AI assistant.' },
      { icon: '⏱️', title: 'Minutes not hours', desc: 'Onboard a new client between sessions, not after midnight.' },
      { icon: '📊', title: 'Progress tracking', desc: 'Body composition trends and check-ins keep clients accountable.' },
    ],
    steps: [
      { title: 'Add your client', desc: 'Set them up in your trainer workspace in a tap.' },
      { title: 'Capture their body + kit', desc: 'A body composition report plus the equipment they actually have.' },
      { title: 'AI builds the programme', desc: 'Goal-specific workout guidance and allergen-safe nutrition, instantly.' },
      { title: 'You review & send', desc: 'Tweak anything, then push it to their portal.' },
    ],
    pricing: {
      headline: 'See it work with your clients',
      detail: 'Book a demo and watch Vytal turn one body composition report into a full client plan in under a minute.',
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
    heroTitle: 'Sport-specific personalization for every athlete',
    heroSubtitle:
      'From explosive plyometrics for basketball to endurance blocks for marathon squads — give every athlete guidance engineered for their sport, body and season, without stretching your coaching staff.',
    ctaType: 'waitlist',
    ctaLabel: 'Join Waitlist',
    pains: [
      { title: 'One programme for all', desc: 'A single sheet can’t serve a sprinter and a lineman at the same time.' },
      { title: 'No body-composition lens', desc: 'Talent is coached blind without objective body composition and readiness data.' },
      { title: 'Coaches spread thin', desc: 'Strength staff can’t individualise for hundreds of athletes by hand.' },
    ],
    features: [
      { icon: '🏀', title: 'Sport-tuned training', desc: 'Plyometrics, agility, power or endurance matched to the sport.' },
      { icon: '📅', title: 'Season timelines', desc: 'Build toward a specific date — trials, tournaments, combines.' },
      { icon: '🧬', title: 'Body-composition screening', desc: 'Body composition baselines and trends for every athlete.' },
      { icon: '🚦', title: 'Realistic targets', desc: 'Goal feasibility insights flag when a goal and timeline don’t add up.' },
      { icon: '🥗', title: 'Fuelling guidance', desc: 'Sport-specific nutrition guidance that respects allergies and dietary needs.' },
      { icon: '📈', title: 'Squad dashboards', desc: 'Track a whole roster’s progress in one place.' },
    ],
    steps: [
      { title: 'Enrol athletes', desc: 'Add your roster; each athlete gets a profile.' },
      { title: 'Screen & set the goal', desc: 'A body composition report, the sport and the date they’re building toward.' },
      { title: 'Engineer the block', desc: 'Sport-specific training and fuelling guidance generated per athlete.' },
      { title: 'Coach with data', desc: 'Staff monitor readiness and progress across the squad.' },
    ],
    pricing: {
      headline: 'See it work for your squad',
      detail: 'Book a demo and watch Vytal build sport-specific guidance for an athlete in seconds.',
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
    heroTitle: 'Your own AI fitness assistant, built around your body',
    heroSubtitle:
      'Upload a body composition report, tell us your goal and what equipment you have — and get personalised workout guidance, allergen-safe nutrition and a 24/7 AI assistant that actually knows your data.',
    ctaType: 'waitlist',
    ctaLabel: 'Join Waitlist',
    pains: [
      { title: 'Generic app plans', desc: 'One-size-fits-all routines that ignore your body and your kit.' },
      { title: 'No idea if it’s realistic', desc: '“Run a 10K in 6 weeks” — but is that even sensible for where you are today?' },
      { title: 'Nutrition guesswork', desc: 'Calorie apps that don’t account for your allergies or goals.' },
    ],
    features: [
      { icon: '🧠', title: 'Knows your data', desc: 'Every plan is built from your real body composition metrics.' },
      { icon: '🏠', title: 'Uses your equipment', desc: 'Home, gym or a single kettlebell — plans fit what you own.' },
      { icon: '🎯', title: 'Goal + timeline', desc: 'Set a target and a date; Vytal paces guidance toward it.' },
      { icon: '🚦', title: 'Goal feasibility', desc: 'Honest, structured feedback if your goal and timeline don’t line up.' },
      { icon: '🥗', title: 'Allergen-safe meals', desc: 'Nutrition guidance that avoids every allergen you flag.' },
      { icon: '💬', title: '24/7 AI assistant', desc: 'Ask anything, anytime — form cues, swaps, motivation.' },
    ],
    steps: [
      { title: 'Tell us about you', desc: 'Goal, timeline, allergies and the equipment you have.' },
      { title: 'Upload your report', desc: 'One photo of your body composition report — the AI reads it all.' },
      { title: 'Get your plan', desc: 'Workout guidance, nutrition and a feasibility verdict in seconds.' },
      { title: 'Train with your assistant', desc: 'Follow the plan and ask your AI assistant anything, daily.' },
    ],
    pricing: {
      headline: 'See your plan built live',
      detail: 'Book a demo to see it in action — or start free and build your first plan right now.',
    },
    plans: [
      {
        title: 'Starter', price: 249, note: 'Your AI assistant, one solid plan at a time.',
        features: ['2 plan scans / month', 'AI workout & nutrition guidance', 'Goal feasibility check', '24/7 AI assistant chat'],
      },
      {
        title: 'Pro', price: 499, highlight: true, note: 'Deeper plans that keep up with you.',
        features: ['5 plan scans / month', 'Everything in Starter', 'Priority, more detailed plans', '5-day training splits'],
      },
      {
        title: 'Elite', price: 999, note: 'The most comprehensive guidance.',
        features: ['10 plan scans / month', 'Everything in Pro', 'Supplement & recovery guidance', 'Most in-depth 6-day programmes'],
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
