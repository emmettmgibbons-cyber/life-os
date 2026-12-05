import { motion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

/** Pill segmented control (Day / Week / Month / Year). */
export function Segmented<T extends string>({
  id,
  options,
  value,
  onChange,
}: {
  id: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div
      role="tablist"
      className="inline-flex rounded-full border border-white/[0.07] bg-white/[0.025] p-0.5"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
        e.preventDefault()
        const i = options.findIndex((o) => o.value === value)
        const n = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]
        onChange(n.value)
        const btns = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]')
        btns[options.indexOf(n)]?.focus()
      }}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className="relative rounded-full px-2.5 py-1 text-[12px] font-medium sm:px-3"
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                className="absolute inset-0 rounded-full border border-white/[0.09] bg-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              />
            )}
            <span className={cn('relative transition-colors', active ? 'text-text' : 'text-muted hover:text-text')}>{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Change pill: up = green, down = red, flat = gray, null = "new". */
export function Delta({ value, className }: { value: number | null; className?: string }) {
  const base = 'inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium tnum'
  if (value === 0) return <span className={cn(base, 'bg-white/[0.06] text-muted', className)}>0%</span>
  if (value === null) return <span className={cn(base, 'bg-white/[0.06] text-text/80', className)}>new</span>
  const up = value > 0
  return (
    <span className={cn(base, up ? 'bg-pos/[0.12] text-pos' : 'bg-neg/[0.12] text-neg', className)}>
      {up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
      {Math.abs(value)}%
    </span>
  )
}

export function initials(kind: string) {
  const parts = kind.split(/[-_\s]+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : kind.slice(0, 2)).toUpperCase()
}

/** Circle with initials, used for log kinds (the "contacts" of this app). */
export function Avatar({ label, size = 32, active, className }: { label: string; size?: number; active?: boolean; className?: string }) {
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      className={cn(
        'grid shrink-0 place-items-center rounded-full border font-mono font-semibold',
        active
          ? 'border-accent/60 bg-accent/[0.12] text-accent shadow-[0_0_0_3px_rgb(var(--accent-rgb)/0.12)]'
          : 'border-white/[0.09] bg-surface-3 text-text/80',
        className,
      )}
    >
      {initials(label)}
    </span>
  )
}

/** Progress drawn as a row of thin ticks. */
export function TickBar({ value, max, ticks = 64, className }: { value: number; max: number; ticks?: number; className?: string }) {
  const filled = Math.round(Math.min(1, max ? value / max : 0) * ticks)
  return (
    <div className={cn('flex h-7 items-stretch gap-[3px]', className)} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      {Array.from({ length: ticks }, (_, i) => (
        <span
          key={i}
          className={cn(
            'flex-1 rounded-full transition-colors duration-500',
            i < filled ? 'bg-accent shadow-[0_0_6px_rgb(var(--accent-rgb)/0.45)]' : 'bg-white/[0.08]',
          )}
          style={{ transitionDelay: `${i * 6}ms` }}
        />
      ))}
    </div>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={cn(
        'relative h-[18px] w-8 shrink-0 rounded-full border transition-colors duration-300',
        on ? 'border-accent/50 bg-accent/25' : 'border-white/10 bg-white/[0.06]',
      )}
    >
      <motion.span
        className={cn('absolute top-[2px] size-3 rounded-full', on ? 'bg-accent' : 'bg-muted')}
        animate={{ x: on ? 15 : 2 }}
        transition={{ type: 'spring', stiffness: 600, damping: 32 }}
      />
    </button>
  )
}

/** "See all →" style header link. */
export function HeadLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1 text-xs font-medium text-text/80 transition-colors hover:text-accent">
      {children}
    </button>
  )
}
