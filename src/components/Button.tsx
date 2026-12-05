import { motion, useReducedMotion } from 'framer-motion'
import type { HTMLMotionProps } from 'framer-motion'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type ButtonProps = Omit<HTMLMotionProps<'button'>, 'children'> & {
  variant?: 'primary' | 'glass' | 'ghost'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  icon?: ReactNode
  children?: ReactNode
}

const VARIANT = {
  primary:
    'bg-accent text-black font-semibold shadow-[0_0_0_1px_rgb(var(--accent-rgb)/0.4),0_8px_24px_-6px_rgb(var(--accent-rgb)/0.45),inset_0_1px_0_rgba(255,255,255,0.45)] hover:shadow-[0_0_0_1px_rgb(var(--accent-rgb)/0.6),0_10px_32px_-4px_rgb(var(--accent-rgb)/0.6),inset_0_1px_0_rgba(255,255,255,0.5)]',
  glass:
    'bg-white/[0.05] text-text border border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] hover:bg-white/[0.08] hover:border-white/[0.16]',
  ghost: 'text-muted hover:text-text hover:bg-white/[0.05]',
}

const SIZE = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-xl',
  md: 'h-10 px-4 text-sm gap-2 rounded-2xl',
  lg: 'h-12 px-6 text-base gap-2.5 rounded-2xl',
  icon: 'h-10 w-10 rounded-2xl',
}

export function Button({
  variant = 'glass',
  size = 'md',
  icon,
  children,
  className,
  disabled,
  ...rest
}: ButtonProps) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      {...rest}
      disabled={disabled}
      whileHover={disabled || reduce ? undefined : { y: -1 }}
      // squish: compress vertically, spread horizontally a touch
      whileTap={disabled || reduce ? undefined : { scaleX: 1.04, scaleY: 0.9 }}
      transition={{ type: 'spring', stiffness: 600, damping: 18, mass: 0.5 }}
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-[background-color,border-color,box-shadow,color] duration-200',
        'disabled:cursor-not-allowed disabled:opacity-40',
        VARIANT[variant],
        SIZE[size],
        className,
      )}
    >
      {icon && <span className="-ml-0.5 inline-flex shrink-0 [&>svg]:size-[1.15em]">{icon}</span>}
      {children}
    </motion.button>
  )
}
