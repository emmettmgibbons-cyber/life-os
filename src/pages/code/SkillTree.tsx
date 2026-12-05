import { motion, useReducedMotion } from 'framer-motion'
import { Check, Lock, Minus, Plus, Scan } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import type { SkillNode, SkillStatus } from '../../lib/types'
import { Quiet } from '../../ui'

const W = 232
const H = 100
const GAP_X = 72
const GAP_Y = 18

type Placed = SkillNode & { x: number; y: number }

/** Tidy left-to-right tree: leaves stack downward, parents sit centred on their children. */
export function layout(nodes: SkillNode[]): { placed: Placed[]; width: number; height: number } {
  const ids = new Set(nodes.map((n) => n.id))
  const kids = (p: string | null) => nodes.filter((n) => (p === null ? !n.parent_id || !ids.has(n.parent_id) : n.parent_id === p)).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
  const placed: Placed[] = []
  let cursor = 0
  let maxDepth = 0
  const place = (n: SkillNode, depth: number): number => {
    maxDepth = Math.max(maxDepth, depth)
    const c = kids(n.id)
    let y: number
    if (!c.length) {
      y = cursor
      cursor += H + GAP_Y
    } else {
      const ys = c.map((k) => place(k, depth + 1))
      y = (ys[0] + ys[ys.length - 1]) / 2
    }
    placed.push({ ...n, x: depth * (W + GAP_X), y })
    return y
  }
  for (const r of kids(null)) {
    place(r, 0)
    cursor += GAP_Y
  }
  return { placed, width: (maxDepth + 1) * W + maxDepth * GAP_X, height: Math.max(H, cursor - GAP_Y * 2) }
}

const STATUS: Record<SkillStatus, string> = { locked: 'Locked', in_progress: 'In progress', done: 'Done' }

function StatusMark({ status }: { status: SkillStatus }) {
  return (
    <span className={cn('flex items-center gap-1.5 text-[11px]', status === 'locked' ? 'text-muted' : status === 'done' ? 'text-text-2' : 'text-accent')}>
      {status === 'locked' ? <Lock aria-hidden size={11} strokeWidth={1.5} /> : status === 'done' ? <Check aria-hidden size={12} strokeWidth={1.75} /> : <span aria-hidden className="size-[6px] rounded-full bg-accent" />}
      {STATUS[status]}
    </span>
  )
}

type View = { x: number; y: number; k: number }
const clampK = (k: number) => Math.min(2, Math.max(0.3, k))

