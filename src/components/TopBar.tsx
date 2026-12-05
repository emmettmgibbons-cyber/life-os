import { motion } from 'framer-motion'
import { Command, Moon, Search, Settings2, Sun, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useActions } from '../lib/actions'
import { useStore } from '../lib/store'
import { formatClock, sessionId } from '../lib/time'
import { useUI } from '../lib/ui'
import { cn } from '../lib/cn'
import { Logo } from './Sidebar'
import { Ticker } from './StatNumber'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="font-mono tabular-nums text-text/85">
      <span className="mr-2 hidden text-muted lg:inline">
        {now.toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short' }).toUpperCase()}
      </span>
      <span className="sm:hidden">{formatClock(now, false)}</span>
      <span className="hidden sm:inline">{formatClock(now)}</span>
    </span>
  )
}

/** Battery-style meter: today's minutes against the daily share of the monthly goal. */
function Energy({ minutes, goal }: { minutes: number; goal: number }) {
  const pct = Math.min(100, Math.round((minutes / Math.max(1, goal)) * 100))
  return (
    <div className="flex items-center gap-1.5" title={`Today: ${minutes} of ${goal} min (daily share of your monthly goal)`}>
      <span className="label hidden !text-[9.5px] lg:inline">TODAY</span>
      <span className="flex items-center">
        <span className="relative h-[11px] w-[22px] rounded-[3px] border border-white/30 p-[1.5px]">
          <motion.span
            className="block h-full rounded-[1.5px] bg-accent shadow-[0_0_6px_rgb(var(--accent-rgb)/0.7)]"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </span>
        <span className="ml-[1px] h-[5px] w-[2px] rounded-r-sm bg-white/30" />
      </span>
      <Ticker value={pct} format={(v) => `${Math.round(v)}%`} className="font-mono text-text/85" />
    </div>
  )
}

/** Hours logged this week, rendered like `uptime`. */
function Grind({ minutes }: { minutes: number }) {
  return (
    <div className="flex items-center gap-1.5" title="Hours logged this week">
      <span className="label !text-[9.5px]">
        <span className="hidden sm:inline">GRIND </span>▲
      </span>
      <span className="font-mono text-text/85">
        <span className="hidden text-muted sm:inline">up </span>
        <Ticker value={minutes} format={(v) => `${Math.floor(v / 60)}h ${String(Math.round(v % 60)).padStart(2, '0')}m`} />
      </span>
    </div>
  )
}

function BarButton({ label, onClick, children, className }: { label: string; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      whileTap={{ scaleX: 1.08, scaleY: 0.86 }}
      transition={{ type: 'spring', stiffness: 600, damping: 18 }}
      className={cn('grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text', className)}
    >
      {children}
    </motion.button>
  )
}

export function TopBar() {
  const { todayMinutes, weekMinutes, settings } = useStore()
  const actions = useActions()
  const { openPalette, navigate } = useUI()

  return (
    <header className="glass-bar fixed inset-x-0 top-0 z-50 flex h-10 items-center gap-3 px-3 text-[11.5px] sm:px-4">
      {/* left: app identity */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Logo />
        <span className="font-semibold tracking-[-0.01em] text-text">Life OS</span>
        <span className="label hidden !text-[9.5px] md:inline">SESSION {sessionId()}</span>
      </div>

      {/* center-left: palette trigger (desktop) */}
      <button
        type="button"
        onClick={() => openPalette()}
        className="absolute left-1/2 hidden h-7 w-[min(300px,20vw)] -translate-x-1/2 items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 text-muted transition-colors hover:border-white/[0.12] hover:text-text xl:flex"
      >
        <Search className="size-3" />
        <span>Search or log anything</span>
        <kbd className="ml-auto flex items-center gap-0.5 font-mono text-[10px] text-muted/80">
          {isMac ? <Command className="size-2.5" /> : 'Ctrl '}K
        </kbd>
      </button>

      {/* right: system tray */}
      <div className="ml-auto flex items-center gap-3 sm:gap-4">
        <Grind minutes={weekMinutes} />
        <Energy minutes={todayMinutes} goal={Math.round((settings.monthlyGoalHours * 60) / 30)} />
        <span className="flex items-center gap-1.5" title="Online">
          <span className="blink size-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--accent-rgb)/0.9)]" />
          <span className="label hidden !text-[9.5px] !text-text/80 sm:inline">ONLINE</span>
        </span>
        <Clock />
        <span className="-mr-1 flex items-center">
          <BarButton label="Command palette" onClick={() => openPalette()} className="xl:hidden">
            <Search className="size-3.5" />
          </BarButton>
          <BarButton label="Settings" onClick={() => navigate('settings')} className="md:hidden">
            <Settings2 className="size-3.5" />
          </BarButton>
          <BarButton label={settings.sound ? 'Mute sounds' : 'Unmute sounds'} onClick={actions.toggleSound} className="hidden sm:grid">
            {settings.sound ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
          </BarButton>
          <BarButton
            label={settings.nightShift ? 'Night Shift off' : 'Night Shift on'}
            onClick={actions.toggleNightShift}
            className={settings.nightShift ? 'text-accent' : undefined}
          >
            {settings.nightShift ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
          </BarButton>
        </span>
      </div>
    </header>
  )
}
