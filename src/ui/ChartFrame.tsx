import type { ReactNode } from 'react'
import { cn } from '../lib/cn'
import { Card, CardTitle } from './Card'
import { Quiet, Skeleton } from './controls'

/** Shared shell for every chart: title, controls, fixed-height plot, and its loading/empty states. */
export function ChartFrame({
  title,
  controls,
  summary,
  state = 'ready',
  emptyTitle = 'Nothing to chart yet',
  emptyHint,
  height = 300,
  glass,
  note,
  className,
  children,
}: {
  title: string
  controls?: ReactNode
  summary?: ReactNode
  state?: 'loading' | 'empty' | 'ready'
  emptyTitle?: string
  emptyHint?: string
  height?: number
  glass?: boolean
  note?: ReactNode
  className?: string
  children?: ReactNode
}) {
  return (
    <Card glass={glass} className={cn('flex flex-col', className)}>
      <CardTitle right={controls}>{title}</CardTitle>
      {summary && <div className="mt-3">{summary}</div>}
      <div className="relative mt-5" style={{ height }}>
        {state === 'loading' && <Skeleton className="absolute inset-0 !rounded-xl" />}
        {state === 'empty' && (
          <Quiet title={emptyTitle} className="absolute inset-0 py-0">
            {emptyHint}
          </Quiet>
        )}
        {state === 'ready' && children}
      </div>
      {note && <div className="mt-3 text-[12px] text-muted">{note}</div>}
    </Card>
  )
}
