import { animate, useMotionValue, useReducedMotion, useTransform, motion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { cn } from '../lib/cn'

/** A number that counts to its value. */
export function CountUp({ value, format, duration = 0.9, className }: { value: number; format: (v: number) => string; duration?: number; className?: string }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(reduce ? value : 0)
  const text = useTransform(mv, format)
  useEffect(() => {
    if (reduce) return mv.set(value)
    const c = animate(mv, value, { duration, ease: [0.22, 1, 0.36, 1] })
    return () => c.stop()
  }, [value, duration, reduce, mv])
  return <motion.span className={cn('num', className)}>{text}</motion.span>
}

const SIZE = {
  hero: 'text-[44px] leading-none sm:text-[64px]',
  lg: 'text-[28px] leading-none sm:text-[32px]',
  md: 'text-[20px] leading-none',
}

/** Big confident number under a small quiet label. */
export function Stat({
  label,
  value,
  format,
  size = 'lg',
  children,
  className,
}: {
  label: string
  value: number | null
  format: (v: number) => string
  size?: keyof typeof SIZE
  /** Extra line under the number (a Delta, a note). */
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2.5', className)}>
      <span className="label">{label}</span>
      {value === null ? <span className={cn('num text-muted', SIZE[size])}>—</span> : <CountUp value={value} format={format} className={cn(size === 'hero' ? 'font-normal' : 'font-medium', 'text-text', SIZE[size])} />}
      {children}
    </div>
  )
}

/** Gain or loss. Green and red are used here and nowhere else. */
export function Delta({ value, text, className }: { value: number; text: string; className?: string }) {
  const up = value > 0
  const flat = value === 0 || !Number.isFinite(value)
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('num inline-flex items-center gap-0.5 whitespace-nowrap text-[13px]', flat ? 'text-text-2' : up ? 'text-pos' : 'text-neg', className)}>
      {!flat && <Icon aria-hidden size={14} strokeWidth={1.75} />}
      {text}
    </span>
  )
}
