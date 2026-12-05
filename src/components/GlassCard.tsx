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
  /** Window title shown in the title bar (mono, uppercase). Implies window chrome. */
  title?: ReactNode
  /** Right side of the title bar. */
  meta?: ReactNode
  /** Force window chrome (three dots + title bar) even without a title. */
  chrome?: boolean
  bodyClassName?: string
}

const PAD = { none: '', sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' }
const SPRING = { stiffness: 260, damping: 22, mass: 0.6 }

export function GlassCard({
  children,
  className,
  tilt = 6,
  lift = 4,
  padding = 'md',
  static: isStatic = false,
  title,
  meta,
  chrome,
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
      {(chrome || title !== undefined || meta !== undefined) && (
        <div className="relative flex h-9 items-center gap-3 rounded-t-[inherit] border-b border-white/[0.05] bg-white/[0.015] px-4">
          <span aria-hidden className="flex shrink-0 gap-1.5">
            <i className="size-2 rounded-full bg-white/[0.13]" />
            <i className="size-2 rounded-full bg-white/[0.13]" />
            <i className="size-2 rounded-full bg-white/[0.13]" />
          </span>
          {title !== undefined && <span className="label truncate !text-muted/80">{title}</span>}
          {meta !== undefined && <span className="label ml-auto shrink-0 truncate">{meta}</span>}
        </div>
      )}
      <div className={cn('relative', PAD[padding], bodyClassName)}>{children}</div>
    </motion.div>
  )
}
