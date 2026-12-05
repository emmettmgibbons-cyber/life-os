const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

export const money = (v: number) => usd2.format(v)
export const moneyRound = (v: number) => usd0.format(v)
export const signedMoney = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${usd2.format(Math.abs(v))}`
export const percent = (v: number) => `${Math.abs(v * 100).toFixed(2)}%`
export const signedPercent = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${percent(v)}`
export const shares = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 4 })

/** Local calendar day as YYYY-MM-DD. */
export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** "2026-03-09" -> "Mar 9, 2026" without timezone drift. */
export function dayLabel(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', opts)
}
