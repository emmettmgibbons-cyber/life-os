import { useReducedMotion } from 'framer-motion'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'
import type { Item } from '../../lib/engine'
import { addDays, dayKey, fromKey } from '../../lib/time'
import { fmtUptime, SESSION_START } from './session'

/* ───────── Uptime ───────── */
export function Uptime() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return <span className="tabular-nums">{fmtUptime(now - SESSION_START)}</span>
}

/* ───────── Sparklines ───────── */
/** Random walk that looks like a system metric. Updates once a second. */
export function useFakeSeries(base: number, vol: number, len = 40, min = 2, max = 98) {
  const [data, setData] = useState(() => {
    const out: number[] = []
    let v = base
    for (let i = 0; i < len; i++) out.push((v = clamp(v + (Math.random() - 0.5) * vol, min, max)))
    return out
  })
  useEffect(() => {
    const id = setInterval(() => {
      setData((d) => {
        const last = d[d.length - 1]
        // drift back toward base, with the occasional spike
        let v = last + (Math.random() - 0.5) * vol + (base - last) * 0.08
        if (Math.random() < 0.05) v += vol * 2.5
        return [...d.slice(1), clamp(v, min, max)]
      })
    }, 1000)
    return () => clearInterval(id)
  }, [base, vol, min, max])
  return data
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export function Sparkline({ label, data, value, max = 100, className }: { label: string; data: number[]; value: string; max?: number; className?: string }) {
  const id = useId()
  const W = 120
  const H = 34
  const top = Math.max(max, ...data)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * W, H - 2 - (v / top) * (H - 6)] as const)
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="label !text-[9.5px]">{label}</span>
        <span className="font-mono text-[12px] text-text tabular-nums">{value}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-1.5 h-9 w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent-rgb))" stopOpacity="0.28" />
            <stop offset="1" stopColor="rgb(var(--accent-rgb))" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`0,${H} ${line} ${W},${H}`} fill={`url(#${id})`} />
        <polyline points={line} fill="none" stroke="rgb(var(--accent-rgb))" strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r="2.2" fill="rgb(var(--accent-rgb))" />
      </svg>
    </div>
  )
}

/* ───────── Heatmap of real activity (GitHub style) ───────── */
const WEEKS = 53

