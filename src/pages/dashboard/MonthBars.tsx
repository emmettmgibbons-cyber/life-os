import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { money } from '../../lib/format'

export const monthName = (key: string, long = false) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', long ? { month: 'long', year: 'numeric' } : { month: 'short' })
}

type Month = { month: string; sale: number; other: number; total: number }

/**
 * Income for the last few months, current month highlighted. Hovering a bar
 * reads it out. With no income at all the months show as faint outlines.
 */
export function MonthBars({ data, empty }: { data: Month[]; empty?: boolean }) {
  const reduce = useReducedMotion()
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...data.map((d) => d.total), 1)
  const cur = data.length - 1
  const shown = hover ?? cur
  const d = data[shown]
  return (
    <div>
      <div
        className="flex h-[92px] items-end gap-2"
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`Income by month, ${monthName(data[0].month, true)} to ${monthName(data[cur].month, true)}`}
      >
        {data.map((m, i) => (
          <div key={m.month} className="flex h-full flex-1 items-end" onPointerEnter={() => !empty && setHover(i)} onPointerDown={() => !empty && setHover(i)}>
            {empty ? (
              <div className="h-full w-full rounded-[6px] border border-dashed border-white/[0.09]" />
            ) : (
              <motion.div
                className="w-full rounded-[4px]"
                style={{ background: i === cur ? 'var(--color-accent)' : i === shown ? 'rgb(255 255 255 / 0.28)' : 'rgb(255 255 255 / 0.12)' }}
                initial={{ height: reduce ? `${Math.max(3, (m.total / max) * 100)}%` : '3%' }}
                animate={{ height: `${Math.max(3, (m.total / max) * 100)}%` }}
                transition={{ duration: reduce ? 0 : 0.7, delay: reduce ? 0 : 0.25 + i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {data.map((m, i) => (
          <span key={m.month} className={`flex-1 text-center text-[11px] ${i === cur ? 'text-text-2' : 'text-muted'}`}>
            {monthName(m.month)}
          </span>
        ))}
      </div>
      {!empty && (
        <p className="mt-3 min-h-[18px] text-[12px] text-muted" aria-live="off">
          {monthName(d.month, true)}: <span className="num text-text-2">{money(d.total)}</span>
          {d.total > 0 && (
            <>
              {' '}
              · <span className="num">{money(d.sale)}</span> sales, <span className="num">{money(d.other)}</span> other
            </>
          )}
        </p>
      )}
    </div>
  )
}
