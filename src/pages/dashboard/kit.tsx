import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import type { Item } from '../../lib/engine'
import { addDays } from '../../lib/time'

/** Solid charcoal panel: title top-left, one control top-right, 2px lift on hover. */
export function Card({
  title,
  meta,
  children,
  className,
  pad = true,
  ...rest
}: Omit<HTMLMotionProps<'section'>, 'title' | 'children'> & { title?: ReactNode; meta?: ReactNode; children?: ReactNode; pad?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      whileHover={reduce ? undefined : { y: -2 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      className={cn('panel panel-hover relative min-w-0', pad && 'p-[18px] sm:p-6', className)}
      {...rest}
    >
      {(title || meta) && (
        <header className="mb-4 flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {title && <h2 className="max-w-full shrink-0 truncate text-[15px] font-medium tracking-[-0.01em] text-text">{title}</h2>}
          {meta && <div className="flex shrink-0 items-center gap-2">{meta}</div>}
        </header>
      )}
      {children}
    </motion.section>
  )
}

type PillVariant = 'accent' | 'white' | 'outline' | 'ghost'
const PILL: Record<PillVariant, string> = {
  accent: 'bg-accent text-black font-semibold shadow-[0_0_18px_rgb(var(--accent-rgb)/0.25)] hover:brightness-110',
  white: 'bg-[#f2f0ea] text-black font-medium hover:bg-white',
  outline: 'border border-white/[0.1] text-text/90 hover:bg-surface-3 hover:text-text',
  ghost: 'text-muted hover:bg-white/[0.05] hover:text-text',
}

export function PillButton({
  variant = 'outline',
  size = 'md',
  icon,
  children,
  className,
  ...rest
}: Omit<HTMLMotionProps<'button'>, 'children'> & { variant?: PillVariant; size?: 'sm' | 'md'; icon?: ReactNode; children?: ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[13px] transition-[background-color,color,filter] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4',
        size === 'md' ? 'h-9 px-[14px]' : 'h-7 px-3 text-[12px] [&_svg]:size-3.5',
        PILL[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </motion.button>
  )
}

/** Accent text link with an arrow. */
export function TextLink({ children, onClick, className }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn('inline-flex items-center gap-1 text-[12.5px] font-medium text-text/80 transition-colors hover:text-accent', className)}>
      {children}
    </button>
  )
}

/** "—" plus a helper line (and an optional small action). */
export function EmptyValue({ hint, action, size = 'text-[30px]' }: { hint: string; action?: ReactNode; size?: string }) {
  return (
    <div>
      <p className={cn('font-semibold leading-none tracking-[-0.03em] text-text/40', size)} aria-label="No data">—</p>
      <p className="mt-2 text-[13px] text-muted">{hint}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/** 44px progress ring, 3px stroke. */
export function Ring({ value, size = 44, label }: { value: number; size?: number; label: string }) {
  const reduce = useReducedMotion()
  const r = (size - 3) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <span className="relative inline-grid shrink-0 place-items-center" title={label} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={3} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--accent-rgb))"
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - v) : c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: reduce ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
    </span>
  )
}

/** Width of an element, kept in sync with ResizeObserver. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Longest run of consecutive active days. */
export function bestStreak(days: Set<string>) {
  let best = 0
  for (const d of days) {
    if (days.has(addDays(d, -1))) continue
    let n = 1
    while (days.has(addDays(d, n))) n++
    best = Math.max(best, n)
  }
  return best
}

export const PASTELS = ['bg-tile-blue', 'bg-tile-coral', 'bg-tile-cream', 'bg-tile-sage']

/** Typical time of day for a set of items. */
export function partOfDay(items: Item[]) {
  if (!items.length) return null
  const hs = items.map((i) => new Date(i.ts).getHours()).sort((a, b) => a - b)
  const h = hs[Math.floor(hs.length / 2)]
  return h < 5 ? 'Late nights' : h < 12 ? 'Mornings' : h < 17 ? 'Afternoons' : h < 22 ? 'Evenings' : 'Late nights'
}
