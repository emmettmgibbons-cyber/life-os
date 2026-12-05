import { useEffect, useState } from 'react'
import { cn } from '../lib/cn'
import { pctChange } from '../lib/stats'
import { Delta } from './ui'

export type BarDatum = { key: string | number; value: number; label: string; tip: string }

type BarChartProps = {
  data: BarDatum[]
  height?: number
  /** index shown in accent when nothing is hovered */
  highlight?: number
  format?: (v: number) => string
  /** show every Nth x label */
  labelEvery?: number
  axis?: boolean
  className?: string
}

function niceMax(v: number) {
  if (v <= 0) return 100
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

const compact = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(Math.round(v)))

/** Thin-bar chart with a hover tooltip. Heights animate once on mount and on data change. */
export function BarChart({ data, height = 220, highlight, format = (v) => v.toLocaleString('en-US'), labelEvery = 1, axis = true, className }: BarChartProps) {
  const [hover, setHover] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const active = hover ?? highlight ?? null
  const n = data.length
  const gap = n > 60 ? 1 : n > 30 ? 2 : 4
  const left = axis ? 36 : 0

  const tipPos = active === null ? 0 : (active + 0.5) / n
  const tipShift = tipPos < 0.15 ? '0%' : tipPos > 0.85 ? '-100%' : '-50%'
  const d = active !== null ? data[active] : null
  const prev = active !== null && active > 0 ? data[active - 1].value : null

  return (
    <div className={cn('relative select-none', className)} style={{ height }}>
      {/* grid */}
      {axis &&
        [1, 0.75, 0.5, 0.25, 0].map((f) => (
          <div key={f} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `calc(24px + ${f} * (100% - 32px))` }}>
            <span className="w-7 text-right font-mono text-[10px] text-muted/70">{compact(max * f)}</span>
            <span className={cn('h-px flex-1', f === 0 ? 'bg-white/[0.08]' : 'border-t border-dashed border-white/[0.05]')} />
          </div>
        ))}

      {/* bars */}
      <div className="absolute bottom-6 right-0 top-2 flex items-end" style={{ left, gap }} onMouseLeave={() => setHover(null)}>
        {data.map((b, i) => {
          const h = ready ? (b.value / max) * 100 : 0
          const on = i === active
          return (
            <div key={b.key} className="relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
              {on && <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-white/15" />}
              <div
                className={cn(
                  'relative w-full rounded-t-[3px] transition-[height,background-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                  on ? 'bg-accent shadow-[0_0_14px_rgb(var(--accent-rgb)/0.5)]' : b.value ? 'bg-white/[0.16]' : 'bg-white/[0.05]',
                )}
                style={{ height: b.value ? `max(3px, ${h}%)` : '2px', transitionDelay: ready ? '0ms' : `${i * 8}ms` }}
              />
            </div>
          )
        })}

        {/* tooltip */}
        {d && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-xl border border-white/10 bg-[rgba(18,18,20,0.95)] px-3 py-2 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.9)]"
            style={{ left: `${tipPos * 100}%`, transform: `translateX(${tipShift})` }}
          >
            <p className="whitespace-nowrap text-[11px] text-muted">{d.tip}</p>
            <p className="mt-0.5 flex items-center gap-2 whitespace-nowrap font-mono text-sm font-semibold text-text">
              {format(d.value)}
              {prev !== null && <Delta value={pctChange(d.value, prev)} />}
            </p>
          </div>
        )}
      </div>

      {/* x labels */}
      <div className="absolute bottom-0 right-0 flex h-5 items-end" style={{ left, gap }}>
        {data.map((b, i) => (
          <span key={b.key} className={cn('flex-1 whitespace-nowrap text-center font-mono text-[10px]', i === active ? 'text-text' : 'text-muted/70')}>
            {i % labelEvery === 0 ? b.label : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
