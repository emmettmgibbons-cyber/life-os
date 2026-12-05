import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../lib/cn'

type ProgressBarProps = {
  value: number
  max?: number
  label?: string
  /** Show "value / max" on the right. */
  showValue?: boolean
  /** Custom right-hand text, overrides showValue. */
  valueText?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const H = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-3.5' }

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  valueText,
  size = 'md',
  className,
}: ProgressBarProps) {
  const reduce = useReducedMotion()
  const pct = Math.max(0, Math.min(1, max === 0 ? 0 : value / max))

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {(label || showValue || valueText) && (
        <div className="flex items-baseline justify-between gap-3 text-sm">
          {label && <span className="text-muted">{label}</span>}
          {(valueText || showValue) && (
            <span className="ml-auto font-mono text-xs tabular-nums text-text/80">
              {valueText ?? `${Math.round(value).toLocaleString()} / ${max.toLocaleString()}`}
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className={cn(
          'relative w-full overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-inset ring-white/[0.06]',
          H[size],
        )}
      >
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-accent"
          style={{ boxShadow: '0 0 12px rgb(var(--accent-rgb) / 0.55), 0 0 2px rgb(var(--accent-rgb) / 0.9)' }}
          initial={{ width: reduce ? `${pct * 100}%` : 0 }}
          animate={{ width: `${pct * 100}%` }}
          transition={{ type: 'spring', stiffness: 90, damping: 20, mass: 0.8 }}
        >
          {/* glossy top half */}
          <div className="absolute inset-x-0 top-0 h-1/2 rounded-full bg-white/25" />
        </motion.div>
      </div>
    </div>
  )
}
