// Vytal — canonical exercise taxonomy (originally Phase 3 Part 7, Individual-
// only; promoted to the shared Vytal exercise catalog in Phase 2E.1 once Gym
// workout generation needed the same stable exercise identity + tracking
// modality Individual already had). Still physically under lib/individual/
// deliberately — moving the file would touch every existing import across
// splitLogic.ts, the workout-logging service, and both generation modules
// for zero functional benefit (Phase 2E.1 Part 2: "functionality matters
// more than folder naming"). Logically, this is no longer Individual-only:
// lib/gym/generation.ts (Phase 2E.1) imports it exactly the same way
// lib/individual/generation.ts does.
//
// This is deliberately NOT an exercise video/animation library — no media
// today (`media_id` is a nullable placeholder for that future work). It
// exists so exercise SELECTION can be constrained programmatically before
// the AI ever runs, rather than trusting a prompt instruction alone: both
// Individual's Training Intelligence and Gym's workout generation filter
// this list down to what the member's equipment actually supports, and the
// model is only allowed to choose from what's left. `substitution_family` is
// what lets Phase 4's AI Assistant (or this phase's own fallback
// substitution logic, see splitLogic.ts) find a same-intent replacement
// without re-reasoning from scratch — see Rule 4 (Phase 3 Part 2).
//
// Coverage is intentionally modest (not hundreds of exercises) — enough per
// movement pattern x equipment tier to make equipment-aware generation and
// substitution reliable for V1, per the explicit Part 7 instruction not to
// over-build this. Phase 2E.1 Part 4 added five entries closing gaps found
// auditing real Gym-generated plan text (see EXERCISE_LIBRARY's trailing
// "Gym coverage additions" section below) — same modesty bar applies.

export type EquipmentTag =
  | 'bodyweight' | 'dumbbells' | 'barbell' | 'squat_rack' | 'bench' | 'kettlebells'
  | 'bands' | 'pull_up_bar' | 'cable_machine' | 'selectorized_machines' | 'smith_machine'
  | 'treadmill' | 'stationary_bike' | 'rowing_machine' | 'hack_squat_machine'

export type MovementPattern =
  | 'squat' | 'hinge' | 'horizontal_push' | 'horizontal_pull' | 'vertical_push'
  | 'vertical_pull' | 'single_leg' | 'core' | 'carry' | 'cardio'

export type SubstitutionFamily =
  | 'squat_quad_dominant' | 'hinge_hip_dominant' | 'horizontal_press' | 'horizontal_row'
  | 'overhead_press' | 'vertical_pull' | 'single_leg_squat' | 'single_leg_hinge'
  | 'anti_extension_core' | 'anti_rotation_core' | 'loaded_carry' | 'steady_cardio' | 'explosive_power'
  | 'interval_cardio' | 'calf' | 'arm_isolation' | 'shoulder_isolation'

// Workout Logging (Phase 2B/2B.1) — how a performed set of THIS exercise is
// recorded. The catalog is the authoritative source for Individual: never
// derived at log time from the exercise name, never guessed. Gym/legacy
// plans have no exercise_id and therefore no entry here at all — Phase 2C
// resolves their modality via a one-time user-confirmed picker instead,
// deliberately never silently inferred.
//   load_reps     -> external load + reps (barbell/dumbbell/machine work)
//   reps_only     -> reps alone, no load field shown (bodyweight movements —
//                    the person is never asked to enter a fake "0 kg")
//   duration      -> a held/sustained effort tracked by time, not reps
//   load_duration -> external load + time (loaded carries — the load
//                    matters but the effort is timed, not counted in reps)
export type TrackingModality = 'load_reps' | 'reps_only' | 'duration' | 'load_duration'

export interface ExerciseDef {
  exercise_id: string
  name: string
  movement_pattern: MovementPattern
  primary_muscles: string[]
  secondary_muscles: string[]
  /** ANY of these being available is enough to perform the exercise. */
  equipment: EquipmentTag[]
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  substitution_family: SubstitutionFamily
  media_id: string | null
  tracking_modality: TrackingModality
}

