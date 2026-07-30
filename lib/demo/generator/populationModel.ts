import { mulberry32, hashSeed, memberRng, randInt, pick, pickWeighted, gaussian, clamp } from './rng'
import { FEMALE_FIRST_NAMES, MALE_FIRST_NAMES, LAST_NAMES, slugify, type Gender } from './names'

// Vytal — Developer Demo Gym Generator: population model. Pure, no I/O —
// given a seed and a member index, deterministically derives everything
// about that one synthetic member (demographics + goals + a behavioral
// "category" that every downstream generator — BCA/attendance/checkins/
// workouts — reads to decide what realistic history to produce). Re-running
// with the same (seed, index, config) always reproduces the same member,
// which is what lets the API paginate a large population across many
// request/response cycles with no server-side job-state table.

export type MemberCategory =
  | 'consistent' | 'weekend_only' | 'declining' | 'inactive' | 'new' | 'returning'
  | 'plateaued' | 'elite' | 'nutrition_failure' | 'rehab'

export const MEMBER_CATEGORIES: readonly MemberCategory[] = [
  'consistent', 'weekend_only', 'declining', 'inactive', 'new', 'returning',
  'plateaued', 'elite', 'nutrition_failure', 'rehab',
]

// Default population mix for a randomized generation run — mirrors the
// brief's "example distribution" for a realistic commercial gym: mostly
// ordinary members across the ordinary behavioral spread, with the
// higher-need scenario categories present but a minority, exactly the shape
// a real gym's member base actually has (a few elite athletes, a handful of
// rehab cases, most people just... going, sometimes, imperfectly).
export const DEFAULT_CATEGORY_WEIGHTS: Record<MemberCategory, number> = {
  consistent: 30,
  weekend_only: 12,
  declining: 12,
  inactive: 10,
  new: 10,
  returning: 8,
  plateaued: 8,
  nutrition_failure: 6,
  elite: 3,
  rehab: 1,
}

const GOALS = ['fat_loss', 'muscle_gain', 'strength', 'fitness'] as const
export type Goal = (typeof GOALS)[number]

const EXPERIENCE = ['beginner', 'intermediate', 'advanced'] as const
export type Experience = (typeof EXPERIENCE)[number]

const DIETARY_PREFERENCES = ['vegetarian', 'vegan', 'eggetarian', 'non_vegetarian'] as const

const EQUIPMENT_SETS: readonly string[][] = [
  ['Full commercial gym'],
  ['Dumbbells', 'Barbell & plates', 'Bench', 'Squat rack', 'Cable machine'],
  ['Dumbbells', 'Resistance bands', 'Bodyweight only'],
  ['Barbell & plates', 'Squat rack', 'Bench', 'Pull-up bar'],
  ['Selectorized machines', 'Cable machine', 'Treadmill', 'Stationary bike'],
]

const ALLERGEN_POOL = ['Peanuts', 'Tree nuts', 'Shellfish', 'Dairy', 'Gluten', 'Eggs', 'Soy']

const INJURY_NOTES = [
  'None reported',
  'Mild lower back sensitivity — avoids heavy axial loading',
  'Previous ACL reconstruction (recovered) — cautious with deep single-leg loading',
  'Shoulder impingement history — avoids overhead pressing at high load',
  'Chronic mild knee discomfort — prefers low-impact conditioning',
  'Recovering from a wrist sprain — avoids loaded wrist extension',
]

const REHAB_INJURY_NOTES = [
  'Post-physiotherapy for a lower back strain — cleared for light progressive loading only',
  'Recovering from a grade 1 hamstring strain — gradual return to running',
  'Post-surgical shoulder rehabilitation — light range-of-motion and stability work only',
  'Recovering from a knee meniscus procedure — low-impact, controlled tempo work',
]

// Occupation is generated for internal realism/flavor only — profiles has no
// column to persist it against (confirmed: no occupation field exists
// anywhere in the schema). Surfaced in the generator's preview/summary
// output, never written to the database — fabricating a field the schema
// doesn't support would be worse than simply not persisting it.
const OCCUPATIONS = [
  'Software Engineer', 'Teacher', 'Nurse', 'Accountant', 'Sales Executive', 'Graphic Designer',
  'Student', 'Physician', 'Marketing Manager', 'Chef', 'Police Officer', 'Architect',
  'Small Business Owner', 'Consultant', 'HR Manager', 'Electrician', 'Lawyer', 'Pilot',
]