/** Branching map of skills. Drag to pan, scroll or pinch to zoom. Edited through the assistant. */
export function SkillTree({ nodes }: { nodes: SkillNode[] }) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const { placed, width, height } = useMemo(() => layout(nodes), [nodes])
  const byId = useMemo(() => new Map(placed.map((p) => [p.id, p])), [placed])
  const [view, setView] = useState<View>({ x: 40, y: 40, k: 1 })
  const [ready, setReady] = useState(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<number | null>(null)

  const fit = useCallback(() => {
    const el = box.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const k = clampK(Math.min((r.width - 80) / width, (r.height - 80) / height, 1))
    setView({ k, x: (r.width - width * k) / 2, y: (r.height - height * k) / 2 })
    setReady(true)
  }, [width, height])

  // Fit when the page opens and whenever the shape of the tree changes.
  useEffect(() => {
    fit()
  }, [fit])

  const zoomAt = useCallback((cx: number, cy: number, factor: number) => {
    setView((v) => {
      const k = clampK(v.k * factor)
      const f = k / v.k
      return { k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f }
    })
  }, [])

  // wheel must be a non-passive listener to stop the page scrolling under the map
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)))
      else setView((v) => ({ ...v, x: v.x - e.deltaX }))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    pinch.current = null
  }
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    if (pts.length === 1) setView((v) => ({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }))
    else if (pts.length === 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const r = box.current!.getBoundingClientRect()
      if (pinch.current) zoomAt((pts[0].x + pts[1].x) / 2 - r.left, (pts[0].y + pts[1].y) / 2 - r.top, d / pinch.current)
      pinch.current = d
    }
  }
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    pinch.current = null
  }
  const onKey = (e: React.KeyboardEvent) => {
    const step = 60
    if (e.key === 'ArrowLeft') setView((v) => ({ ...v, x: v.x + step }))
    else if (e.key === 'ArrowRight') setView((v) => ({ ...v, x: v.x - step }))
    else if (e.key === 'ArrowUp') setView((v) => ({ ...v, y: v.y + step }))
    else if (e.key === 'ArrowDown') setView((v) => ({ ...v, y: v.y - step }))
    else if (e.key === '+' || e.key === '=') centerZoom(1.2)
    else if (e.key === '-') centerZoom(1 / 1.2)
    else if (e.key === '0') fit()
    else return
    e.preventDefault()
  }
  const centerZoom = (f: number) => {
    const r = box.current?.getBoundingClientRect()
    if (r) zoomAt(r.width / 2, r.height / 2, f)
  }

  if (!nodes.length) return <Quiet title="No skills yet" className="h-full">Ask the assistant to start a branch, for example “add a branch for public speaking”.</Quiet>

  const count = (s: SkillStatus) => nodes.filter((n) => n.status === s).length
  const ctl = 'grid size-8 place-items-center text-text-2 transition-colors hover:bg-white/[0.06] hover:text-text'

  return (
    <div className="relative h-full overflow-hidden">
      <div
        ref={box}
        tabIndex={0}
        role="application"
        aria-label="Skill tree map. Drag to move, scroll to zoom, arrow keys to pan, 0 to fit."
        className="absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing"
        style={{ backgroundImage: 'radial-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px)', backgroundSize: `${24 * view.k}px ${24 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, width, height, opacity: ready ? 1 : 0 }}>
          <svg width={width} height={height} className="pointer-events-none absolute left-0 top-0 overflow-visible" aria-hidden>
            {placed.map((n) => {
              const p = n.parent_id ? byId.get(n.parent_id) : undefined
              if (!p) return null
              const x1 = p.x + W
              const y1 = p.y + H / 2
              const x2 = n.x
              const y2 = n.y + H / 2
              const mx = (x1 + x2) / 2
              return (
                <motion.path
                  key={n.id}
                  d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
                  fill="none"
                  stroke={n.status === 'locked' ? 'rgb(255 255 255 / 0.1)' : 'rgb(255 199 153 / 0.45)'}
                  strokeWidth={1.25}
                  initial={{ pathLength: reduce ? 1 : 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: reduce ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
              )
            })}
          </svg>
          <ul>
            {placed.map((n) => (
              <motion.li
                key={n.id}
                className={cn('absolute flex flex-col justify-between rounded-[14px] border px-4 py-3', n.parent_id ? 'border-line bg-surface-2' : 'border-line-2 bg-surface-3')}
                style={{ width: W, height: H }}
                initial={{ opacity: 0, left: n.x, top: n.y }}
                animate={{ opacity: n.status === 'locked' ? 0.72 : 1, left: n.x, top: n.y }}
                transition={{ duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] text-text">{n.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-[1.35] text-muted">{n.description}</p>
                </div>
                <StatusMark status={n.status} />
              </motion.li>
            ))}
          </ul>
        </div>
      </div>

      <p className="pointer-events-none absolute left-4 top-3 text-[12px] text-muted">
        {nodes.length} skill{nodes.length === 1 ? '' : 's'} · {count('in_progress')} in progress · {count('done')} done
      </p>
      <div className="glass-bar absolute bottom-4 right-4 flex overflow-hidden rounded-[10px] border border-line">
        <button type="button" className={ctl} aria-label="Zoom out" onClick={() => centerZoom(1 / 1.25)}>
          <Minus size={14} strokeWidth={1.5} />
        </button>
        <span className="num grid w-12 place-items-center border-x border-line text-[11px] text-muted" aria-live="off">
          {Math.round(view.k * 100)}%
        </span>
        <button type="button" className={ctl} aria-label="Zoom in" onClick={() => centerZoom(1.25)}>
          <Plus size={14} strokeWidth={1.5} />
        </button>
        <button type="button" className={cn(ctl, 'border-l border-line')} aria-label="Fit the whole tree" onClick={fit}>
          <Scan size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
