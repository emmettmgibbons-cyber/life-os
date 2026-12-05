import { motion } from 'framer-motion'
import {
  Briefcase,
  LayoutDashboard,
  NotebookPen,
  SquareTerminal,
  Swords,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Route } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'

export const NAV: { id: Route; label: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'log', label: 'Log', icon: NotebookPen },
  { id: 'quests', label: 'Quests', icon: Swords },
  { id: 'terminal', label: 'Terminal', icon: SquareTerminal },
  { id: 'portfolio', label: 'Portfolio', icon: Briefcase },
  { id: 'finances', label: 'Finances', icon: Wallet },
]

type SidebarProps = {
  active: Route
  onNavigate: (r: Route) => void
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32 }

export function Logo() {
  return (
    <span className="grid size-5 place-items-center rounded-md border border-white/10 bg-white/[0.04]">
      <span className="size-2.5 rounded-full border-2 border-accent shadow-[0_0_8px_rgb(var(--accent-rgb)/0.7)]" />
    </span>
  )
}

/** Desktop: vertical icon rail on the left. Mobile (<md): bottom tab bar. */
export function Sidebar({ active, onNavigate }: SidebarProps) {
  return (
    <>
      {/* ── Desktop rail ── */}
      <aside className="fixed bottom-0 left-0 top-10 z-40 hidden w-24 p-3 md:block">
        <nav
          aria-label="Primary"
          className="glass flex h-full flex-col items-center gap-2 !rounded-[28px] py-4"
        >
          <span aria-hidden className="mb-2 flex gap-1.5">
            <i className="size-2 rounded-full bg-white/[0.13]" />
            <i className="size-2 rounded-full bg-white/[0.13]" />
            <i className="size-2 rounded-full bg-white/[0.13]" />
          </span>
          <ul className="flex flex-col gap-1.5">
            {NAV.map(({ id, label, icon: Icon }) => {
              const isActive = id === active
              return (
                <li key={id} className="group relative">
                  <motion.button
                    type="button"
                    aria-label={label}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => onNavigate(id)}
                    whileTap={{ scaleX: 1.06, scaleY: 0.88 }}
                    transition={{ type: 'spring', stiffness: 600, damping: 18 }}
                    className={cn(
                      'relative grid size-12 place-items-center rounded-2xl transition-colors duration-200',
                      isActive ? 'text-accent' : 'text-muted hover:bg-white/[0.05] hover:text-text',
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="rail-active"
                        transition={SPRING}
                        className="absolute inset-0 rounded-2xl border border-accent/25 bg-accent/10 shadow-[0_0_24px_-4px_rgb(var(--accent-rgb)/0.45)]"
                      />
                    )}
                    {isActive && (
                      <motion.span
                        layoutId="rail-pip"
                        transition={SPRING}
                        className="absolute -left-3 h-6 w-1 rounded-full bg-accent shadow-[0_0_10px_rgb(var(--accent-rgb)/0.9)]"
                      />
                    )}
                    <Icon className="relative size-5" strokeWidth={isActive ? 2.2 : 1.8} />
                  </motion.button>
                  {/* tooltip */}
                  <span className="pointer-events-none absolute left-full top-1/2 ml-4 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-surface-2/90 px-2.5 py-1 text-xs text-text opacity-0 backdrop-blur-xl transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100">
                    {label}
                  </span>
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>

      {/* ── Mobile tab bar ── */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
      >
        <ul className="glass-bar mx-auto flex max-w-md items-center justify-between rounded-[26px] border border-white/[0.08] px-2 py-2">
          {NAV.map(({ id, label, icon: Icon }) => {
            const isActive = id === active
            return (
              <li key={id} className="flex-1">
                <motion.button
                  type="button"
                  aria-label={label}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(id)}
                  whileTap={{ scaleX: 1.06, scaleY: 0.88 }}
                  transition={{ type: 'spring', stiffness: 600, damping: 18 }}
                  className={cn(
                    'relative flex w-full flex-col items-center gap-1 rounded-2xl py-2 transition-colors',
                    isActive ? 'text-accent' : 'text-muted',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="tab-active"
                      transition={SPRING}
                      className="absolute inset-0 rounded-2xl bg-accent/10 shadow-[0_0_20px_-6px_rgb(var(--accent-rgb)/0.5)]"
                    />
                  )}
                  <Icon className="relative size-5" strokeWidth={isActive ? 2.2 : 1.8} />
                  <span className="relative text-[10px] font-medium tracking-wide">{label}</span>
                </motion.button>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
