import { animate, useMotionValue, useReducedMotion, useTransform, motion } from 'framer-motion'
import { useEffect } from 'react'
import { cn } from '../lib/cn'

type StatNumberProps = {
  value: number
  label?: string
  prefix?: string
  suffix?: string
  decimals?: number
  /** Use the accent colour (for XP, progress, active values). */
  accent?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Count-up duration in seconds. */
  duration?: number
  className?: string
}

const SIZE = {
  sm: 'text-lg',
  md: 'text-2xl',
  lg: 'text-4xl',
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
  className,
}: StatNumberProps) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(reduce ? value : 0)
  const fmt = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  const text = useTransform(mv, (v) => `${prefix}${fmt.format(v)}${suffix}`)

  useEffect(() => {
    if (reduce) {
      mv.set(value)
      return
    }
    const controls = animate(mv, value, { duration, ease: [0.22, 1, 0.36, 1] })
    return () => controls.stop()
  }, [value, duration, reduce, mv])

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {label && (
        <span className="text-xs font-medium uppercase tracking-[0.14em] text-muted">{label}</span>
      )}
      <motion.span
        className={cn(
          'font-mono font-semibold leading-none tabular-nums tracking-tight',
          SIZE[size],
          accent ? 'text-accent text-glow' : 'text-text',
        )}
      >
        {text}
      </motion.span>
    </div>
  )
}
