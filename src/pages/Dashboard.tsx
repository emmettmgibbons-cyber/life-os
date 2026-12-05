import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Command, Flame, NotebookPen, Moon, Plus, X, type LucideIcon } from 'lucide-react'
import { Button } from '../components'
import { useActions } from '../lib/actions'
import { useStore } from '../lib/store'
import { dayKey, sessionId } from '../lib/time'
import { useUI } from '../lib/ui'
import { useState } from 'react'
import type { Skill } from '../lib/progress'
import { Activity } from './dashboard/Activity'
import { PlayerCard } from './dashboard/PlayerCard'
import { Quests } from './dashboard/Quests'
import { Skills } from './dashboard/Skills'
import { StreakCard } from './dashboard/StreakCard'
import { WeeklyChart } from './dashboard/WeeklyChart'

type Notice = { id: string; icon: LucideIcon; text: string; cta: string; go: () => void }

/** One dismissible strip under the header (the "Upgrade your plan" banner). */
function NoticeBar() {
  const s = useStore()
  const actions = useActions()
  const { navigate } = useUI()
  const today = dayKey(Date.now())
  const hour = new Date().getHours()

  let n: Notice | null = null
  if (!s.entries.length) n = { id: 'empty', icon: NotebookPen, text: 'No commits yet. Get to work. Log your first session and every card here fills in.', cta: 'Open the log', go: () => navigate('log') }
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

export function Dashboard() {
  const s = useStore()
  const { openPalette, navigate } = useUI()
  // cross-card filters: a skill (from Skills) and a day (from the chart) narrow the activity feed
  const [skill, setSkill] = useState<Skill | null>(null)
  const [day, setDay] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label">
            // DASHBOARD <span className="text-white/20">·</span> SESSION {sessionId()}
          </p>
          <h1 className="mt-2 text-[1.9rem] font-semibold leading-tight tracking-[-0.035em] sm:text-[2.2rem]">Welcome back, {s.settings.name}.</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" icon={<Command />} onClick={() => openPalette()}>
            Command
          </Button>
          <Button variant="primary" icon={<Plus />} onClick={() => navigate('log')}>
            Ship it
          </Button>
        </div>
      </header>

      <NoticeBar />

      {/* bento grid */}
      <div className="grid grid-flow-row-dense grid-cols-1 gap-4 md:grid-cols-6 lg:grid-cols-12">
        <PlayerCard className="md:col-span-3 md:row-span-2 lg:col-span-4" />
        <StreakCard className="md:col-span-3 lg:col-span-3" />
        <Quests className="md:col-span-6 md:row-start-3 lg:col-span-5 lg:row-span-2 lg:row-start-auto" />
        <Skills selected={skill} onSelect={setSkill} className="md:col-span-3 lg:col-span-3" />
        <WeeklyChart skill={skill} day={day} onDay={setDay} className="md:col-span-6 lg:col-span-7" />
        <Activity skill={skill} day={day} onClearSkill={() => setSkill(null)} onClearDay={() => setDay(null)} className="md:col-span-6 lg:col-span-5" />
      </div>
    </div>
  )
}
