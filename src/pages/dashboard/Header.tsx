import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Command, Flame, Moon, NotebookPen, Plus, X, type LucideIcon } from 'lucide-react'
import { useActions } from '../../lib/actions'
import { useStore } from '../../lib/store'
import { dayKey } from '../../lib/time'
import { typeIcon } from '../../lib/typeMeta'
import { useUI } from '../../lib/ui'
import { PillButton } from './kit'

export function Greeting() {
  const s = useStore()
  const { openPalette, navigate } = useUI()
  const h = new Date().getHours()
  const part = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  const today = s.todayItems.length
  return (
    <header className="flex flex-col gap-4 pt-1 2xl:flex-row 2xl:items-end 2xl:justify-between">
      <div className="min-w-0 2xl:shrink-0">
        <h1 className="font-serif text-[34px] font-medium leading-[1.1] !tracking-[-0.02em] text-text sm:text-[40px]">
          {part}, {s.settings.name}
        </h1>
        <p className="mt-1.5 text-[14px] text-muted">
          {today ? `${today} logged today` : 'Nothing logged today'}
          {s.streak ? ` · ${s.streak}-day streak` : ''}
        </p>
      </div>
      <div className="-mx-4 flex min-w-0 items-center gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 [scrollbar-width:none]">
        <PillButton variant="accent" icon={<Plus />} onClick={() => openPalette('log ')}>
          Log
        </PillButton>
        {s.rules.types.slice(0, 4).map((t) => {
          const Icon = typeIcon(t.id)
          return (
            <PillButton key={t.id} icon={<Icon />} onClick={() => openPalette(`log ${t.id} `)}>
              {t.label}
            </PillButton>
          )
        })}
        <PillButton icon={<Command />} onClick={() => openPalette()}>
          Command <kbd className="ml-0.5 font-mono text-[11px] text-muted">⌘K</kbd>
        </PillButton>
        <PillButton variant="white" className="ml-1" onClick={() => navigate('log')}>
          Open log
        </PillButton>
      </div>
    </header>
  )
}

type Notice = { id: string; icon: LucideIcon; text: string; cta: string; go: () => void }

/** One dismissible strip, only when something is worth saying. */
export function NoticeStrip() {
  const s = useStore()
  const actions = useActions()
  const { navigate, openPalette } = useUI()
  const today = dayKey(Date.now())
  const hour = new Date().getHours()

  let n: Notice | null = null
  if (!s.entries.length) n = { id: 'empty', icon: NotebookPen, text: 'No entries yet. Log your first session and every card fills in.', cta: 'Log your first session', go: () => navigate('log') }
  else if (!s.todayItems.length && s.streak > 0) n = { id: 'risk', icon: Flame, text: `Streak at risk: nothing logged today. ${s.streak} days on the line.`, cta: 'Log now', go: () => openPalette('log ') }
  else if ((hour >= 22 || hour < 5) && !s.settings.nightShift) n = { id: 'night', icon: Moon, text: 'It’s late. Night Shift warms the screen and drops the glare.', cta: 'Turn on', go: actions.toggleNightShift }
  const show = n && s.settings.dismissedNotice !== `${today}:${n.id}`

  return (
    <AnimatePresence initial={false}>
      {show && n && (
        <motion.div key={n.id} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} role="status">
          <div className="panel flex min-h-12 items-center gap-3 py-1.5 pl-4 pr-2 text-[13.5px]">
            <n.icon className="size-4 shrink-0 text-muted" />
            <p className="min-w-0 flex-1 text-text/85">{n.text}</p>
            <button type="button" onClick={n.go} className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium text-text transition-colors hover:bg-white/[0.06]">
              <span className="hidden sm:inline">{n.cta}</span>
              <span className="sm:hidden">Go</span>
              <ArrowUpRight className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Dismiss for today"
              onClick={() => s.setSettings({ dismissedNotice: `${today}:${n!.id}` })}
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
            >
              <X className="size-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
