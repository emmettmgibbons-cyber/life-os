import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { dayLabel, today } from '../../lib/format'
import type { Road } from '../../lib/road'
import type { Saved } from '../QuickAdd'

export type Say = (s: Saved) => void
export const DARK = 'h-12 rounded-full bg-ink px-5 text-[15px] font-medium text-paper transition-colors hover:bg-black disabled:opacity-45 disabled:hover:bg-ink'
export const LINK = 'min-h-11 text-left text-[14px] text-ink/75 underline underline-offset-4 hover:text-ink'
export const QUIET_LINK = 'min-h-11 text-left text-[13px] text-text-2 underline underline-offset-4 hover:text-text'
export const PAPER_FIELD = 'w-full resize-none rounded-[14px] border border-ink/25 bg-white/50 px-4 py-3 text-[16px] leading-relaxed text-ink outline-none placeholder:text-ink/65 focus:border-ink'
export const day = (d: string) => dayLabel(d, { month: 'short', day: 'numeric' })
export const longMonth = (key: string) => dayLabel(`${key}-01`, { month: 'long', year: 'numeric' })
export const shortMonth = (d: string) => dayLabel(d, { month: 'short', year: 'numeric' })
export const skillName = (r: Road, id: string) => r.skills.find((s) => s.id === id)?.name ?? (id === 'all' ? 'All six skills' : '')

/** Today here, and it turns over at midnight even with the app left open. */
export function useToday() {
  const [d, set] = useState(today)
  useEffect(() => {
    const tick = () => set(today())
    const t = window.setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return d
}

/** The cream card from Overview, with the edges of the ones under it. */
export function Paper({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label} className="min-w-0">
      {['#a79f90', '#ddd3c0'].map((c) => (
        <span key={c} aria-hidden className="-mb-6 block h-9 rounded-t-[22px] shadow-[0_-8px_18px_-10px_rgb(0_0_0/0.55)]" style={{ background: c }} />
      ))}
      <div className={cn('relative rounded-[22px] bg-paper p-5 text-ink shadow-[0_-10px_22px_-12px_rgb(0_0_0/0.6)] sm:p-7', className)}>{children}</div>
    </section>
  )
}

export function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header>
      <h1 className="text-balance text-[26px] leading-tight text-text">{title}</h1>
      {children && <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-text-2">{children}</p>}
    </header>
  )
}
