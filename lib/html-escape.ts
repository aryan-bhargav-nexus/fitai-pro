// Escapes a value for safe interpolation into HTML markup. Order matters:
// `&` must be replaced first, or the entities produced by the later
// replacements would themselves get re-escaped.
export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
