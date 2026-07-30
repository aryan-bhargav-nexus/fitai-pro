import { randInt, randFloat, chance, clamp } from './rng'
import { getExerciseById, type EquipmentTag, type TrackingModality } from '@/lib/individual/exerciseLibrary'
import type { MemberSpec, MemberCategory, Experience } from './populationModel'

// Vytal — Developer Demo Gym Generator: workout session/exercise/set
// generator. Pure, no I/O. Builds rows in EXACTLY the shape
// lib/services/workout.ts's startWorkout/logSet/completeWorkout produce
// (workout_sessions / workout_session_exercises / workout_sets), reading
// exercise identity/tracking_modality from the SAME canonical catalog
// (lib/individual/exerciseLibrary.ts) production plan generation and
// workout logging both already use — never an invented exercise name or a
// guessed modality. Rows are handed back for direct batch insertion by the
// orchestrator (the same "authoritative rows, not fabricated derived
// state" precedent lib/demo/intelligenceScenarios.ts already established
// for attendance/checkins — logging every set through the real per-set API
// would be correct but is far too slow for hundreds of members).

export interface GymPlanExercise { exercise_id: string; name: string; sets: number; reps: string; rest_seconds: number; cue: string; muscle_group: string }
export interface GymPlanDay { day: string; exercises: GymPlanExercise[] }

export interface GeneratedSet {
  set_number: number
  set_type: 'working'
  actual_load: number | null
  actual_reps: number | null
  actual_duration_seconds: number | null
  completed: boolean
}

export interface GeneratedSessionExercise {
  position: number
  exercise_id: string
  exercise_name: string
  tracking_modality: TrackingModality
  prescription: { sets: number; reps: string; rest_seconds: number; cue: string; muscle_group: string }
  status: 'completed' | 'skipped'
  sets: GeneratedSet[]
}

export interface GeneratedWorkoutSession {
  daysAgo: number
  dayLabel: string
  status: 'completed' | 'abandoned'
  durationMinutes: number
  exercises: GeneratedSessionExercise[]
}

function loggingRate(category: MemberCategory): number {
  // Fraction of attendance days that also produce a logged app workout
  // (some members check in but don't log every session in the app —
  // realistic, not every gym visit is a logged workout).
  switch (category) {
    case 'elite': return 0.9
    case 'consistent': return 0.8
    case 'weekend_only': return 0.7
    case 'nutrition_failure': return 0.75
    case 'plateaued': return 0.65
    case 'declining': return 0.5
    case 'rehab': return 0.55
    case 'returning': return 0.5
    case 'inactive': return 0.2
    case 'new': return 0.6
  }
}

function completionRate(category: MemberCategory): number {
  switch (category) {
    case 'elite': return 0.95
    case 'consistent': return 0.88
    case 'weekend_only': return 0.82
    case 'nutrition_failure': return 0.85
    case 'plateaued': return 0.8
    case 'declining': return 0.6
    case 'rehab': return 0.85
    case 'returning': return 0.75
    case 'inactive': return 0.5
    case 'new': return 0.8
  }
}

function overloadRatePerSession(category: MemberCategory): number {
  switch (category) {
    case 'elite': return 0.015
    case 'consistent': return 0.01
    case 'nutrition_failure': return 0.007
    case 'weekend_only': return 0.006
    case 'rehab': return 0.006
    case 'returning': return 0.004
    case 'new': return 0.004
    case 'plateaued': return 0
    case 'declining': return -0.004
    case 'inactive': return -0.006
  }
}

function equipmentBaseline(equipment: EquipmentTag[], experience: Experience): number {
  const expMult = experience === 'beginner' ? 0.7 : experience === 'advanced' ? 1.4 : 1
  if (equipment.includes('barbell') || equipment.includes('squat_rack')) return 45 * expMult
  if (equipment.includes('smith_machine') || equipment.includes('hack_squat_machine')) return 55 * expMult
  if (equipment.includes('selectorized_machines') || equipment.includes('cable_machine')) return 30 * expMult
  if (equipment.includes('dumbbells') || equipment.includes('kettlebells')) return 14 * expMult
  return 8 * expMult
}

/** Parses a plan's freeform "reps" prescription string into something a
 *  logged set can use — plans write things like "8-10", "12-15", "45 sec",
 *  or "30 sec/side"; this is deliberately lenient (same variability real
 *  AI-generated plans have) rather than assuming one exact format. */
function parseRepsPrescription(reps: string): { repsTarget: number } {
  const match = reps.match(/(\d+)(?:\s*-\s*(\d+))?/)
  if (!match) return { repsTarget: 10 }
  const lo = parseInt(match[1], 10)
  const hi = match[2] ? parseInt(match[2], 10) : lo
  return { repsTarget: Math.round((lo + hi) / 2) }
}
function parseDurationPrescription(reps: string): { secondsTarget: number } {
  const match = reps.match(/(\d+)/)
  return { secondsTarget: match ? parseInt(match[1], 10) : 40 }
}

