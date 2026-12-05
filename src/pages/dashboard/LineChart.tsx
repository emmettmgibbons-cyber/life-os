import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Point } from '../../lib/portfolio'

/** Smooth path through the points that never overshoots them (monotone cubic). */
function smooth(pts: [number, number][]): string {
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

type Props = {
  points: Point[]
  /** Changes when the data set changes, so the line draws in again. */
  drawKey: string
  formatValue: (v: number) => string
  formatTime: (t: string) => string
  formatTick: (t: string) => string
}

const PAD = { top: 12, bottom: 26 }

/** Portfolio line: draws in, and shows value and date under the pointer. */
export function LineChart({ points, drawKey, formatValue, formatTime, formatTick }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [hover, setHover] = useState<number | null>(null)
  const reduce = useReducedMotion()
  const fade = useId()

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const geo = useMemo(() => {
    const { w, h } = size
    if (!w || !h || !points.length) return null
    const lo = Math.min(...points.map((p) => p.value))
    const hi = Math.max(...points.map((p) => p.value))
    const span = hi - lo || Math.max(1, hi * 0.01)
    const y0 = lo - span * 0.12
    const y1 = hi + span * 0.12
    const plotH = h - PAD.top - PAD.bottom
    const x = (i: number) => (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w)
    const y = (v: number) => PAD.top + (1 - (v - y0) / (y1 - y0)) * plotH
    const xy = points.map((p, i): [number, number] => [x(i), y(p.value)])
    const line = smooth(xy)
    const area = `${line}L${xy[xy.length - 1][0]},${h - PAD.bottom}L${xy[0][0]},${h - PAD.bottom}Z`
    return { xy, line, area, w, h }
  }, [size, points])

  const move = (clientX: number) => {
    const el = box.current
    if (!el || !geo) return
    const r = el.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    setHover(Math.round(f * (points.length - 1)))
  }

  const ticks = useMemo(() => {
    if (points.length < 2) return points.map((_, i) => i)
    const idx = [0, Math.floor((points.length - 1) / 2), points.length - 1]
    return [...new Set(idx)]
  }, [points])

  const hp = hover !== null && geo ? { ...points[hover], x: geo.xy[hover][0], y: geo.xy[hover][1] } : null

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-pan-y select-none"
      onPointerMove={(e) => move(e.clientX)}
      onPointerDown={(e) => move(e.clientX)}
      onPointerLeave={() => setHover(null)}
      role="img"
      aria-label={points.length ? `Portfolio value from ${formatTime(points[0].t)} to ${formatTime(points[points.length - 1].t)}, now ${formatValue(points[points.length - 1].value)}` : 'Portfolio value'}
    >
      {geo && (
        <svg width={geo.w} height={geo.h} className="block overflow-visible">
          <defs>
            <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.1" />
              <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <motion.path key={`a-${drawKey}`} d={geo.area} fill={`url(#${fade})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.8, delay: reduce ? 0 : 0.5 }} />
          <motion.path
            key={`l-${drawKey}`}
            d={geo.line}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduce ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] }}
          />
          {points.length === 1 && <circle cx={geo.xy[0][0]} cy={geo.xy[0][1]} r={3} fill="var(--color-accent)" />}
          {hp && (
            <>
              <line x1={hp.x} x2={hp.x} y1={PAD.top - 4} y2={geo.h - PAD.bottom} stroke="var(--color-line-2)" strokeWidth={1} />
              <circle cx={hp.x} cy={hp.y} r={4} fill="var(--color-bg)" stroke="var(--color-accent)" strokeWidth={1.5} />
            </>
          )}
        </svg>
      )}
      {geo &&
        ticks.map((i, k) => (
          <span key={i} className="num absolute bottom-0 text-[11px] text-muted" style={k === 0 ? { left: 0 } : k === ticks.length - 1 ? { right: 0 } : { left: geo.xy[i][0], transform: 'translateX(-50%)' }}>
            {formatTick(points[i].t)}
          </span>
        ))}
      {hp && geo && (
        <div
          className="glass-bar pointer-events-none absolute top-0 rounded-[10px] border border-line px-3 py-2"
          style={{ left: Math.min(Math.max(hp.x, 70), geo.w - 70), transform: 'translateX(-50%)' }}
        >
          <p className="num text-[13px] text-text">{formatValue(hp.value)}</p>
          <p className="mt-0.5 whitespace-nowrap text-[11px] text-muted">{formatTime(hp.t)}</p>
        </div>
      )}
    </div>
  )
}
