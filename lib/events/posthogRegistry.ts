// The complete, approved PostHog product-event vocabulary (Vytal Phase 5).
// Distinct from lib/events/registry.ts (member_events, an internal audit
// trail) — these names are Title Case, land in PostHog, and drive product
// funnels/dashboards rather than per-member state rebuilding.

export const POSTHOG_EVENTS = {
  DemoBooked: 'Demo Booked',
  GymCreated: 'Gym Created',
  TrainerCreated: 'Trainer Created',
  MemberCreated: 'Member Created',
  MemberArchived: 'Member Archived',
  BcaUploaded: 'BCA Uploaded',
  BcaProcessingStarted: 'BCA Processing Started',
  BcaProcessingCompleted: 'BCA Processing Completed',
  WorkoutGenerated: 'Workout Generated',
  NutritionGenerated: 'Nutrition Generated',
  AssessmentGenerated: 'Assessment Generated',
  PlanSubmittedForReview: 'Plan Submitted For Review',
  PlanApproved: 'Plan Approved',
  PlanRejected: 'Plan Rejected',
  WorkoutCompleted: 'Workout Completed',
  AttendanceCheckedIn: 'Attendance Checked In',
  ProgressViewed: 'Progress Viewed',
  NutritionViewed: 'Nutrition Viewed',
  WorkoutViewed: 'Workout Viewed',
  SettingsUpdated: 'Settings Updated',
  ProfileUpdated: 'Profile Updated',
  Login: 'Login',
  Logout: 'Logout',
  SubscriptionStarted: 'Subscription Started',
  SubscriptionRenewed: 'Subscription Renewed',
  SubscriptionCancelled: 'Subscription Cancelled',
  FeatureViewed: 'Feature Viewed',
  ErrorOccurred: 'Error Occurred',
} as const

export type PostHogEventName = (typeof POSTHOG_EVENTS)[keyof typeof POSTHOG_EVENTS]

export const ANALYTICS_ERROR_CATEGORIES = [
  'ai_failure',
  'upload_failure',
  'generation_failure',
  'api_failure',
  'validation_failure',
  'timeout',
] as const
export type AnalyticsErrorCategory = (typeof ANALYTICS_ERROR_CATEGORIES)[number]

// Known feature areas for the "Feature Viewed" event / route classifier.
export const FEATURE_AREAS = [
  'vyra',
  'plan_review',
  'attention',
  'member_timeline',
  'attendance',
  'nutrition',
  'workout',
  'progress',
  'admin',
] as const
export type FeatureArea = (typeof FEATURE_AREAS)[number]

// Mechanical enforcement of Section 8 privacy rules: only these keys may ever
// appear in a PostHog event/identify property bag. Anything else is stripped
// before it leaves the process. Extend deliberately, never loosely.
export const ANALYTICS_PROPERTY_ALLOWLIST = new Set([
  // Identity / org
  'gym_id', 'audience', 'role', 'plan_tier', 'environment', 'member_id',
  // Generic reference ids (never PII — opaque UUIDs)
  'trainer_id', 'plan_id', 'session_id', 'inbody_report_id', 'attendance_log_id',
  'weekly_checkin_id', 'plan_version_id', 'subscription_id',
  // Enums / categories / booleans / counts / durations
  'generation_source', 'change_source', 'source', 'status', 'feature',
  'category', 'error_category', 'error_source', 'duration_ms', 'count',
  'is_first', 'review_status', 'reviewer_role', 'billing_cycle', 'currency_code',
  'amount_bucket', 'http_status', 'path', 'referrer',
])

export function sanitizeProps(props: Record<string, unknown> = {}): Record<string, unknown> {
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (ANALYTICS_PROPERTY_ALLOWLIST.has(key) && value !== undefined) {
      clean[key] = value
    }
  }
  return clean
}