export interface MemberSpec {
  index: number
  emailSlug: string
  email: string
  name: string
  gender: Gender
  age: number
  heightCm: number
  weightKg: number
  goal: Goal
  experience: Experience
  daysAvailable: number // 1-7, the existing schema's activity-level proxy
  dietaryPreference: (typeof DIETARY_PREFERENCES)[number]
  allergens: string[]
  injuryHistory: string
  medicalConsiderations: string
  availableEquipment: string[]
  occupation: string // flavor only — not persisted, see comment above
  category: MemberCategory
  /** How many days ago this member's membership began, within the selected
   *  history window (or forced short for 'new'). Attendance/checkin/BCA
   *  generators never place activity earlier than this. */
  membershipStartDaysAgo: number
}

export interface PopulationConfig {
  historyDays: 30 | 60 | 90
  emailDomain: string // e.g. 'demo-gen.vytal.test' — kept out of the real demo.*@vytal.app namespace
  categoryWeights?: Partial<Record<MemberCategory, number>>
  /** When set, every generated member in this call uses this exact
   *  category instead of the weighted random mix — this is what "Generate
   *  Specific Scenario" (20 inactive, 15 declining, ...) reduces to: same
   *  generator, category forced. */
  forceCategory?: MemberCategory
}

function categoryWeightsList(config: PopulationConfig): { value: MemberCategory; weight: number }[] {
  const weights = { ...DEFAULT_CATEGORY_WEIGHTS, ...(config.categoryWeights ?? {}) }
  return MEMBER_CATEGORIES.map(c => ({ value: c, weight: weights[c] }))
}

function goalForCategory(rng: () => number, category: MemberCategory): Goal {
  if (category === 'elite') return pick(rng, ['strength', 'muscle_gain'] as const)
  if (category === 'rehab') return 'fitness'
  if (category === 'nutrition_failure') return pick(rng, ['fat_loss', 'muscle_gain'] as const)
  return pick(rng, GOALS)
}

function experienceForCategory(rng: () => number, category: MemberCategory): Experience {
  if (category === 'elite') return 'advanced'
  if (category === 'rehab' || category === 'new') return pick(rng, ['beginner', 'intermediate'] as const)
  return pick(rng, EXPERIENCE)
}

function daysAvailableForCategory(rng: () => number, category: MemberCategory): number {
  switch (category) {
    case 'elite': return randInt(rng, 5, 6)
    case 'consistent': return randInt(rng, 4, 5)
    case 'weekend_only': return 2
    case 'declining': return randInt(rng, 3, 4)
    case 'inactive': return randInt(rng, 2, 3)
    case 'new': return randInt(rng, 3, 5)
    case 'returning': return randInt(rng, 3, 4)
    case 'plateaued': return randInt(rng, 3, 4)
    case 'nutrition_failure': return randInt(rng, 3, 5)
    case 'rehab': return randInt(rng, 2, 3)
  }
}

function membershipStartForCategory(rng: () => number, category: MemberCategory, historyDays: number): number {
  if (category === 'new') return randInt(rng, 2, Math.min(10, historyDays))
  if (category === 'returning') return randInt(rng, historyDays, Math.round(historyDays * 1.8))
  // Everyone else: spread "random over previous year" per the brief, capped
  // so there's still at least a few days of room for history generation
  // inside the selected window.
  return randInt(rng, Math.min(historyDays - 2, 20), 365)
}

/** Pure, deterministic — the one entry point every caller (preview, batch
 *  generation, tests) uses. */
export function generateMemberSpec(seed: string, index: number, config: PopulationConfig): MemberSpec {
  const rng = memberRng(seed, index)

  const category = config.forceCategory ?? pickWeighted(rng, categoryWeightsList(config))
  const gender: Gender = pick(rng, ['male', 'female'] as const)
  const name = `${pick(rng, gender === 'female' ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`

  // Age distribution — weighted toward the 25-44 commercial-gym core, per
  // the brief's example bands, using a mild gaussian jitter within each band
  // rather than a hard uniform draw so the histogram looks organic.
  const ageBand = pickWeighted(rng, [
    { value: [18, 24] as const, weight: 18 },
    { value: [25, 34] as const, weight: 34 },
    { value: [35, 44] as const, weight: 26 },
    { value: [45, 60] as const, weight: 17 },
    { value: [60, 72] as const, weight: 5 },
  ])
  const age = clamp(Math.round(gaussian(rng, (ageBand[0] + ageBand[1]) / 2, (ageBand[1] - ageBand[0]) / 4)), ageBand[0], ageBand[1])

  const heightCm = Math.round(clamp(gaussian(rng, gender === 'female' ? 163 : 176, 7), 145, 205))
  // Baseline self-reported weight — the member's own onboarding figure
  // (profiles.weight_kg), independent of (and not required to exactly match)
  // the BCA generator's own weight_kg reading, exactly like a real member's
  // self-reported baseline can differ slightly from their first scan.
  const bmiSeed = clamp(gaussian(rng, category === 'elite' ? 23 : 26, 3.5), 17, 38)
  const weightKg = Math.round(bmiSeed * (heightCm / 100) ** 2 * 10) / 10

  const goal = goalForCategory(rng, category)
  const experience = experienceForCategory(rng, category)
  const daysAvailable = daysAvailableForCategory(rng, category)
  const dietaryPreference = pick(rng, DIETARY_PREFERENCES)
  const availableEquipment = pick(rng, EQUIPMENT_SETS)
  const occupation = pick(rng, OCCUPATIONS)

  const allergens: string[] = rng() < 0.18 ? [pick(rng, ALLERGEN_POOL)] : []
  const injuryHistory = category === 'rehab'
    ? pick(rng, REHAB_INJURY_NOTES)
    : (rng() < 0.22 ? pick(rng, INJURY_NOTES) : 'None reported')
  const medicalConsiderations = category === 'rehab' ? 'Cleared for gradual return to training by a physiotherapist; no high-impact loading yet.' : 'None reported'

  const slugBase = slugify(name)
  const emailSlug = `${slugBase}-${index}`

  return {
    index,
    emailSlug,
    email: `${emailSlug}@${config.emailDomain}`,
    name,
    gender,
    age,
    heightCm,
    weightKg,
    goal,
    experience,
    daysAvailable,
    dietaryPreference,
    allergens,
    injuryHistory,
    medicalConsiderations,
    availableEquipment,
    occupation,
    category,
    membershipStartDaysAgo: membershipStartForCategory(rng, category, config.historyDays),
  }
}

