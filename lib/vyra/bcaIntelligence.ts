// Phase 3C Part 12 — deterministic body-composition intelligence. Pure, no
// I/O, no LLM: every delta here is a direct subtraction between two already-
// fetched scans, never something Gemini is asked to derive from raw scan
// history. Only fields actually present on a scan are used — a missing
// field on either side simply makes that one delta null, never a fabricated
// estimate.

export interface BcaScanInput {
  created_at: string
  weight_kg: number | null
  body_fat_percentage: number | null
  smm_kg: number | null
  bmi: number | null
  bmr_kcal: number | null
  visceral_fat: number | null
  inbody_score: number | null
}

export interface BcaSummary {
  hasReading: boolean
  latest: BcaScanInput | null
  hasPreviousScan: boolean
  daysBetweenScans: number | null
  weightChangeKg: number | null
  bodyFatChangePercentagePoints: number | null
  muscleMassChangeKg: number | null
  scoreChange: number | null
}

function delta(current: number | null, previous: number | null): number | null {
  if (current == null || previous == null) return null
  // Round to 1 decimal — these are physical measurements, not a precision
  // instrument reading; avoids implying more accuracy than the scan gives.
  return Math.round((current - previous) * 10) / 10
}

/** `scans` should be the already-bounded, most-recent-first list (Part 4:
 *  at most the 2 most recent scans — one extra row on the existing single
 *  BCA query, never a second query). */
export function summarizeBcaHistory(scans: BcaScanInput[]): BcaSummary {
  const [latest, previous] = scans

  if (!latest) {
    return {
      hasReading: false, latest: null, hasPreviousScan: false, daysBetweenScans: null,
      weightChangeKg: null, bodyFatChangePercentagePoints: null, muscleMassChangeKg: null, scoreChange: null,
    }
  }

  if (!previous) {
    return {
      hasReading: true, latest, hasPreviousScan: false, daysBetweenScans: null,
      weightChangeKg: null, bodyFatChangePercentagePoints: null, muscleMassChangeKg: null, scoreChange: null,
    }
  }

  const daysBetweenScans = Math.round(
    (new Date(latest.created_at).getTime() - new Date(previous.created_at).getTime()) / (24 * 60 * 60 * 1000),
  )

  return {
    hasReading: true,
    latest,
    hasPreviousScan: true,
    daysBetweenScans,
    weightChangeKg: delta(latest.weight_kg, previous.weight_kg),
    bodyFatChangePercentagePoints: delta(latest.body_fat_percentage, previous.body_fat_percentage),
    muscleMassChangeKg: delta(latest.smm_kg, previous.smm_kg),
    scoreChange: delta(latest.inbody_score, previous.inbody_score),
  }
}

/** Compact, bounded prompt-text rendering — never the raw scan rows, never
 *  an overinterpreted medical claim (Part 12: "do not overinterpret medical
 *  significance" — this only states measured numbers and their sign). */
export function serializeBcaSummary(summary: BcaSummary): string {
  if (!summary.hasReading || !summary.latest) {
    return 'No BCA on file — never invent measured body composition values.'
  }
  const lines: string[] = []
  lines.push(`Latest BCA (${summary.latest.created_at}): weight ${summary.latest.weight_kg ?? '?'} kg, body fat ${summary.latest.body_fat_percentage ?? '?'}%, muscle mass ${summary.latest.smm_kg ?? '?'} kg, BMI ${summary.latest.bmi ?? '?'}, InBody score ${summary.latest.inbody_score ?? '?'}.`)
  if (summary.hasPreviousScan) {
    const fmt = (v: number | null, unit: string) => v == null ? 'unknown' : `${v > 0 ? '+' : ''}${v} ${unit}`
    lines.push(`Vs. previous scan (${summary.daysBetweenScans} day(s) earlier): weight ${fmt(summary.weightChangeKg, 'kg')}, body fat ${fmt(summary.bodyFatChangePercentagePoints, 'pp')}, muscle mass ${fmt(summary.muscleMassChangeKg, 'kg')}, score ${fmt(summary.scoreChange, 'pts')}.`)
  } else {
    lines.push('No previous scan on file to compare against.')
  }
  return lines.join('\n')
}
