import { AnimatePresence, motion } from 'framer-motion'
import {
  Blocks,
  Briefcase,
  ChevronsLeft,
  ChevronsRight,
  Command,
  LayoutDashboard,
  Moon,
  NotebookPen,
  Pencil,
  Search,
  Settings2,
  SquareTerminal,
  Swords,
  Volume2,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Route } from '../hooks/useHashRoute'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useActions } from '../lib/actions'
import { cn } from '../lib/cn'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui'
import { Toggle } from './ui'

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

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 34 }
export const SIDEBAR_WIDE = 248
export const SIDEBAR_NARROW = 84

export function Logo({ size = 20 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-md border border-white/10 bg-white/[0.04]"
    >
      <span className="size-[50%] rounded-full border-2 border-accent shadow-[0_0_8px_rgb(var(--accent-rgb)/0.7)]" />
    </span>
  )
}

/** True when the desktop sidebar shows labels. */
export function useSidebarWide() {
  const { settings } = useStore()
  const lg = useMediaQuery('(min-width: 1024px)')
  return lg && !settings.sidebarCollapsed
}

function Tip({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) return null
  return (
    <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-surface-2 px-2.5 py-1 text-xs text-text opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100">
      {children}
    </span>
  )
}

function Row({
  icon: Icon,
  label,
  active,
  wide,
  onClick,
  right,
}: {
  icon: LucideIcon
  label: string
  active?: boolean
  wide: boolean
  onClick?: () => void
  right?: ReactNode
}) {
  return (
    <li className="group relative">
      <motion.button
        type="button"
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        onClick={onClick}
        whileTap={{ scaleX: 1.03, scaleY: 0.92 }}
        transition={{ type: 'spring', stiffness: 600, damping: 20 }}
        className={cn(
          'relative flex h-10 w-full items-center gap-3 rounded-xl text-[13.5px] transition-colors duration-200',
          wide ? 'px-3' : 'justify-center',
          active ? 'text-text' : 'text-muted hover:bg-white/[0.04] hover:text-text',
        )}
      >
        {active && (
          <motion.span
            layoutId="rail-active"
            transition={SPRING}
            className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          />
        )}
        {active && (
          <motion.span
            layoutId="rail-pip"
            transition={SPRING}
            className="absolute -left-3 h-5 w-[3px] rounded-full bg-accent shadow-[0_0_10px_rgb(var(--accent-rgb)/0.9)]"
          />
        )}
        <Icon className={cn('relative size-[18px] shrink-0', active && 'text-accent')} strokeWidth={active ? 2.1 : 1.8} />
        {wide && <span className="relative truncate">{label}</span>}
        {wide && right && <span className="relative ml-auto">{right}</span>}
      </motion.button>
      <Tip show={!wide}>{label}</Tip>
    </li>
  )
}

function Section({ wide, children }: { wide: boolean; children: string }) {
  return wide ? (
    <p className="mb-1 mt-5 px-3 text-[11px] font-medium text-muted/80">{children}</p>
  ) : (
    <div className="mx-auto my-4 h-px w-6 bg-white/10" />
  )
}

