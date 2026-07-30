import type { SupabaseClient } from '@supabase/supabase-js'

// Trainer Assignment permission model — the single shared implementation of
// "which gym staff member can see which member record," used by every API
// route/service that previously hand-rolled its own
// `role in ('gym_owner', 'trainer') and gym_id === ...` check with no
// per-member scoping. Mirrors supabase/trainer-assignment.sql's
// staff_can_access_profile() SQL function — keep both in sync if this logic
// ever changes:
//   - super_admin: full access, everywhere.
//   - gym_owner:   full access to every record in their own gym.
//   - trainer:     access to members explicitly assigned to them, PLUS
//                  "general" members (assigned_trainer_id is null). Never
//                  another trainer's assigned members.
// Non-member profiles (other trainers, the gym owner) stay visible to any
// gym-staff member in the same gym, unchanged from pre-assignment behaviour
// — assigned_trainer_id only ever governs MEMBER visibility.

export type UserRole = 'super_admin' | 'gym_owner' | 'trainer' | 'member'
export type StaffRole = 'super_admin' | 'gym_owner' | 'trainer'

export interface CallerProfile {
  id: string
  role: UserRole
  gym_id: string | null
}

export interface MemberAccessTarget {
  gym_id: string | null
  role: string
  assigned_trainer_id: string | null
}

export function isStaffRole(role: string): role is StaffRole {
  return role === 'super_admin' || role === 'gym_owner' || role === 'trainer'
}

// Replaces the `.from('profiles').select('id, role, gym_id').eq('user_id', ...)
// .eq('is_primary', true).single()` boilerplate duplicated across every route.
export async function fetchCallerProfile(
  supabase: SupabaseClient,
  userId: string,
): Promise<CallerProfile | null> {
  const { data } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', userId)
    .eq('is_primary', true)
    .single()
  return (data as CallerProfile | null) ?? null
}

// Core visibility rule, given a caller and a specific target profile's row.
// Pure/synchronous — no DB access — so it can be reused against a row
// already fetched for other reasons without a redundant query.
export function canAccessMemberRow(staff: CallerProfile, target: MemberAccessTarget): boolean {
  if (staff.role === 'super_admin') return true
  if (staff.role !== 'gym_owner' && staff.role !== 'trainer') return false
  if (staff.gym_id === null || staff.gym_id !== target.gym_id) return false
  if (staff.role === 'gym_owner') return true
  // trainer: only assigned or general members; other staff rows unaffected.
  if (target.role !== 'member') return true
  // == null (not ===) deliberately covers both null and undefined — a
  // pre-migration row shape or a narrowed .select() that omits the column
  // is exactly as "general" as an explicit null.
  return target.assigned_trainer_id == null || target.assigned_trainer_id === staff.id
}

// Single-resource guard: fetches the target member's row and checks it.
// Use for routes that act on one memberId (plans, badges, vytal-score,
// adaptation requests, attendance review, intelligence actions, ...).
export async function assertCanAccessMember(
  supabase: SupabaseClient,
  staff: CallerProfile,
  memberId: string,
): Promise<boolean> {
  if (staff.role === 'super_admin') return true
  const { data: target } = await supabase
    .from('profiles')
    .select('gym_id, role, assigned_trainer_id')
    .eq('id', memberId)
    .maybeSingle()
  if (!target) return false
  return canAccessMemberRow(staff, target as MemberAccessTarget)
}

// The PostgREST `.or(...)` filter fragment that scopes a member roster query
// to "general or assigned-to-me" for a trainer. gym_owner/super_admin need
// no such filter (they already see the whole gym) — callers should only
// apply this when staff.role === 'trainer'.
export function trainerVisibilityOrFilter(trainerId: string): string {
  return `assigned_trainer_id.is.null,assigned_trainer_id.eq.${trainerId}`
}

// List guard: every member id currently visible to this staff caller within
// their own gym. Returns 'all' for gym_owner/super_admin (no per-member
// filter needed — the caller should still scope by gym_id separately).
export async function getVisibleMemberIds(
  supabase: SupabaseClient,
  staff: CallerProfile,
): Promise<string[] | 'all'> {
  if (staff.role === 'super_admin' || staff.role === 'gym_owner') return 'all'
  if (staff.role !== 'trainer' || !staff.gym_id) return []

  const { data } = await supabase
    .from('profiles')
    .select('id')
    .eq('gym_id', staff.gym_id)
    .eq('role', 'member')
    .or(trainerVisibilityOrFilter(staff.id))

  return (data ?? []).map(r => (r as { id: string }).id)
}