/** Builds every workout session for one member across the attended days the
 *  attendance generator already produced. `attendanceDaysAgo` should already
 *  be sorted descending (most recent first) — this function doesn't care
 *  about order beyond iterating oldest-to-newest for overload progression. */
export function generateWorkoutSessions(
  spec: MemberSpec,
  planDays: GymPlanDay[],
  attendanceDaysAgo: number[],
  rng: () => number,
): GeneratedWorkoutSession[] {
  if (planDays.length === 0 || attendanceDaysAgo.length === 0) return []

  const logRate = loggingRate(spec.category)
  const compRate = completionRate(spec.category)
  const overloadRate = overloadRatePerSession(spec.category)

  // Oldest -> newest so progressive overload accumulates forward in time.
  const chronological = [...attendanceDaysAgo].sort((a, b) => b - a)
  const loggedDays = chronological.filter(() => chance(rng, logRate))

  const loadByExercise = new Map<string, number>()
  const sessions: GeneratedWorkoutSession[] = []

  loggedDays.forEach((daysAgo, sessionIndex) => {
    const planDay = planDays[sessionIndex % planDays.length]
    const isCompleted = chance(rng, compRate)
    const durationMinutes = randInt(rng, isCompleted ? 35 : 8, isCompleted ? 75 : 30)

    const exercises: GeneratedSessionExercise[] = planDay.exercises.map((ex, idx) => {
      const catalogEntry = getExerciseById(ex.exercise_id)
      const modality: TrackingModality = catalogEntry?.tracking_modality ?? 'reps_only'

      // A skipped/abandoned session logs only the first few exercises —
      // exactly the "abandoned partway through" shape a real member's
      // session looks like, never every prescribed exercise magically
      // logged then the session marked abandoned anyway.
      const reachedThisExercise = isCompleted || idx < randInt(rng, 1, Math.max(1, planDay.exercises.length - 1))
      if (!reachedThisExercise) {
        return {
          position: idx + 1,
          exercise_id: ex.exercise_id,
          exercise_name: catalogEntry?.name ?? ex.name,
          tracking_modality: modality,
          prescription: { sets: ex.sets, reps: ex.reps, rest_seconds: ex.rest_seconds, cue: ex.cue, muscle_group: ex.muscle_group },
          status: 'skipped',
          sets: [],
        }
      }

      const baseline = loadByExercise.get(ex.exercise_id) ?? equipmentBaseline(catalogEntry?.equipment ?? [], spec.experience)
      const nextLoad = clamp(baseline * (1 + overloadRate), 2, 400)
      loadByExercise.set(ex.exercise_id, nextLoad)

      const setsLogged = isCompleted ? ex.sets : randInt(rng, 1, ex.sets)
      const sets: GeneratedSet[] = []
      for (let s = 1; s <= setsLogged; s++) {
        if (modality === 'load_reps') {
          const { repsTarget } = parseRepsPrescription(ex.reps)
          sets.push({ set_number: s, set_type: 'working', actual_load: randFloat(rng, nextLoad * 0.95, nextLoad * 1.05, 1), actual_reps: Math.max(1, repsTarget + randInt(rng, -1, 1)), actual_duration_seconds: null, completed: true })
        } else if (modality === 'reps_only') {
          const { repsTarget } = parseRepsPrescription(ex.reps)
          sets.push({ set_number: s, set_type: 'working', actual_load: null, actual_reps: Math.max(1, repsTarget + randInt(rng, -2, 2)), actual_duration_seconds: null, completed: true })
        } else if (modality === 'duration') {
          const { secondsTarget } = parseDurationPrescription(ex.reps)
          sets.push({ set_number: s, set_type: 'working', actual_load: null, actual_reps: null, actual_duration_seconds: Math.max(5, secondsTarget + randInt(rng, -5, 5)), completed: true })
        } else {
          const { secondsTarget } = parseDurationPrescription(ex.reps)
          sets.push({ set_number: s, set_type: 'working', actual_load: randFloat(rng, nextLoad * 0.95, nextLoad * 1.05, 1), actual_reps: null, actual_duration_seconds: Math.max(5, secondsTarget + randInt(rng, -5, 5)), completed: true })
        }
      }

      return {
        position: idx + 1,
        exercise_id: ex.exercise_id,
        exercise_name: catalogEntry?.name ?? ex.name,
        tracking_modality: modality,
        prescription: { sets: ex.sets, reps: ex.reps, rest_seconds: ex.rest_seconds, cue: ex.cue, muscle_group: ex.muscle_group },
        status: isCompleted ? 'completed' : (reachedThisExercise ? 'completed' : 'skipped'),
        sets,
      }
    })

    sessions.push({ daysAgo, dayLabel: planDay.day, status: isCompleted ? 'completed' : 'abandoned', durationMinutes, exercises })
  })

  return sessions
}
