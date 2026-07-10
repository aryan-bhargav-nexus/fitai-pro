export type UserRole = 'super_admin' | 'gym_owner' | 'trainer' | 'member'

export interface Gym {
  id: string
  name: string
  owner_id: string
  type: 'gym' | 'academy' | 'trainer'
  status: 'active' | 'inactive'
  created_at: string
}

export interface Profile {
  id: string
  user_id: string
  gym_id: string | null
  role: UserRole
  name: string
  email: string
  age: number | null
  gender: 'male' | 'female' | 'other' | null
  primary_goal: 'fat_loss' | 'muscle_gain' | 'strength' | 'fitness' | null
  training_experience: 'beginner' | 'intermediate' | 'advanced' | null
  dietary_preference: 'vegetarian' | 'vegan' | 'eggetarian' | 'non_vegetarian' | null
  days_available: number | null
  injury_history: string | null
  medical_considerations: string | null
  sport: string | null
  target_goal: string | null
  goal_timeframe: string | null
  available_equipment: string[] | null
  allergens: string[] | null
  other_allergens: string | null
  audience: 'gym' | 'academy' | 'trainer' | 'individual'
  position: string | null
  team_name: string | null
  competition_date: string | null
  onboarding_complete: boolean
  created_at: string
}

export interface InBodyReport {
  id: string
  member_id: string
  image_url: string
  weight_kg: number | null
  smm_kg: number | null
  body_fat_percentage: number | null
  bmi: number | null
  bmr_kcal: number | null
  visceral_fat: number | null
  inbody_score: number | null
  created_at: string
}

export interface Plans {
  id: string
  member_id: string
  trainer_assessment: string
  workout_plan: string
  nutrition_plan: string
  generated_at: string
}

export interface ChatMessage {
  id: string
  member_id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface MemberWithPlans {
  profile: Profile
  inbody: InBodyReport | null
  plans: Plans | null
}

export interface PlanVersion {
  id: string
  plan_id: string
  member_id: string
  version_number: number
  trainer_assessment: string | null
  workout_plan: string | null
  nutrition_plan: string | null
  change_source: 'ai_generation' | 'gym_owner' | 'trainer' | 'super_admin' | 'ai_recommendation'
  change_reason: string | null
  created_by: string | null
  created_at: string
}

export interface MemberEvent {
  id: string
  member_id: string
  gym_id: string | null
  event_type: string
  event_data: Record<string, unknown> | null
  created_at: string
}

export interface OnboardingData {
  primary_goal: Profile['primary_goal']
  training_experience: Profile['training_experience']
  days_available: number
  injury_history: string
  medical_considerations: string
  age: number
  gender: Profile['gender']
  inbody_image_url: string
}
