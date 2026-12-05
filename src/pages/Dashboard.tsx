import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Command, Flame, NotebookPen, Moon, Plus, X, type LucideIcon } from 'lucide-react'
import { useActions } from '../lib/actions'
import { useStore } from '../lib/store'
import { dayKey } from '../lib/time'
import { typeIcon } from '../lib/typeMeta'
import { useUI } from '../lib/ui'
import { cn } from '../lib/cn'
import { TypeCards } from './dashboard/Cards'
import { GoalCard, QuickLog } from './dashboard/Goal'
import { Feed, Movement, RecentTable, TipCard, TypesList } from './dashboard/Lists'
import { Overview } from './dashboard/Overview'
import { Performance } from './dashboard/Performance'
import { TimeBars } from './dashboard/TimeBars'

type Notice = { id: string; icon: LucideIcon; text: string; cta: string; go: () => void }

/** One dismissible strip under the header (the "Upgrade your plan" banner). */
function NoticeBar() {
  const s = useStore()
  const actions = useActions()
  const { navigate } = useUI()
  const today = dayKey(Date.now())
  const hour = new Date().getHours()

  let n: Notice | null = null
  if (!s.entries.length) n = { id: 'empty', icon: NotebookPen, text: 'No entries yet. Log your first session and every card here fills in.', cta: 'Open the log', go: () => navigate('log') }
  else if (!s.todayItems.length && s.streak > 0) n = { id: 'risk', icon: Flame, text: `Streak at risk: ${s.streak}d. Nothing shipped today.`, cta: 'Ship it', go: () => navigate('log') }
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

/** Round icon button with a label underneath (Send / Request / Transfer ...). */
function Action({ icon: Icon, label, onClick, primary }: { icon: LucideIcon; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scaleX: 1.08, scaleY: 0.9 }}
      transition={{ type: 'spring', stiffness: 600, damping: 18 }}
      className="group flex w-[62px] shrink-0 flex-col items-center gap-1.5"
    >
      <span
        className={cn(
          'grid size-11 place-items-center rounded-full border transition-colors',
          primary
            ? 'border-accent/60 bg-accent text-bg shadow-[0_0_18px_rgb(var(--accent-rgb)/0.35)]'
            : 'border-white/[0.09] bg-white/[0.04] text-text/85 group-hover:border-white/20 group-hover:bg-white/[0.08] group-hover:text-text',
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="w-full truncate text-center text-[11.5px] text-muted transition-colors group-hover:text-text">{label}</span>
    </motion.button>
  )
}

export function Dashboard() {
  const s = useStore()
  const { openPalette, navigate } = useUI()
  const hour = new Date().getHours()
  const greet = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-4 pt-1 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[1.9rem] font-semibold leading-tight tracking-[-0.035em] sm:text-[2.2rem]">Welcome back, {s.settings.name}!</h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {greet}. {s.todayItems.length ? `${s.todayItems.length} logged today` : 'Nothing logged today yet'}
            {s.streak ? ` · ${s.streak}d streak` : ''}.
          </p>
        </div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          <Action icon={Plus} label="Log" primary onClick={() => navigate('log')} />
          {s.rules.types.slice(0, 4).map((t) => (
            <Action key={t.id} icon={typeIcon(t.id)} label={t.label} onClick={() => openPalette(`log ${t.id} `)} />
          ))}
          <Action icon={Command} label="Command" onClick={() => openPalette()} />
        </div>
      </header>

      <NoticeBar />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-6 lg:grid-cols-12">
        <TypeCards className="md:col-span-3 lg:col-span-4" />
        <Overview className="md:col-span-6 md:row-start-2 lg:col-span-8 lg:row-start-auto" />
        <GoalCard className="md:col-span-3 md:row-start-1 md:col-start-4 lg:col-span-4 lg:row-start-auto lg:col-start-auto" />
        <Performance className="md:col-span-6 lg:col-span-8 lg:row-span-1" />
        <div className="flex flex-col gap-4 md:col-span-6 md:grid md:grid-cols-2 lg:col-span-4 lg:flex">
          <QuickLog />
          <TipCard className="flex-1" />
        </div>
        <TimeBars className="md:col-span-6 lg:col-span-8" />
        <div className="flex flex-col gap-4 md:col-span-6 lg:col-span-8">
          <RecentTable />
          <Movement />
        </div>
        <div className="flex flex-col gap-4 md:col-span-6 lg:col-span-4">
          <TypesList />
          <Feed />
        </div>
      </div>
    </div>
  )
}
