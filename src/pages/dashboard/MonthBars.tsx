import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { money } from '../../lib/format'

const monthName = (key: string, long = false) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', long ? { month: 'long', year: 'numeric' } : { month: 'short' })
}

/** Income per month. Bars rise once; hovering one reads out its month and total. */
export function MonthBars({ data }: { data: { month: string; total: number }[] }) {
  const reduce = useReducedMotion()
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...data.map((d) => d.total), 1)
  const shown = hover ?? data.length - 1
  return (
    <div>
      <p className="flex items-baseline justify-between text-[12px] text-muted" aria-live="off">
        <span>{monthName(data[shown].month, true)}</span>
        <span className="num text-text-2">{money(data[shown].total)}</span>
      </p>
      <div className="mt-3 flex h-[84px] items-end gap-[6px]" onPointerLeave={() => setHover(null)} role="img" aria-label={`Income by month for the last ${data.length} months`}>
        {data.map((d, i) => (
          <div key={d.month} className="flex h-full flex-1 items-end" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
            <motion.div
              className="w-full rounded-[3px]"
              style={{ background: i === shown ? 'var(--color-accent)' : 'rgb(255 255 255 / 0.12)', transformOrigin: 'bottom' }}
              initial={{ height: reduce ? `${Math.max(2, (d.total / max) * 100)}%` : '2%' }}
              animate={{ height: `${Math.max(2, (d.total / max) * 100)}%` }}
              transition={{ duration: reduce ? 0 : 0.7, delay: reduce ? 0 : i * 0.03, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted">
        <span>{monthName(data[0].month)}</span>
        <span>{monthName(data[data.length - 1].month)}</span>
      </div>
    </div>
  )
}