// Phase 2B/2B.1 — tracking_modality assignment rationale for exercises
// where the mapping isn't a mechanical default. Each of these is a
// deliberate V1 product decision, recorded here so it's discoverable
// without re-deriving it from scratch:
//
// - Every `bands` exercise (band_squat, band_chest_press, band_row,
//   band_ohp, band_pulldown, band_biceps_curl, pallof_press): resistance
//   bands have no standardized, comparable load number the way a plate or
//   dumbbell does (tension varies by band/brand/stretch) — reps_only,
//   rather than treating an uncalibrated tension as "kg".
// - single_leg_rdl, calf_raise: both list EITHER bodyweight OR a loaded
//   option (dumbbells) as acceptable equipment for the same catalog entry
//   — the same exercise is sometimes loaded, sometimes not, depending on
//   what a specific generated plan actually assigns. Assigned toward
//   whichever is the more common real-world execution (single_leg_rdl:
//   load_reps, dumbbell is the typical version; calf_raise: reps_only,
//   frequently done unweighted even in commercial gyms).
// - farmer_carry, suitcase_carry: carry real external load (dumbbells/
//   kettlebells) but are conventionally performed/programmed "for time,"
//   not counted in reps — load_duration (actual_load +
//   actual_duration_seconds, actual_reps left null), which keeps the load
//   fidelity that a plain `duration` modality would otherwise lose.
// - back_extension: equipment is tagged selectorized_machines only (no
//   bodyweight option), consistent with every OTHER selectorized_machines
//   exercise in this library (leg_press, leg_extension, chest_press_machine,
//   row_machine_pull, shoulder_press_machine, lat_pulldown) — all of which
//   are load_reps. Resolved by consistency with that pattern.
export const EXERCISE_LIBRARY: ExerciseDef[] = [
  // ---- Squat / knee-dominant ----
  { exercise_id: 'bw_squat', name: 'Bodyweight Squat', movement_pattern: 'squat', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['bodyweight'], difficulty: 'beginner', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'goblet_squat', name: 'Goblet Squat', movement_pattern: 'squat', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['dumbbells', 'kettlebells'], difficulty: 'beginner', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'back_squat', name: 'Barbell Back Squat', movement_pattern: 'squat', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core', 'lower back'], equipment: ['barbell', 'squat_rack'], difficulty: 'intermediate', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'front_squat', name: 'Barbell Front Squat', movement_pattern: 'squat', primary_muscles: ['quadriceps'], secondary_muscles: ['core', 'upper back'], equipment: ['barbell', 'squat_rack'], difficulty: 'advanced', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'leg_press', name: 'Leg Press', movement_pattern: 'squat', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: [], equipment: ['selectorized_machines'], difficulty: 'beginner', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'hack_squat', name: 'Hack Squat', movement_pattern: 'squat', primary_muscles: ['quadriceps'], secondary_muscles: ['glutes'], equipment: ['hack_squat_machine'], difficulty: 'intermediate', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'smith_squat', name: 'Smith Machine Squat', movement_pattern: 'squat', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: [], equipment: ['smith_machine'], difficulty: 'beginner', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'leg_extension', name: 'Leg Extension', movement_pattern: 'squat', primary_muscles: ['quadriceps'], secondary_muscles: [], equipment: ['selectorized_machines'], difficulty: 'beginner', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'band_squat', name: 'Band-Resisted Squat', movement_pattern: 'squat', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['bands'], difficulty: 'beginner', substitution_family: 'squat_quad_dominant', media_id: null, tracking_modality: 'reps_only' },

  // ---- Hinge / hip-dominant ----
  { exercise_id: 'bw_hip_hinge', name: 'Bodyweight Hip Hinge', movement_pattern: 'hinge', primary_muscles: ['glutes', 'hamstrings'], secondary_muscles: ['lower back'], equipment: ['bodyweight'], difficulty: 'beginner', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'kb_deadlift', name: 'Kettlebell Deadlift', movement_pattern: 'hinge', primary_muscles: ['glutes', 'hamstrings'], secondary_muscles: ['lower back'], equipment: ['kettlebells'], difficulty: 'beginner', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', movement_pattern: 'hinge', primary_muscles: ['hamstrings', 'glutes'], secondary_muscles: ['lower back'], equipment: ['dumbbells'], difficulty: 'beginner', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'barbell_deadlift', name: 'Barbell Deadlift', movement_pattern: 'hinge', primary_muscles: ['glutes', 'hamstrings'], secondary_muscles: ['lower back', 'lats'], equipment: ['barbell'], difficulty: 'intermediate', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'barbell_rdl', name: 'Barbell Romanian Deadlift', movement_pattern: 'hinge', primary_muscles: ['hamstrings', 'glutes'], secondary_muscles: ['lower back'], equipment: ['barbell'], difficulty: 'intermediate', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'glute_bridge', name: 'Glute Bridge', movement_pattern: 'hinge', primary_muscles: ['glutes'], secondary_muscles: ['hamstrings'], equipment: ['bodyweight'], difficulty: 'beginner', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'hip_thrust', name: 'Barbell Hip Thrust', movement_pattern: 'hinge', primary_muscles: ['glutes'], secondary_muscles: ['hamstrings'], equipment: ['barbell', 'bench'], difficulty: 'intermediate', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'back_extension', name: 'Back Extension', movement_pattern: 'hinge', primary_muscles: ['lower back', 'glutes'], secondary_muscles: ['hamstrings'], equipment: ['selectorized_machines'], difficulty: 'beginner', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },

  // ---- Horizontal push ----
  { exercise_id: 'pushup', name: 'Push-Up', movement_pattern: 'horizontal_push', primary_muscles: ['chest', 'triceps'], secondary_muscles: ['shoulders', 'core'], equipment: ['bodyweight'], difficulty: 'beginner', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'db_bench_press', name: 'Dumbbell Bench Press', movement_pattern: 'horizontal_push', primary_muscles: ['chest'], secondary_muscles: ['triceps', 'shoulders'], equipment: ['dumbbells', 'bench'], difficulty: 'beginner', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'barbell_bench_press', name: 'Barbell Bench Press', movement_pattern: 'horizontal_push', primary_muscles: ['chest'], secondary_muscles: ['triceps', 'shoulders'], equipment: ['barbell', 'bench'], difficulty: 'intermediate', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'smith_bench_press', name: 'Smith Machine Bench Press', movement_pattern: 'horizontal_push', primary_muscles: ['chest'], secondary_muscles: ['triceps'], equipment: ['smith_machine', 'bench'], difficulty: 'beginner', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'chest_press_machine', name: 'Chest Press Machine', movement_pattern: 'horizontal_push', primary_muscles: ['chest'], secondary_muscles: ['triceps'], equipment: ['selectorized_machines'], difficulty: 'beginner', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'cable_chest_press', name: 'Cable Chest Press', movement_pattern: 'horizontal_push', primary_muscles: ['chest'], secondary_muscles: ['triceps'], equipment: ['cable_machine'], difficulty: 'beginner', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'band_chest_press', name: 'Band Chest Press', movement_pattern: 'horizontal_push', primary_muscles: ['chest'], secondary_muscles: ['triceps'], equipment: ['bands'], difficulty: 'beginner', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'db_chest_fly', name: 'Dumbbell Chest Fly', movement_pattern: 'horizontal_push', primary_muscles: ['chest'], secondary_muscles: [], equipment: ['dumbbells', 'bench'], difficulty: 'intermediate', substitution_family: 'horizontal_press', media_id: null, tracking_modality: 'load_reps' },

  // ---- Horizontal pull ----
  { exercise_id: 'db_row', name: 'Dumbbell Row', movement_pattern: 'horizontal_pull', primary_muscles: ['lats', 'upper back'], secondary_muscles: ['biceps'], equipment: ['dumbbells'], difficulty: 'beginner', substitution_family: 'horizontal_row', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'barbell_row', name: 'Barbell Row', movement_pattern: 'horizontal_pull', primary_muscles: ['lats', 'upper back'], secondary_muscles: ['biceps'], equipment: ['barbell'], difficulty: 'intermediate', substitution_family: 'horizontal_row', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'cable_row', name: 'Seated Cable Row', movement_pattern: 'horizontal_pull', primary_muscles: ['upper back', 'lats'], secondary_muscles: ['biceps'], equipment: ['cable_machine'], difficulty: 'beginner', substitution_family: 'horizontal_row', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'row_machine_pull', name: 'Row Machine (seated)', movement_pattern: 'horizontal_pull', primary_muscles: ['upper back', 'lats'], secondary_muscles: ['biceps'], equipment: ['selectorized_machines'], difficulty: 'beginner', substitution_family: 'horizontal_row', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'band_row', name: 'Band Row', movement_pattern: 'horizontal_pull', primary_muscles: ['upper back'], secondary_muscles: ['biceps'], equipment: ['bands'], difficulty: 'beginner', substitution_family: 'horizontal_row', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'inverted_row', name: 'Inverted Row', movement_pattern: 'horizontal_pull', primary_muscles: ['upper back', 'lats'], secondary_muscles: ['biceps', 'core'], equipment: ['pull_up_bar'], difficulty: 'intermediate', substitution_family: 'horizontal_row', media_id: null, tracking_modality: 'reps_only' },

  // ---- Vertical push ----
  { exercise_id: 'pike_pushup', name: 'Pike Push-Up', movement_pattern: 'vertical_push', primary_muscles: ['shoulders'], secondary_muscles: ['triceps'], equipment: ['bodyweight'], difficulty: 'intermediate', substitution_family: 'overhead_press', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'db_shoulder_press', name: 'Dumbbell Shoulder Press', movement_pattern: 'vertical_push', primary_muscles: ['shoulders'], secondary_muscles: ['triceps'], equipment: ['dumbbells'], difficulty: 'beginner', substitution_family: 'overhead_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'barbell_ohp', name: 'Barbell Overhead Press', movement_pattern: 'vertical_push', primary_muscles: ['shoulders'], secondary_muscles: ['triceps', 'core'], equipment: ['barbell'], difficulty: 'intermediate', substitution_family: 'overhead_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'kb_press', name: 'Kettlebell Overhead Press', movement_pattern: 'vertical_push', primary_muscles: ['shoulders'], secondary_muscles: ['triceps', 'core'], equipment: ['kettlebells'], difficulty: 'intermediate', substitution_family: 'overhead_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'shoulder_press_machine', name: 'Shoulder Press Machine', movement_pattern: 'vertical_push', primary_muscles: ['shoulders'], secondary_muscles: ['triceps'], equipment: ['selectorized_machines'], difficulty: 'beginner', substitution_family: 'overhead_press', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'band_ohp', name: 'Band Overhead Press', movement_pattern: 'vertical_push', primary_muscles: ['shoulders'], secondary_muscles: ['triceps'], equipment: ['bands'], difficulty: 'beginner', substitution_family: 'overhead_press', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'lateral_raise', name: 'Dumbbell Lateral Raise', movement_pattern: 'vertical_push', primary_muscles: ['shoulders'], secondary_muscles: [], equipment: ['dumbbells'], difficulty: 'beginner', substitution_family: 'shoulder_isolation', media_id: null, tracking_modality: 'load_reps' },

  // ---- Vertical pull ----
  { exercise_id: 'pull_up', name: 'Pull-Up', movement_pattern: 'vertical_pull', primary_muscles: ['lats'], secondary_muscles: ['biceps', 'upper back'], equipment: ['pull_up_bar'], difficulty: 'advanced', substitution_family: 'vertical_pull', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'chin_up', name: 'Chin-Up', movement_pattern: 'vertical_pull', primary_muscles: ['lats', 'biceps'], secondary_muscles: ['upper back'], equipment: ['pull_up_bar'], difficulty: 'advanced', substitution_family: 'vertical_pull', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'lat_pulldown', name: 'Lat Pulldown', movement_pattern: 'vertical_pull', primary_muscles: ['lats'], secondary_muscles: ['biceps'], equipment: ['selectorized_machines', 'cable_machine'], difficulty: 'beginner', substitution_family: 'vertical_pull', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'band_pulldown', name: 'Band Pulldown', movement_pattern: 'vertical_pull', primary_muscles: ['lats'], secondary_muscles: ['biceps'], equipment: ['bands', 'pull_up_bar'], difficulty: 'beginner', substitution_family: 'vertical_pull', media_id: null, tracking_modality: 'reps_only' },

  // ---- Single-leg ----
  { exercise_id: 'reverse_lunge', name: 'Bodyweight Reverse Lunge', movement_pattern: 'single_leg', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['bodyweight'], difficulty: 'beginner', substitution_family: 'single_leg_squat', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'db_lunge', name: 'Dumbbell Walking Lunge', movement_pattern: 'single_leg', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['dumbbells'], difficulty: 'intermediate', substitution_family: 'single_leg_squat', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', movement_pattern: 'single_leg', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['dumbbells', 'bench'], difficulty: 'intermediate', substitution_family: 'single_leg_squat', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'barbell_lunge', name: 'Barbell Lunge', movement_pattern: 'single_leg', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['barbell'], difficulty: 'advanced', substitution_family: 'single_leg_squat', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'single_leg_rdl', name: 'Single-Leg Romanian Deadlift', movement_pattern: 'single_leg', primary_muscles: ['hamstrings', 'glutes'], secondary_muscles: ['core'], equipment: ['dumbbells', 'bodyweight'], difficulty: 'intermediate', substitution_family: 'single_leg_hinge', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'step_up', name: 'Dumbbell Step-Up', movement_pattern: 'single_leg', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['core'], equipment: ['dumbbells', 'bench'], difficulty: 'beginner', substitution_family: 'single_leg_squat', media_id: null, tracking_modality: 'load_reps' },

  // ---- Core / trunk ----
  { exercise_id: 'plank', name: 'Plank', movement_pattern: 'core', primary_muscles: ['core'], secondary_muscles: ['shoulders'], equipment: ['bodyweight'], difficulty: 'beginner', substitution_family: 'anti_extension_core', media_id: null, tracking_modality: 'duration' },
  { exercise_id: 'dead_bug', name: 'Dead Bug', movement_pattern: 'core', primary_muscles: ['core'], secondary_muscles: [], equipment: ['bodyweight'], difficulty: 'beginner', substitution_family: 'anti_extension_core', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'hanging_knee_raise', name: 'Hanging Knee Raise', movement_pattern: 'core', primary_muscles: ['core'], secondary_muscles: ['grip'], equipment: ['pull_up_bar'], difficulty: 'intermediate', substitution_family: 'anti_extension_core', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'cable_woodchop', name: 'Cable Woodchop', movement_pattern: 'core', primary_muscles: ['core', 'obliques'], secondary_muscles: [], equipment: ['cable_machine'], difficulty: 'intermediate', substitution_family: 'anti_rotation_core', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'pallof_press', name: 'Band Pallof Press', movement_pattern: 'core', primary_muscles: ['core', 'obliques'], secondary_muscles: [], equipment: ['bands'], difficulty: 'beginner', substitution_family: 'anti_rotation_core', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'ab_wheel', name: 'Ab Rollout', movement_pattern: 'core', primary_muscles: ['core'], secondary_muscles: ['shoulders'], equipment: ['bodyweight'], difficulty: 'advanced', substitution_family: 'anti_extension_core', media_id: null, tracking_modality: 'reps_only' },

  // ---- Loaded carry ----
  { exercise_id: 'farmer_carry', name: "Farmer's Carry", movement_pattern: 'carry', primary_muscles: ['grip', 'core'], secondary_muscles: ['shoulders', 'traps'], equipment: ['dumbbells', 'kettlebells'], difficulty: 'beginner', substitution_family: 'loaded_carry', media_id: null, tracking_modality: 'load_duration' },
  { exercise_id: 'suitcase_carry', name: 'Suitcase Carry', movement_pattern: 'carry', primary_muscles: ['core', 'obliques'], secondary_muscles: ['grip'], equipment: ['dumbbells', 'kettlebells'], difficulty: 'beginner', substitution_family: 'loaded_carry', media_id: null, tracking_modality: 'load_duration' },

  // ---- Calf / accessory ----
  { exercise_id: 'calf_raise', name: 'Standing Calf Raise', movement_pattern: 'single_leg', primary_muscles: ['calves'], secondary_muscles: [], equipment: ['bodyweight', 'dumbbells'], difficulty: 'beginner', substitution_family: 'calf', media_id: null, tracking_modality: 'reps_only' },

  // ---- Arm isolation ----
  { exercise_id: 'db_biceps_curl', name: 'Dumbbell Biceps Curl', movement_pattern: 'horizontal_pull', primary_muscles: ['biceps'], secondary_muscles: [], equipment: ['dumbbells'], difficulty: 'beginner', substitution_family: 'arm_isolation', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'band_biceps_curl', name: 'Band Biceps Curl', movement_pattern: 'horizontal_pull', primary_muscles: ['biceps'], secondary_muscles: [], equipment: ['bands'], difficulty: 'beginner', substitution_family: 'arm_isolation', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'triceps_pushdown', name: 'Cable Triceps Pushdown', movement_pattern: 'horizontal_push', primary_muscles: ['triceps'], secondary_muscles: [], equipment: ['cable_machine'], difficulty: 'beginner', substitution_family: 'arm_isolation', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'bench_dip', name: 'Bench Dip', movement_pattern: 'horizontal_push', primary_muscles: ['triceps'], secondary_muscles: ['chest'], equipment: ['bench', 'bodyweight'], difficulty: 'beginner', substitution_family: 'arm_isolation', media_id: null, tracking_modality: 'reps_only' },

  // ---- Cardio ----
  { exercise_id: 'treadmill_steady', name: 'Steady-State Treadmill', movement_pattern: 'cardio', primary_muscles: ['cardiovascular'], secondary_muscles: ['legs'], equipment: ['treadmill'], difficulty: 'beginner', substitution_family: 'steady_cardio', media_id: null, tracking_modality: 'duration' },
  { exercise_id: 'bike_steady', name: 'Steady-State Stationary Bike', movement_pattern: 'cardio', primary_muscles: ['cardiovascular'], secondary_muscles: ['quadriceps'], equipment: ['stationary_bike'], difficulty: 'beginner', substitution_family: 'steady_cardio', media_id: null, tracking_modality: 'duration' },
  { exercise_id: 'row_steady', name: 'Steady-State Rowing Machine', movement_pattern: 'cardio', primary_muscles: ['cardiovascular'], secondary_muscles: ['upper back', 'legs'], equipment: ['rowing_machine'], difficulty: 'beginner', substitution_family: 'steady_cardio', media_id: null, tracking_modality: 'duration' },
  { exercise_id: 'bw_intervals', name: 'Bodyweight Interval Circuit', movement_pattern: 'cardio', primary_muscles: ['cardiovascular'], secondary_muscles: ['full body'], equipment: ['bodyweight'], difficulty: 'intermediate', substitution_family: 'interval_cardio', media_id: null, tracking_modality: 'duration' },
  { exercise_id: 'treadmill_intervals', name: 'Treadmill Intervals', movement_pattern: 'cardio', primary_muscles: ['cardiovascular'], secondary_muscles: ['legs'], equipment: ['treadmill'], difficulty: 'intermediate', substitution_family: 'interval_cardio', media_id: null, tracking_modality: 'duration' },

  // ---- Gym coverage additions (Phase 2E.1 Part 4) ----
  // Found missing/mismatched by auditing real Gym-generated plan text
  // (demo seed data + the spec's own worked examples) against this catalog:
  // - trap_bar_deadlift: genuinely missing — the closest existing entry
  //   (barbell_deadlift) is a different bar path/grip, not a safe stand-in.
  //   No dedicated equipment tag exists for a trap bar in this V1 taxonomy,
  //   so it's tagged 'barbell' as the nearest equipment-gating approximation
  //   (any gym with barbell access commonly also racks a trap bar).
  // - box_jump: genuinely missing — no plyometric/explosive-power entry
  //   existed anywhere in the catalog. Reps-counted (landings), not loaded.
  // - weighted_pull_up: the exact case Part 4 called out by name. pull_up
  //   already exists as reps_only (bodyweight) — a WEIGHTED pull-up is a
  //   materially different tracking behavior (external load + reps), so it
  //   is its own canonical entry rather than silently inheriting reps_only
  //   from pull_up, which would either reject or silently drop the load a
  //   member actually logs.
  // - kettlebell_swing: a materially common commercial-gym/kettlebell
  //   exercise with no existing entry (kb_deadlift/kb_press don't cover it).
  // - barbell_biceps_curl: only dumbbell/band curl variants existed;
  //   barbell curls are a standard commercial-gym staple.
  { exercise_id: 'trap_bar_deadlift', name: 'Trap-Bar Deadlift', movement_pattern: 'hinge', primary_muscles: ['glutes', 'hamstrings'], secondary_muscles: ['lower back', 'quadriceps'], equipment: ['barbell'], difficulty: 'intermediate', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },
  // Deliberately its OWN substitution_family, not squat_quad_dominant: a
  // plyometric power movement is not a valid same-intent substitute for a
  // strength squat (different training purpose despite the shared
  // movement_pattern/equipment) — sharing squat_quad_dominant would let
  // findSubstitute() start proposing box_jump in place of e.g. hack_squat
  // or back_squat, which Rule 4 (Phase 3 Part 2) explicitly forbids.
  { exercise_id: 'box_jump', name: 'Box Jump', movement_pattern: 'squat', primary_muscles: ['quadriceps', 'glutes'], secondary_muscles: ['calves', 'core'], equipment: ['bodyweight'], difficulty: 'intermediate', substitution_family: 'explosive_power', media_id: null, tracking_modality: 'reps_only' },
  { exercise_id: 'weighted_pull_up', name: 'Weighted Pull-Up', movement_pattern: 'vertical_pull', primary_muscles: ['lats'], secondary_muscles: ['biceps', 'upper back'], equipment: ['pull_up_bar'], difficulty: 'advanced', substitution_family: 'vertical_pull', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'kettlebell_swing', name: 'Kettlebell Swing', movement_pattern: 'hinge', primary_muscles: ['glutes', 'hamstrings'], secondary_muscles: ['core', 'shoulders'], equipment: ['kettlebells'], difficulty: 'beginner', substitution_family: 'hinge_hip_dominant', media_id: null, tracking_modality: 'load_reps' },
  { exercise_id: 'barbell_biceps_curl', name: 'Barbell Biceps Curl', movement_pattern: 'horizontal_pull', primary_muscles: ['biceps'], secondary_muscles: [], equipment: ['barbell'], difficulty: 'beginner', substitution_family: 'arm_isolation', media_id: null, tracking_modality: 'load_reps' },

  // ---- Phase 5 (Workout Reliability) coverage addition ----
  // hammer_curl: a genuine catalog gap, not a duplicate. Neutral (hammer)
  // grip targets brachialis/brachioradialis rather than biceps brachii —
  // a materially different exercise from db_biceps_curl (supinated grip),
  // and a standard commercial-gym dumbbell staple. Its absence is the root
  // cause class of the "Exercise X is not in the exercise catalog" failure:
  // a model asked to select ONLY from the candidate list will still, on
  // occasion, write a real, extremely common exercise name it has strong
  // priors for even when told not to invent one — the systemic fix is
  // generation-time catalog validation (see validateIndividualWorkoutPlan /
  // validateGymWorkoutPlan), but a real, common exercise missing from the
  // catalog is also worth closing directly rather than only ever rejecting it.
  { exercise_id: 'hammer_curl', name: 'Dumbbell Hammer Curl', movement_pattern: 'horizontal_pull', primary_muscles: ['biceps', 'forearms'], secondary_muscles: [], equipment: ['dumbbells'], difficulty: 'beginner', substitution_family: 'arm_isolation', media_id: null, tracking_modality: 'load_reps' },
]

/** Onboarding checkbox label → normalized equipment tags this unlocks. */
const EQUIPMENT_LABEL_MAP: Record<string, EquipmentTag[]> = {
  'Bodyweight only': ['bodyweight'],
  'Dumbbells': ['dumbbells'],
  'Barbell & plates': ['barbell'],
  'Squat rack': ['squat_rack'],
  'Kettlebells': ['kettlebells'],
  'Resistance bands': ['bands'],
  'Pull-up bar': ['pull_up_bar'],
  'Bench': ['bench'],
  'Cable machine': ['cable_machine'],
  'Selectorized machines': ['selectorized_machines'],
  'Treadmill': ['treadmill'],
  'Stationary bike': ['stationary_bike'],
  'Rowing machine': ['rowing_machine'],
  // A commercial gym assumption is deliberately conservative: standard free
  // weights and common machines, never highly specialized equipment (Phase
  // 3 Part 3's own example — hack squat is never auto-assumed here).
  'Full commercial gym': ['barbell', 'squat_rack', 'bench', 'dumbbells', 'cable_machine', 'selectorized_machines', 'pull_up_bar', 'smith_machine'],
}

/**
 * Bodyweight is always available — everyone has their own body regardless of
 * what they selected. Everything else comes strictly from what was chosen.
 */
export function resolveEquipmentTags(availableEquipment: string[] | null | undefined): Set<EquipmentTag> {
  const tags = new Set<EquipmentTag>(['bodyweight'])
  for (const label of availableEquipment || []) {
    for (const tag of EQUIPMENT_LABEL_MAP[label] || []) tags.add(tag)
  }
  return tags
}

/** Rule 3 (Phase 3 Part 2): never return an exercise the user's equipment can't support. */
export function filterExercisesByEquipment(equipmentTags: Set<EquipmentTag>): ExerciseDef[] {
  return EXERCISE_LIBRARY.filter(ex => ex.equipment.some(tag => equipmentTags.has(tag)))
}

export function getExerciseById(exerciseId: string): ExerciseDef | undefined {
  return EXERCISE_LIBRARY.find(ex => ex.exercise_id === exerciseId)
}

/**
 * Rule 4 (Phase 3 Part 2) fallback substitution: given an exercise the user
 * can no longer perform (or that generation picked despite a gap), find the
 * closest available alternative — same substitution_family first (same
 * intent/pattern/muscles), then same movement_pattern as a looser fallback.
 * This is the deterministic backbone Phase 4's AI Assistant can call into
 * rather than re-deriving substitution logic itself.
 */
export function findSubstitute(exerciseId: string, equipmentTags: Set<EquipmentTag>): ExerciseDef | null {
  const original = getExerciseById(exerciseId)
  if (!original) return null
  const available = filterExercisesByEquipment(equipmentTags).filter(ex => ex.exercise_id !== exerciseId)

  const sameFamily = available.filter(ex => ex.substitution_family === original.substitution_family)
  if (sameFamily.length) {
    // Prefer the closest difficulty match within the same family.
    sameFamily.sort((a, b) => Math.abs(difficultyRank(a.difficulty) - difficultyRank(original.difficulty)) - Math.abs(difficultyRank(b.difficulty) - difficultyRank(original.difficulty)))
    return sameFamily[0]
  }

  const samePattern = available.filter(ex => ex.movement_pattern === original.movement_pattern)
  if (samePattern.length) return samePattern[0]

  return null
}

function difficultyRank(d: ExerciseDef['difficulty']): number {
  return d === 'beginner' ? 0 : d === 'intermediate' ? 1 : 2
}
