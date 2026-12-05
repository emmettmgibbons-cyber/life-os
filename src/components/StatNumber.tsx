import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../lib/cn'

type TickerProps = {
  value: number
  format?: (v: number) => string
  duration?: number
  className?: string
}

/** Text that rolls to its new value like a live ticker. */
export function Ticker({ value, format = (v) => Math.round(v).toLocaleString('en-US'), duration = 0.9, className }: TickerProps) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(reduce ? value : 0)
  const text = useTransform(mv, format)

  useEffect(() => {
    if (reduce) return mv.set(value)
    const c = animate(mv, value, { duration, ease: [0.22, 1, 0.36, 1] })
    return () => c.stop()
  }, [value, duration, reduce, mv])

  return <motion.span className={cn('tabular-nums', className)}>{text}</motion.span>
}

type StatNumberProps = {
  value: number
  label?: string
  prefix?: string
  suffix?: string
  decimals?: number
  /** Use the accent colour (for XP, progress, active values). */
  accent?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
  duration?: number
  /** Flash a "▲ +n" delta when the value goes up. */
  showDelta?: boolean
  className?: string
}

const SIZE = {
  sm: 'text-lg',
  md: 'text-2xl sm:text-3xl',
  lg: 'text-3xl sm:text-4xl',
  xl: 'text-5xl sm:text-6xl',
}

export function StatNumber({
  value,
  label,
  prefix = '',
  suffix = '',
  decimals = 0,
  accent = false,
  size = 'lg',
  duration = 1.1,
  showDelta = true,
  className,
}: StatNumberProps) {
  const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

  // delta flash on increase
  const prev = useRef(value)
  const [delta, setDelta] = useState<{ id: number; d: number } | null>(null)
  useEffect(() => {
    const d = value - prev.current
    prev.current = value
    if (!showDelta || d <= 0) return
    setDelta({ id: Date.now(), d })
    const t = setTimeout(() => setDelta(null), 1600)
    return () => clearTimeout(t)
  }, [value, showDelta])

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <span className="label">{label}</span>}
      <div className="flex items-baseline gap-2">
        <Ticker
          value={value}
          duration={duration}
          format={(v) => `${prefix}${fmt.format(v)}${suffix}`}
          className={cn(
            'font-mono font-semibold leading-none tracking-tight',
            SIZE[size],
            accent ? 'text-accent text-glow' : 'text-text',
          )}
        />
        <AnimatePresence>
          {delta && (
            <motion.span
              key={delta.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="font-mono text-[11px] font-medium text-accent"
            >
              ▲ +{fmt.format(delta.d)}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
