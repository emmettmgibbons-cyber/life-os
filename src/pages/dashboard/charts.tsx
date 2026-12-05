import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { useWidth } from './kit'

/** Monotone cubic path through points (no overshoot below the data). */
export function monotonePath(pts: [number, number][]) {
  const n = pts.length
  if (!n) return ''
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`
  const dx: number[] = [], m: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0]
    m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]
  }
  const t: number[] = [m[0]]
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i])
  t[n - 1] = m[n - 2]
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += ` C${pts[i][0] + h},${pts[i][1] + h * t[i]} ${pts[i + 1][0] - h},${pts[i + 1][1] - h * t[i + 1]} ${pts[i + 1][0]},${pts[i + 1][1]}`
  }
  return d
}

/** A round axis maximum and 4 steps. */
export function niceMax(v: number) {
  if (v <= 0) return 60
  const raw = v / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 3, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? raw
  return step * 4
}

const PAD = { l: 44, r: 12, t: 14, b: 26 }

export type DualRow = { label: string; full: string; cur: number | null; prev: number }

/** Two smooth lines (this period solid accent, last period dashed) with a hover marker and two chips. */
export function DualLineChart({
  rows,
  height = 240,
  fmt,
  curName,
  prevName,
  summary,
}: {
  rows: DualRow[]
  height?: number
  fmt: (v: number) => string
  curName: string
  prevName: string
  summary: string
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const reduce = useReducedMotion()
  const clip = useId().replace(/:/g, '')
  const max = niceMax(Math.max(0, ...rows.map((r) => Math.max(r.cur ?? 0, r.prev))))
  const empty = rows.every((r) => !r.cur && !r.prev)
  const iw = Math.max(0, w - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const x = (i: number) => PAD.l + (rows.length > 1 ? (i / (rows.length - 1)) * iw : iw / 2)
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  const curPts = rows.flatMap((r, i): [number, number][] => (r.cur === null ? [] : [[x(i), y(r.cur)]]))
  const prevPts = rows.map((r, i): [number, number] => [x(i), y(r.prev)])
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k)

  const pick = (clientX: number, el: Element) => {
    const bx = clientX - el.getBoundingClientRect().left
    const i = Math.round(((bx - PAD.l) / Math.max(1, iw)) * (rows.length - 1))
    setHover(Math.max(0, Math.min(rows.length - 1, i)))
  }
  const h = hover !== null ? rows[hover] : null
  const cy = h && h.cur !== null ? y(h.cur) : null
  const py = h ? y(h.prev) : null
  const tooClose = cy !== null && py !== null && Math.abs(cy - py) < 28

  return (
    <div ref={ref} className="relative" style={{ height }}>
      <p className="sr-only">{summary}</p>
      {w > 0 && (
        <svg width={w} height={height} className="block overflow-visible" aria-hidden>
          <defs>
            <clipPath id={clip}>
              <motion.rect x={0} y={0} width={w} height={height} initial={{ scaleX: reduce ? 1 : 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} style={{ originX: 0 }} />
            </clipPath>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.05)" />
              <text x={PAD.l - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[11px]">{fmt(t)}</text>
            </g>
          ))}
          {rows.map((r, i) =>
            i % Math.max(1, Math.ceil((rows.length * 44) / Math.max(1, iw))) === 0 ? (
              <text key={i} x={x(i)} y={height - 6} textAnchor="middle" className="fill-muted font-mono text-[11px]">{r.label}</text>
            ) : null,
          )}
          <g clipPath={`url(#${clip})`}>
            <path d={monotonePath(prevPts)} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={1.5} strokeDasharray="4 4" />
            <path d={monotonePath(curPts)} fill="none" stroke="rgb(var(--accent-rgb))" strokeWidth={2.25} strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.45))' }} />
          </g>
          {h && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
              <circle cx={x(hover)} cy={py!} r={3.5} fill="#f2f0ea" />
              {cy !== null && <circle cx={x(hover)} cy={cy} r={5} fill="rgb(var(--accent-rgb))" stroke="#000" strokeWidth={2} />}
            </g>
          )}
          <rect
            x={PAD.l}
            y={0}
            width={iw}
            height={height}
            fill="transparent"
            onMouseMove={(e) => pick(e.clientX, e.currentTarget.ownerSVGElement!)}
            onTouchStart={(e) => pick(e.touches[0].clientX, e.currentTarget.ownerSVGElement!)}
            onTouchMove={(e) => pick(e.touches[0].clientX, e.currentTarget.ownerSVGElement!)}
            onMouseLeave={() => setHover(null)}
          />
        </svg>
      )}
      {empty && w > 0 && <p className="pointer-events-none absolute inset-x-0 top-[42%] text-center text-[13px] text-muted">No activity yet</p>}
      <AnimatePresence>
        {h && hover !== null && (
          <motion.div key="chips" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={{ duration: 0.15 }} className="pointer-events-none absolute inset-0">
            <p className="absolute top-0 -translate-x-1/2 -translate-y-full whitespace-nowrap pb-1 font-mono text-[10.5px] text-muted" style={{ left: x(hover) }}>{h.full}</p>
            {cy !== null && (
              <Chip x={x(hover)} y={tooClose ? Math.min(cy, py!) : cy} w={w} accent>
                {curName} {fmt(h.cur!)}
              </Chip>
            )}
            <Chip x={x(hover)} y={tooClose ? Math.max(cy!, py!) + 34 : py!} w={w}>
              {prevName} {fmt(h.prev)}
            </Chip>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Chip({ x, y, w, accent, children }: { x: number; y: number; w: number; accent?: boolean; children: ReactNode }) {
  const left = Math.max(60, Math.min(w - 60, x))
  return (
    <span
      className={`absolute -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium tnum shadow-[0_6px_16px_-6px_rgba(0,0,0,0.9)] ${accent ? 'bg-accent text-black' : 'border border-white/10 bg-surface-3 text-text'}`}
      style={{ left, top: y }}
    >
      {children}
    </span>
  )
}

export type BarRow = { label: string; full: string; v: number }

/** Dense hairline bars rendered as one SVG path; hover highlights one bar with a floating tooltip card. */
export function HairlineBars({
  rows,
  height = 220,
  fmt,
  tooltip,
  summary,
}: {
  rows: BarRow[]
  height?: number
  fmt: (v: number) => string
  tooltip: (i: number) => ReactNode
  summary: string
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const reduce = useReducedMotion()
  const max = niceMax(Math.max(0, ...rows.map((r) => r.v)))
  const iw = Math.max(0, w - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const slot = rows.length ? iw / rows.length : 0
  const bw = slot >= 7 ? Math.min(10, slot * 0.45) : Math.max(1, slot - 1)
  const bx = (i: number) => PAD.l + i * slot + (slot - bw) / 2
  const bh = (v: number) => (v > 0 ? Math.max(2, (v / max) * ih) : 0)
  const base = PAD.t + ih
  const path = useMemo(() => rows.map((r, i) => (r.v > 0 ? `M${bx(i).toFixed(2)},${base}v${-bh(r.v).toFixed(2)}h${bw.toFixed(2)}v${bh(r.v).toFixed(2)}z` : '')).join(''), [rows, w, max]) // eslint-disable-line react-hooks/exhaustive-deps
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k)
  const every = Math.max(1, Math.ceil(rows.length / 7))
  const empty = rows.every((r) => !r.v)

  const pick = (clientX: number, el: Element) => {
    const x = clientX - el.getBoundingClientRect().left - PAD.l
    setHover(Math.max(0, Math.min(rows.length - 1, Math.floor(x / Math.max(1, slot)))))
  }
  const hv = hover !== null ? rows[hover] : null

  return (
    <div ref={ref} className="relative" style={{ height }}>
      <p className="sr-only">{summary}</p>
      {w > 0 && (
        <svg width={w} height={height} className="block overflow-visible" aria-hidden>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={w - PAD.r} y1={base - (t / max) * ih} y2={base - (t / max) * ih} stroke="rgba(255,255,255,0.05)" />
              <text x={PAD.l - 10} y={base - (t / max) * ih} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[11px]">{fmt(t)}</text>
            </g>
          ))}
          {rows.map((r, i) => (i % every === 0 ? <text key={i} x={bx(i) + bw / 2} y={height - 6} textAnchor="middle" className="fill-muted font-mono text-[11px]">{r.label}</text> : null))}
          <motion.g initial={{ scaleY: reduce ? 1 : 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} style={{ originY: 1 }}>
            <path d={path} fill={hover === null ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.18)'} />
          </motion.g>
          {hv && hover !== null && (
            <g>
              <line x1={bx(hover) + bw / 2} x2={bx(hover) + bw / 2} y1={PAD.t} y2={base - bh(hv.v)} stroke="rgba(255,255,255,0.3)" />
              {hv.v > 0 && <rect x={bx(hover)} y={base - bh(hv.v)} width={bw} height={bh(hv.v)} fill="rgb(var(--accent-rgb))" style={{ filter: 'drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.6))' }} />}
            </g>
          )}
          <rect
            x={PAD.l}
            y={0}
            width={iw}
            height={height}
            fill="transparent"
            onMouseMove={(e) => pick(e.clientX, e.currentTarget.ownerSVGElement!)}
            onTouchStart={(e) => pick(e.touches[0].clientX, e.currentTarget.ownerSVGElement!)}
            onTouchMove={(e) => pick(e.touches[0].clientX, e.currentTarget.ownerSVGElement!)}
            onMouseLeave={() => setHover(null)}
          />
        </svg>
      )}
      {empty && w > 0 && <p className="pointer-events-none absolute inset-x-0 top-[42%] text-center text-[13px] text-muted">No activity yet</p>}
      <AnimatePresence>
        {hv && hover !== null && (
          <motion.div
            key="tip"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute top-0 -translate-x-1/2 -translate-y-[85%] whitespace-nowrap rounded-xl border border-white/10 bg-surface-3 px-3 py-2 shadow-[0_12px_24px_-10px_rgba(0,0,0,0.9)]"
            style={{ left: Math.max(80, Math.min(w - 80, bx(hover) + bw / 2)) }}
          >
            {tooltip(hover)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
