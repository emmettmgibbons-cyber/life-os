import type { ReactNode } from 'react'
import { useStore, VERSION_PREFIX } from '../lib/store'
import { sessionId } from '../lib/time'

type PageHeaderProps = {
  /** e.g. "DASHBOARD" → rendered as "// DASHBOARD · SESSION 0339" */
  eyebrow: string
  title: ReactNode
  sub?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, sub, actions }: PageHeaderProps) {
  const { build } = useStore()
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="label">
          // {eyebrow} <span className="text-white/20">·</span> SESSION {sessionId()}
          {/* the corner build stamp is desktop-only; show it inline on mobile */}
          <span className="md:hidden">
            {' '}
            <span className="text-white/20">·</span> BUILD {VERSION_PREFIX}
            {build}
          </span>
        </p>
        <h1 className="mt-2.5 text-[2rem] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[2.75rem]">{title}</h1>
        {sub && <p className="mt-2.5 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  )
}