export function Heatmap({ items, className }: { items: Item[]; className?: string }) {
  const [hover, setHover] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const today = dayKey(Date.now())

  const { cols, byDay, thresholds, total, activeDays, months } = useMemo(() => {
    const byDay = new Map<string, { m: number; n: number }>()
    for (const i of items) {
      const d = byDay.get(i.date) ?? { m: 0, n: 0 }
      byDay.set(i.date, { m: d.m + (i.unit === 'minutes' ? i.amount : 0), n: d.n + 1 })
    }
    // grid ends this week (Mon-start rows); first column starts WEEKS-1 weeks earlier
    const dow = (fromKey(today).getDay() + 6) % 7
    const start = addDays(today, -dow - (WEEKS - 1) * 7)
    const cols: string[][] = []
    const months: { col: number; label: string }[] = []
    for (let w = 0; w < WEEKS; w++) {
      const col: string[] = []
      for (let d = 0; d < 7; d++) col.push(addDays(start, w * 7 + d))
      const m = fromKey(col[0]).getMonth()
      if (w === 0 || m !== fromKey(cols[w - 1][0]).getMonth()) months.push({ col: w, label: fromKey(col[0]).toLocaleDateString('en-US', { month: 'short' }) })
      cols.push(col)
    }
    const vals = [...byDay.entries()].filter(([k]) => k >= start).map(([, v]) => v.n).filter((v) => v > 0).sort((a, b) => a - b)
    const q = (f: number) => vals[Math.min(vals.length - 1, Math.floor(vals.length * f))] ?? 0
    return {
      cols,
      byDay,
      thresholds: [q(0.25), q(0.5), q(0.75)],
      total: [...byDay.entries()].filter(([k]) => k >= start).reduce((a, [, v]) => a + v.n, 0),
      activeDays: vals.length,
      months: months.filter((m, i) => (i === 0 ? (months[1]?.col ?? 99) - m.col >= 3 : m.col - months[i - 1].col >= 3)),
    }
  }, [items, today])

  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth
  }, [])

  const level = (v: number) => (v <= 0 ? 0 : v <= thresholds[0] ? 1 : v <= thresholds[1] ? 2 : v <= thresholds[2] ? 3 : 4)
  const LV = ['bg-white/[0.05]', 'bg-accent/25', 'bg-accent/45', 'bg-accent/70', 'bg-accent shadow-[0_0_6px_rgb(var(--accent-rgb)/0.6)]']
  const h = hover ? byDay.get(hover) : null

  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-[11.5px] text-muted">
          <span className="text-text">{total}</span> commits · <span className="text-text">{activeDays}</span> active days in the last year
        </span>
        <span className="font-mono text-[11px] text-muted">
          {hover ? (
            <>
              {fromKey(hover).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} ·{' '}
              <span className="text-accent">{h?.n ?? 0} {(h?.n ?? 0) === 1 ? 'entry' : 'entries'}</span> · {h?.m ?? 0} min
            </>
          ) : (
            'hover a day'
          )}
        </span>
      </div>
      <div ref={scroller} className="no-scrollbar mt-3 overflow-x-auto">
        <div className="inline-flex flex-col gap-1.5">
          <div className="relative h-3 font-mono text-[9.5px] text-muted/70">
            {months.map((m) => (
              <span key={m.col} className="absolute" style={{ left: 22 + m.col * 13 }}>
                {m.label}
              </span>
            ))}
          </div>
          <div className="flex gap-[3px]">
            <div className="mr-1 flex w-[18px] flex-col gap-[3px] font-mono text-[9px] leading-[10px] text-muted/60">
              {['M', '', 'W', '', 'F', '', ''].map((d, i) => (
                <span key={i} className="h-[10px]">
                  {d}
                </span>
              ))}
            </div>
            {cols.map((col, w) => (
              <div key={w} className="flex flex-col gap-[3px]">
                {col.map((d) => {
                  const future = d > today
                  const v = byDay.get(d)?.n ?? 0
                  return (
                    <span
                      key={d}
                      onMouseEnter={() => !future && setHover(d)}
                      onMouseLeave={() => setHover(null)}
                      onClick={() => !future && setHover(d)}
                      className={cn(
                        'size-[10px] rounded-[2.5px] transition-transform duration-150',
                        future ? 'opacity-0' : LV[level(v)],
                        !future && 'hover:scale-[1.35] hover:ring-1 hover:ring-white/40',
                        d === today && 'ring-1 ring-accent/70',
                      )}
                      aria-label={future ? undefined : `${d}: ${v} entries`}
                    />
                  )
                })}
              </div>
            ))}
          </div>
          <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[9.5px] text-muted/70">
            less
            {LV.map((c, i) => (
              <span key={i} className={cn('size-[10px] rounded-[2.5px]', c)} />
            ))}
            more
          </div>
        </div>
      </div>
    </div>
  )
}

/* ───────── Matrix rain (canvas, ~20fps, paused when hidden) ───────── */
export function MatrixRain({ on }: { on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (!on || reduce) return
    const c = ref.current!
    const g = c.getContext('2d')!
    const F = 14
    const glyphs = 'アイウエオカキクケコサシスセソ0123456789+=<>{}[]/\\$#'
    let cols: number[] = []
    const size = () => {
      c.width = innerWidth
      c.height = innerHeight
      cols = Array.from({ length: Math.ceil(c.width / F) }, () => Math.floor((Math.random() * c.height) / F))
    }
    size()
    addEventListener('resize', size)
    const rgb = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim().split(/\s+/).join(',')
    let last = 0
    let raf = 0
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw)
      if (t - last < 50 || document.hidden) return
      last = t
      g.fillStyle = 'rgba(0,0,0,0.12)'
      g.fillRect(0, 0, c.width, c.height)
      g.font = `${F - 2}px JetBrains Mono Variable, monospace`
      cols.forEach((y, i) => {
        g.fillStyle = Math.random() < 0.04 ? 'rgba(255,255,255,0.85)' : `rgba(${rgb},0.75)`
        g.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], i * F, y * F)
        cols[i] = y * F > c.height && Math.random() > 0.975 ? 0 : y + 1
      })
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', size)
    }
  }, [on, reduce])
  if (!on || reduce) return null
  // behind page content (-z-[5]), above the ambient backdrop (-z-10)
  return createPortal(<canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-[5] opacity-[0.22]" />, document.body)
}

/* ───────── CRT overlay ───────── */
export function CrtOverlay({ on }: { on: boolean }) {
  if (!on) return null
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[58]">
      <div className="crt-lines absolute inset-0" />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />
    </div>,
    document.body,
  )
}
