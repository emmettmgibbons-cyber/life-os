import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/cn'

type CardProps = HTMLAttributes<HTMLDivElement> & {
  /** Frosted glass for key cards; plain panel for everything else. */
  glass?: boolean
  hover?: boolean
  pad?: boolean
  children?: ReactNode
}

export function Card({ glass, hover, pad = true, className, children, ...rest }: CardProps) {
  return (
    <div {...rest} className={cn(glass ? 'glass' : 'panel', hover && glass && 'glass-hover', pad && 'p-6 sm:p-7', className)}>
      {children}
    </div>
  )
}

/** Small quiet heading used at the top of cards. */
export function CardTitle({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-h-7 items-center justify-between gap-4', className)}>
      <h2 className="text-[13px] font-normal text-text-2">{children}</h2>
      {right}
    </div>
  )
}
