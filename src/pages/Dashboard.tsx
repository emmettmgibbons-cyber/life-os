import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Command, Database, Dumbbell, Flame, Moon, Plus, Sparkles, X, type LucideIcon } from 'lucide-react'
import { Button } from '../components'
import { useActions } from '../lib/actions'
import { useStore } from '../lib/store'
import { dayKey, sessionId } from '../lib/time'
import { useUI } from '../lib/ui'
import { CommitsTable, QuickLog, WeeklyTarget } from './dashboard/Bottom'
import { HourChart, XpChart } from './dashboard/Charts'
import { Overview } from './dashboard/Overview'
import { Advisor, Breakdown, Recent } from './dashboard/Side'

type Notice = { id: string; icon: LucideIcon; text: string; cta: string; go: () => void }

/** One dismissible strip under the header (the "Upgrade your plan" banner). */
function NoticeBar() {
  const s = useStore()
  const actions = useActions()
  const { openPalette } = useUI()
  const today = dayKey(Date.now())
  const hour = new Date().getHours()

  let n: Notice | null = null
  if (!s.logs.length) n = { id: 'empty', icon: Database, text: 'No commits yet. Get to work, or load sample data to see the dashboard filled in.', cta: 'Load sample data', go: actions.loadSample }
  else if (!s.todayLogs.length && s.streak > 0) n = { id: 'risk', icon: Flame, text: `Streak at risk: ${s.streak}d. Nothing shipped today.`, cta: 'Ship it', go: () => openPalette('log ') }
  else if ((hour >= 22 || hour < 5) && !s.settings.nightShift) n = { id: 'night', icon: Moon, text: 'It’s late. Night Shift warms the screen and drops the glare.', cta: 'Enable', go: actions.toggleNightShift }

  const dismissed = n && s.settings.dismissedNotice === `${today}:${n.id}`

  return (
    <AnimatePresence initial={false}>
      {n && !dismissed && (
        <motion.div
          key={n.id}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-white/[0.07] bg-white/[0.03] py-2.5 pl-4 pr-2 text-[13px]">
            <n.icon className="size-4 shrink-0 text-accent" />
            <p className="min-w-0 flex-1 basis-[200px] text-text/85">{n.text}</p>
            <button type="button" onClick={n.go} className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-medium text-text transition-colors hover:bg-white/[0.06]">
              {n.cta} <ArrowUpRight className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => s.setSettings({ dismissedNotice: `${today}:${n!.id}` })}
              className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const PILLS: [string, number, LucideIcon][] = [
  ['workout', 45, Dumbbell],
  ['deep-work', 60, Sparkles],
  ['sales', 60, ArrowUpRight],
]

export function Dashboard() {
  const s = useStore()
  const actions = useActions()
  const { openPalette } = useUI()

  return (
    <div className="flex flex-col gap-4">
      {/* header: greeting + action pills */}
      <header className="flex flex-col gap-4 pt-1 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="label">
            // DASHBOARD <span className="text-white/20">·</span> SESSION {sessionId()}
          </p>
          <h1 className="mt-2 text-[1.9rem] font-semibold leading-tight tracking-[-0.035em] sm:text-[2.2rem]">Welcome back, {s.settings.name}!</h1>
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <Button variant="primary" icon={<Plus />} onClick={() => openPalette('log ')}>
            Ship it
          </Button>
          {PILLS.map(([k, m, Icon]) => (
            <Button key={k} icon={<Icon />} onClick={() => actions.log(k, m)} className="!rounded-full">
              {k} <span className="font-mono text-muted">{m}</span>
            </Button>
          ))}
          <Button variant="glass" icon={<Command />} onClick={() => openPalette()} className="!rounded-full">
            Command
          </Button>
        </div>
      </header>

      <NoticeBar />

      {/* main grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          <Overview />
          <XpChart />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          <Advisor />
          <Breakdown />
          <Recent />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <WeeklyTarget />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <QuickLog />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <CommitsTable />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <HourChart />
        </div>
      </div>
    </div>
  )
}
