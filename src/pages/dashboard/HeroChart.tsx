import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Chart } from '../../lib/portfolio'

/** Smooth path through the points that never overshoots them (monotone cubic). */
export function smooth(pts: [number, number][]): string {
  const n = pts.length
  if (n === 0) return ''
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`
  const dx: number[] = []
  const m: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1][0] - pts[i][0])
    m.push((pts[i + 1][1] - pts[i][1]) / (dx[i] || 1))
  }
  const t: number[] = [m[0]]
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (2 * m[i - 1] * m[i]) / (m[i - 1] + m[i]))
  t.push(m[n - 2])
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += `C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`
  }
  return d
}

const PAD = { top: 16, bottom: 26 }
const EASE = [0.22, 1, 0.36, 1] as const

type Props = {
  chart: Chart
  /** Green when the range is up, red when down. */
  tone: 'pos' | 'neg' | 'flat'
  /** Changes with range and selection: the old line fades out and the new one draws in. */
  drawKey: string
  hover: number | null
  onHover: (i: number | null) => void
  formatTick: (t: string) => string
  label: string
}

/**
 * The hero line. The part before a purchase is dim; the owned part follows
 * performance with a soft glow and fill. A crosshair follows the pointer and
 * reports the index to the parent, which shows the value in the big number.
 */
export function HeroChart({ chart, tone, drawKey, hover, onHover, formatTick, label }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const reduce = useReducedMotion()
  const uid = useId().replace(/:/g, '')
  const { points, boughtAt, baseline } = chart
  const color = tone === 'neg' ? 'var(--color-neg)' : tone === 'pos' ? 'var(--color-pos)' : 'var(--color-text-2)'

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const geo = useMemo(() => {
    const { w, h } = size
    if (!w || !h || points.length < 2) return null
    const vals = points.map((p) => p.value)
    if (baseline !== null) vals.push(baseline)
    const lo = Math.min(...vals)
    const hi = Math.max(...vals)
    const span = hi - lo || Math.max(1, hi * 0.01)
    const y0 = lo - span * 0.1
    const y1 = hi + span * 0.18
    const plotH = h - PAD.top - PAD.bottom
    const x = (i: number) => (i / (points.length - 1)) * w
    const y = (v: number) => PAD.top + (1 - (v - y0) / (y1 - y0)) * plotH
    const xy = points.map((p, i): [number, number] => [x(i), y(p.value)])
    const split = boughtAt ?? 0
    const ghost = split > 0 ? smooth(xy.slice(0, split + 1)) : ''
    const own = xy.slice(split)
    const line = smooth(own)
    const floor = h - PAD.bottom
    const area = `${line}L${own[own.length - 1][0]},${floor}L${own[0][0]},${floor}Z`
    return { xy, ghost, line, area, w, h, floor, base: baseline !== null ? y(baseline) : null }
  }, [size, points, boughtAt, baseline])

  const move = (clientX: number) => {
    const el = box.current
    if (!el || points.length < 2) return
    const r = el.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    onHover(Math.round(f * (points.length - 1)))
  }

  const ticks = useMemo(() => {
    if (points.length < 2) return []
    return [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])]
  }, [points])

  const hp = hover !== null && geo && geo.xy[hover] ? { x: geo.xy[hover][0], y: geo.xy[hover][1], ghost: Boolean(points[hover]?.ghost) } : null
  const mark = boughtAt !== null && geo ? geo.xy[boughtAt] : null

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-pan-y select-none"
      onPointerMove={(e) => move(e.clientX)}
      onPointerDown={(e) => move(e.clientX)}
      onPointerLeave={() => onHover(null)}
      role="img"
      aria-label={label}
    >
      <AnimatePresence initial={true}>
        {geo && (
          <motion.svg
            key={drawKey}
            width={geo.w}
            height={geo.h}
            className="absolute inset-0 block overflow-visible"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
          >
            <defs>
              <linearGradient id={`f${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity="0.16" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </linearGradient>
              <filter id={`g${uid}`} x="-10%" y="-50%" width="120%" height="200%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
            </defs>
            {geo.base !== null && <line x1={0} x2={geo.w} y1={geo.base} y2={geo.base} stroke="rgb(255 255 255 / 0.14)" strokeDasharray="2 5" strokeWidth={1} />}
            <motion.path d={geo.area} fill={`url(#f${uid})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.45 }} />
            {geo.ghost && (
              <motion.path
                d={geo.ghost}
                fill="none"
                stroke="rgb(255 255 255 / 0.26)"
                strokeWidth={1.25}
                strokeLinecap="round"
                initial={{ pathLength: reduce ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
              />
            )}
            {[
              { w: 5, o: 0.45, f: true },
              { w: 1.75, o: 1, f: false },
            ].map((s) => (
              <motion.path
                key={String(s.f)}
                d={geo.line}
                fill="none"
                stroke={color}
                strokeOpacity={s.o}
                strokeWidth={s.w}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={s.f ? `url(#g${uid})` : undefined}
                initial={{ pathLength: reduce ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduce ? 0 : 1.1, delay: reduce || !geo.ghost ? 0 : 0.5, ease: EASE }}
              />
            ))}
            {mark && (
              <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 0.5 }}>
                <circle cx={mark[0]} cy={mark[1]} r={3.5} fill="var(--color-bg)" stroke="var(--color-text)" strokeWidth={1.25} />
                <text x={mark[0]} y={mark[1] - 10} textAnchor={mark[0] > geo.w - 40 ? 'end' : 'middle'} className="fill-[var(--color-text-2)] text-[10px]">
                  Bought
                </text>
              </motion.g>
            )}
            {hp && (
              <>
                <line x1={hp.x} x2={hp.x} y1={PAD.top - 6} y2={geo.floor} stroke="rgb(255 255 255 / 0.18)" strokeWidth={1} />
                <circle cx={hp.x} cy={hp.y} r={4.5} fill="var(--color-bg)" stroke={hp.ghost ? 'rgb(255 255 255 / 0.5)' : color} strokeWidth={1.75} />
              </>
            )}
          </motion.svg>
        )}
      </AnimatePresence>
      {geo &&
        ticks.map((i, k) => (
          <span
            key={i}
            className="num absolute bottom-0 whitespace-nowrap text-[11px] text-muted"
            style={k === 0 ? { left: 0 } : k === ticks.length - 1 ? { right: 0 } : { left: geo.xy[i][0], transform: 'translateX(-50%)' }}
          >
            {formatTick(points[i].t)}
          </span>
        ))}
    </div>
  )
}
