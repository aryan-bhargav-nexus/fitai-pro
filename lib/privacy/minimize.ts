// Phase 2.5B AI minimization helper. A member's full legal name is more
// identifying than necessary for Gemini to personalize tone — a first name
// (or a neutral fallback) is enough. Never used to strip fields that are
// operationally required for safety (allergies, injury/medical
// considerations, goals) — only identity fields that add no product value.
export function firstNameOnly(fullName: string | null | undefined): string {
  if (!fullName || !fullName.trim()) return 'the member'
  const first = fullName.trim().split(/\s+/)[0]
  return first || 'the member'
}
