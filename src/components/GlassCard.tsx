import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import type { HTMLMotionProps } from 'framer-motion'
import type { PointerEvent, ReactNode } from 'react'
import { cn } from '../lib/cn'

type GlassCardProps = Omit<HTMLMotionProps<'div'>, 'children'> & {
  children?: ReactNode
  /** Max tilt in degrees toward the cursor. 0 disables tilt. */
  tilt?: number
  /** Lift on hover in px. */
  lift?: number
  /** Inner padding preset. */
  padding?: 'none' | 'sm' | 'md' | 'lg'
  /** Disable hover lift/tilt/glow (e.g. for large containers). */
  static?: boolean
  /** Panel heading (top-left). */
  title?: ReactNode
  /** Top-right of the header: a link, select or segmented control. */
  meta?: ReactNode
  bodyClassName?: string
}

const PAD = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-5 sm:p-6' }
const HEAD_PAD = { none: 'px-5 pt-4', sm: 'px-4 pt-4', md: 'px-5 pt-5', lg: 'px-5 pt-5 sm:px-6' }
const SPRING = { stiffness: 260, damping: 22, mass: 0.6 }

export function GlassCard({
  children,
  className,
  tilt = 3,
  lift = 3,
  padding = 'md',
  static: isStatic = false,
  title,
  meta,
  bodyClassName,
  onPointerMove,
  onPointerLeave,
  ...rest
}: GlassCardProps) {
  const reduce = useReducedMotion()
  const interactive = !isStatic && !reduce

  // pointer position normalised to -0.5 … 0.5
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [tilt, -tilt]), SPRING)
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-tilt, tilt]), SPRING)

  // a soft sheen that follows the cursor
  const sheenX = useTransform(px, [-0.5, 0.5], ['0%', '100%'])
  const sheenY = useTransform(py, [-0.5, 0.5], ['0%', '100%'])
  const sheen = useTransform(
    [sheenX, sheenY],
    ([x, y]) => `radial-gradient(420px circle at ${x} ${y}, rgba(255,255,255,0.06), transparent 45%)`,
  )

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e)
    if (!interactive || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width - 0.5)
    py.set((e.clientY - r.top) / r.height - 0.5)
  }
  const handleLeave = (e: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(e)
    px.set(0)
    py.set(0)
  }

  return (
    <motion.div
      {...rest}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      whileHover={interactive ? { y: -lift } : undefined}
      transition={{ type: 'spring', ...SPRING }}
      style={{
        rotateX: interactive ? rotateX : 0,
        rotateY: interactive ? rotateY : 0,
        transformPerspective: 900,
        ...rest.style,
      }}
      className={cn('glass group', !isStatic && 'glass-hover', className)}
    >
      {interactive && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          style={{ background: sheen }}
        />
      )}
      {(title !== undefined || meta !== undefined) && (
        <div className={cn('relative flex min-h-8 flex-wrap items-center gap-x-3 gap-y-2', HEAD_PAD[padding])}>
          {title !== undefined && <h3 className="min-w-0 truncate text-[14px] font-medium tracking-[-0.01em] text-text">{title}</h3>}
          {meta !== undefined && <div className="ml-auto flex shrink-0 items-center text-xs text-muted">{meta}</div>}
        </div>
      )}
      <div className={cn('relative', PAD[padding], (title !== undefined || meta !== undefined) && '!pt-3', bodyClassName)}>{children}</div>
    </motion.div>
  )
}
