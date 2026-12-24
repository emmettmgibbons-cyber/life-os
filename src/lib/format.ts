/** Local calendar day as YYYY-MM-DD. */
export const today = () => dayKey(new Date())
/** The day it was here, not in London. A bare date is already a day. */
export function dayKey(at: string | Date) {
  if (typeof at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(at)) return at
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** "2026-03-09" -> "Mar 9, 2026" without timezone drift. */
export function dayLabel(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', opts)
}
