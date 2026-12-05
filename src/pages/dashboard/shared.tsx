import type { TooltipContentProps, TooltipValueType } from 'recharts'
import { fmtMinutes } from '../../lib/actions'
import type { Item } from '../../lib/engine'

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Minutes across minute-based items. */
export const minutesOf = (items: Item[]) => items.reduce((a, i) => a + (i.unit === 'minutes' ? i.amount : 0), 0)

export const fmtHours = (m: number) => (m >= 600 ? `${Math.round(m / 60)}h` : fmtMinutes(Math.round(m)))

export const tooltipCls = 'rounded-xl border border-white/10 bg-[rgba(16,16,18,0.96)] px-3 py-2.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.9)]'

export type TipProps = TooltipContentProps<TooltipValueType, string | number>

export const axisTick = { fill: '#8a8a8f', fontSize: 11, fontFamily: 'JetBrains Mono Variable, JetBrains Mono, monospace' }
