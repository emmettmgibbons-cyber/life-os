import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { go, hrefFor, useHashRoute, type Route } from '../hooks/useHashRoute'
import { SIDES, type Side } from '../lib/book'
import { cn } from '../lib/cn'
import { useBook } from '../lib/store'

/** One column, one thing after another. */
export const Column = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn('mx-auto flex w-full max-w-[560px] flex-col gap-5', className)}>{children}</div>
export const Title = ({ children }: { children: ReactNode }) => <h1 className="text-balance break-words text-[30px] leading-[1.15] tracking-[-0.025em] text-text">{children}</h1>

/** A plain list of places to go. */
export function Rows({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-line border-y border-line">
      {children}
    </ul>
  )
}
export function Row({ to, children, side }: { to: Route; children: ReactNode; side?: ReactNode }) {
  return (
    <li>
      <a href={hrefFor(to)} className="flex min-h-16 items-center gap-4 py-3 text-[19px] text-text transition-colors hover:text-white">
        <span className="min-w-0 flex-1 break-words">{children}</span>
        {side && <span className="shrink-0 text-[14px] text-text-2">{side}</span>}
        <ChevronRight aria-hidden size={18} strokeWidth={1.6} className="shrink-0 text-muted" />
      </a>
    </li>
  )
}

/** Cold calls or closing meetings. Only on the pages that differ between the two. */
export function SideSwitch() {
  const route = useHashRoute()
  const { side, setSide } = useBook()
  const pick = (s: Side) => {
    setSide(s)
    // the card that was opened may not be on that side
    if (route.page === 'cards' && route.id) go({ page: 'cards', id: 'all' })
  }
  return (
    <div role="group" aria-label="Cold calls or closing meetings" className="grid grid-cols-2 rounded-full bg-white/[0.06] p-1">
      {SIDES.map((s) => (
        <button key={s.value} type="button" aria-pressed={side === s.value} onClick={() => side !== s.value && pick(s.value)} className={cn('h-11 whitespace-nowrap rounded-full px-5 text-[14px] font-medium transition-colors', side !== s.value ? 'text-text-2 hover:text-text' : s.value === 'cold' ? 'bg-card-1 text-ink' : 'bg-card-2 text-ink')}>
          {s.label}
        </button>
      ))}
    </div>
  )
}
