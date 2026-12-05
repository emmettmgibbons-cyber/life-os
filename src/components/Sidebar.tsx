import { AnimatePresence, motion } from 'framer-motion'
import {
  Blocks,
  Briefcase,
  ChevronDown,
  ChevronsUpDown,
  ChevronsLeft,
  ChevronsRight,
  Command,
  LayoutDashboard,
  Moon,
  NotebookPen,
  Pencil,
  Settings,
  Search,
  Settings2,
  SquareTerminal,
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

export const NAV: { id: Route; label: string; icon: LucideIcon; group: 'Track' | 'Money' }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Track' },
  { id: 'log', label: 'Log', icon: NotebookPen, group: 'Track' },
  { id: 'terminal', label: 'Terminal', icon: SquareTerminal, group: 'Track' },
  { id: 'portfolio', label: 'Portfolio', icon: Briefcase, group: 'Money' },
  { id: 'finances', label: 'Finances', icon: Wallet, group: 'Money' },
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
  const xl = useMediaQuery('(min-width: 1280px)')
  return xl && !settings.sidebarCollapsed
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
          active ? 'text-white' : 'text-muted hover:bg-white/[0.04] hover:text-text',
        )}
      >
        {active && (
          <motion.span
            layoutId="rail-active"
            transition={SPRING}
            className="absolute inset-0 rounded-xl bg-surface-3"
          />
        )}
        <Icon className="relative size-[18px] shrink-0" strokeWidth={active ? 2.1 : 1.8} />
        {wide && <span className="relative truncate">{label}</span>}
        {wide && right && <span className="relative ml-auto">{right}</span>}
      </motion.button>
      <Tip show={!wide}>{label}</Tip>
    </li>
  )
}

function Section({ wide, children }: { wide: boolean; children: string }) {
  return wide ? (
    <p className="mb-1 mt-5 px-3 text-[12px] font-medium text-muted">{children}</p>
  ) : (
    <div className="mx-auto my-4 h-px w-6 bg-white/10" />
  )
}

function Profile({ wide }: { wide: boolean }) {
  const { settings, entries, streak } = useStore()
  const actions = useActions()
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState(false)
  const { navigate } = useUI()
  const [draft, setDraft] = useState(settings.name)
  const avatar = (
    <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 bg-surface-3 text-[13px] font-semibold text-text" title={settings.name}>
      {settings.name.slice(0, 1).toUpperCase()}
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
          {entries.length} entries · {streak}d streak
        </p>
      </div>
      {!editing && (
        <span className="relative">
          <button
            type="button"
            aria-label="Profile menu"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
            className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
          >
            <ChevronDown className={cn('size-4 transition-transform', menu && 'rotate-180')} />
          </button>
          <AnimatePresence>
            {menu && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="absolute bottom-9 right-0 z-50 w-40 rounded-xl border border-white/[0.09] bg-surface-3 p-1 shadow-[0_12px_24px_-8px_rgba(0,0,0,0.8)]"
              >
                <button type="button" onClick={() => (setMenu(false), setDraft(settings.name), setEditing(true))} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-text/90 hover:bg-white/[0.06]">
                  <Pencil className="size-3.5" /> Rename
                </button>
                <button type="button" onClick={() => (setMenu(false), navigate('settings'))} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-text/90 hover:bg-white/[0.06]">
                  <Settings className="size-3.5" /> Settings
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </span>
      )}
    </div>
  )
}

/** Desktop: labeled sidebar that collapses to an icon rail. Mobile (<md): bottom tab bar. */
export function Sidebar({ active, onNavigate }: SidebarProps) {
  const { settings, setSettings } = useStore()
  const actions = useActions()
  const { openPalette } = useUI()
  const lg = useMediaQuery('(min-width: 1280px)')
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
        <nav aria-label="Primary" className="flex h-full flex-col rounded-[20px] border border-white/[0.07] bg-surface-1 p-3">
          {/* workspace */}
          <div className={cn('flex items-center gap-2', !wide && 'flex-col')}>
            <button type="button" onClick={() => onNavigate('settings')} aria-label="Workspace" className={cn('flex min-w-0 flex-1 items-center gap-2.5 text-left', wide && 'rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2 transition-colors hover:border-white/[0.12]')}>
              <Logo size={wide ? 26 : 32} />
              {wide && (
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold leading-tight">Life OS</p>
                  <p className="truncate text-[11.5px] leading-tight text-muted">Personal</p>
                </div>
              )}
              {wide && <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-muted" />}
            </button>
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
            {(['Track', 'Money'] as const).map((g) => (
              <div key={g}>
                <Section wide={wide}>{g}</Section>
                <ul className="flex flex-col gap-0.5">
                  {NAV.filter((n) => n.group === g).map((n) => (
                    <Row key={n.id} icon={n.icon} label={n.label} wide={wide} active={n.id === active} onClick={() => onNavigate(n.id)} />
                  ))}
                </ul>
              </div>
            ))}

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
        <ul className="mx-auto flex max-w-md items-center justify-between rounded-[26px] border border-white/[0.08] bg-surface-1/95 px-2 py-2 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.9)]">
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
