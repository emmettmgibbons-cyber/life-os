import { fmtMinutes } from '../../lib/actions'
import type { Item } from '../../lib/engine'

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Minutes across minute-based items. */
export const minutesOf = (items: Item[]) => items.reduce((a, i) => a + (i.unit === 'minutes' ? i.amount : 0), 0)

/** "487h" for big totals, "12h 40m" / "35m" otherwise. */
export const fmtHours = (m: number) => (m >= 6000 ? `${Math.round(m / 60).toLocaleString('en-US')}h` : fmtMinutes(Math.round(m)))

/** Axis label: 0, 45m, 1.5h, 12h. */
export const fmtAxis = (m: number) => (m === 0 ? '0' : m < 60 ? `${Math.round(m)}m` : `${+(m / 60).toFixed(m < 600 ? 1 : 0)}h`)

export const shortDay = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