function Profile({ wide }: { wide: boolean }) {
  const { settings, player, totalXp } = useStore()
  const level = player.level
  const actions = useActions()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(settings.name)
  const pct = (player.into / player.need) * 100

  const avatar = (
    <span
      className="relative grid size-9 shrink-0 place-items-center rounded-full font-semibold text-text"
      style={{ background: `conic-gradient(var(--color-accent) ${pct}%, rgba(255,255,255,0.08) 0)` }}
      title={`Level ${level}`}
    >
      <span className="grid size-[30px] place-items-center rounded-full bg-surface-2 text-[13px]">{settings.name.slice(0, 1).toUpperCase()}</span>
    </span>
  )

  if (!wide) return <div className="flex justify-center">{avatar}</div>

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-2.5">
      {avatar}
      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            autoFocus
            value={draft}
            maxLength={24}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              setEditing(false)
              if (draft.trim() && draft.trim() !== settings.name) actions.rename(draft)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') {
                setDraft(settings.name)
                setEditing(false)
              }
            }}
            className="w-full rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[13px] text-text focus:outline-none"
          />
        ) : (
          <p className="truncate text-[13px] font-medium text-text">{settings.name}</p>
        )}
        <p className="truncate font-mono text-[11px] text-muted">
          lvl {level} · {totalXp.toLocaleString('en-US')} xp
        </p>
      </div>
      {!editing && (
        <button
          type="button"
          aria-label="Edit name"
          onClick={() => {
            setDraft(settings.name)
            setEditing(true)
          }}
          className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
        >
          <Pencil className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/** Desktop: labeled sidebar that collapses to an icon rail. Mobile (<md): bottom tab bar. */
export function Sidebar({ active, onNavigate }: SidebarProps) {
  const { settings, setSettings } = useStore()
  const actions = useActions()
  const { openPalette } = useUI()
  const lg = useMediaQuery('(min-width: 1024px)')
  const wide = lg && !settings.sidebarCollapsed

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <motion.aside
        initial={false}
        animate={{ width: wide ? SIDEBAR_WIDE : SIDEBAR_NARROW }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="fixed bottom-0 left-0 top-10 z-40 hidden p-3 md:block"
      >
        <nav aria-label="Primary" className="glass flex h-full flex-col !rounded-[22px] p-3">
          {/* workspace */}
          <div className={cn('flex items-center gap-2', !wide && 'flex-col')}>
            <div className={cn('flex min-w-0 flex-1 items-center gap-2.5', wide && 'rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2')}>
              <Logo size={wide ? 26 : 32} />
              {wide && (
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold leading-tight">Life OS</p>
                  <p className="truncate text-[11px] leading-tight text-muted">Personal workspace</p>
                </div>
              )}
            </div>
            {lg && (
              <button
                type="button"
                aria-label={wide ? 'Collapse sidebar' : 'Expand sidebar'}
                onClick={() => setSettings({ sidebarCollapsed: !settings.sidebarCollapsed })}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
              >
                {wide ? <ChevronsLeft className="size-4" /> : <ChevronsRight className="size-4" />}
              </button>
            )}
          </div>

          {/* search */}
          <button
            type="button"
            onClick={() => openPalette()}
            aria-label="Search"
            className={cn(
              'group relative mt-3 flex h-10 items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] text-[13px] text-muted transition-colors hover:border-white/[0.12] hover:text-text',
              wide ? 'px-3' : 'justify-center',
            )}
          >
            <Search className="size-4 shrink-0" />
            {wide && (
              <>
                <span>Search</span>
                <kbd className="ml-auto flex items-center gap-0.5 rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10px]">
                  <Command className="size-2.5" />K
                </kbd>
              </>
            )}
            <Tip show={!wide}>Search ⌘K</Tip>
          </button>

          <div className="no-scrollbar -mx-1 flex-1 overflow-y-auto px-1">
            <Section wide={wide}>Menu</Section>
            <ul className="flex flex-col gap-0.5">
              {NAV.map((n) => (
                <Row key={n.id} icon={n.icon} label={n.label} wide={wide} active={n.id === active} onClick={() => onNavigate(n.id)} />
              ))}
            </ul>

            <Section wide={wide}>System</Section>
            <ul className="flex flex-col gap-0.5">
              <Row icon={Settings2} label="Settings" wide={wide} active={active === 'settings'} onClick={() => onNavigate('settings')} />
              <Row icon={Blocks} label="Design kit" wide={wide} active={active === 'kit'} onClick={() => onNavigate('kit')} />
              <Row
                icon={Moon}
                label="Night Shift"
                wide={wide}
                onClick={actions.toggleNightShift}
                right={<Toggle on={settings.nightShift} onChange={actions.toggleNightShift} label="Night Shift" />}
              />
              <Row
                icon={Volume2}
                label="Sound"
                wide={wide}
                onClick={actions.toggleSound}
                right={<Toggle on={settings.sound} onChange={actions.toggleSound} label="Sound" />}
              />
            </ul>
          </div>

          <div className="pt-3">
            <Profile wide={wide} />
          </div>
        </nav>
      </motion.aside>

      {/* ── Mobile tab bar ── */}
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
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
                  className={cn('relative flex w-full flex-col items-center gap-1 rounded-2xl py-2 transition-colors', isActive ? 'text-accent' : 'text-muted')}
                >
                  <AnimatePresence>
                    {isActive && (
                      <motion.span
                        layoutId="tab-active"
                        transition={SPRING}
                        className="absolute inset-0 rounded-2xl bg-accent/10 shadow-[0_0_20px_-6px_rgb(var(--accent-rgb)/0.5)]"
                      />
                    )}
                  </AnimatePresence>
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