/** Reset-member support: rebuilds a MemberSpec from a member's EXISTING,
 *  already-persisted profile row plus a developer-chosen category, instead
 *  of from (seed, index) — used when resetting/regenerating history for a
 *  member whose identity (name/demographics/goal/equipment) should be kept
 *  exactly as-is, only their derived history regenerated under a
 *  (possibly different) behavioral category. `profileId` seeds the RNG so
 *  the same member+category combination reproduces the same history if
 *  reset twice in a row without changing category. */
export function memberSpecFromProfile(
  profileId: string,
  profile: {
    email: string; name: string; gender: string | null; age: number | null
    height_cm: number | null; weight_kg: number | null
    primary_goal: string | null; training_experience: string | null; days_available: number | null
    dietary_preference: string | null; allergens: string[] | null
    injury_history: string | null; medical_considerations: string | null
    available_equipment: string[] | null
  },
  category: MemberCategory,
  historyDays: number,
): MemberSpec {
  const rng = mulberry32(hashSeed(`reset:${profileId}`))
  return {
    index: -1,
    emailSlug: profile.email.split('@')[0],
    email: profile.email,
    name: profile.name,
    gender: profile.gender === 'female' ? 'female' : 'male',
    age: profile.age ?? 30,
    heightCm: profile.height_cm ?? 170,
    weightKg: profile.weight_kg ?? 70,
    goal: (GOALS as readonly string[]).includes(profile.primary_goal ?? '') ? (profile.primary_goal as Goal) : 'fitness',
    experience: (EXPERIENCE as readonly string[]).includes(profile.training_experience ?? '') ? (profile.training_experience as Experience) : 'intermediate',
    daysAvailable: profile.days_available ?? daysAvailableForCategory(rng, category),
    dietaryPreference: (DIETARY_PREFERENCES as readonly string[]).includes(profile.dietary_preference ?? '') ? (profile.dietary_preference as MemberSpec['dietaryPreference']) : 'non_vegetarian',
    allergens: profile.allergens ?? [],
    injuryHistory: profile.injury_history ?? 'None reported',
    medicalConsiderations: profile.medical_considerations ?? 'None reported',
    availableEquipment: profile.available_equipment?.length ? profile.available_equipment : ['Full commercial gym'],
    occupation: 'Not specified',
    category,
    membershipStartDaysAgo: membershipStartForCategory(rng, category, historyDays),
  }
}

export function generateMemberSpecs(seed: string, startIndex: number, count: number, config: PopulationConfig): MemberSpec[] {
  const specs: MemberSpec[] = []
  for (let i = startIndex; i < startIndex + count; i++) specs.push(generateMemberSpec(seed, i, config))
  return specs
}

/** Small helper for the UI/report: a deterministic seed string derived from
 *  a human-entered label plus the current date, so two generation runs
 *  started on the same day with the same label reproduce the same
 *  population (useful for "regenerate the same 100 members" during
 *  iteration), while a different label/day produces a genuinely different mix. */
export function deriveSeed(label: string): string {
  return `${label}:${hashSeed(label)}`
}

// Re-exported so callers needing a raw deterministic stream (e.g. picking
// which gym to attach a batch to, or ordering) don't need a second import.
export { mulberry32, hashSeed }
