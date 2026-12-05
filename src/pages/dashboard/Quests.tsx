import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { GlassCard } from '../../components'
import { useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { questsFor, SKILL_LABEL } from '../../lib/progress'
import { useStore } from '../../lib/store'
import { dayKey } from '../../lib/time'
import { SKILL_ICON } from './skillIcons'

const PARTICLES = 12

/** Radial particle burst + ring, transform/opacity only. */
function Burst() {
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10">
      <motion.span
        className="absolute -left-4 -top-4 size-8 rounded-full border-2 border-accent"
        initial={{ scale: 0.5, opacity: 0.9 }}
        animate={{ scale: 2.2, opacity: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      />
      {Array.from({ length: PARTICLES }, (_, i) => {
        const a = (i / PARTICLES) * Math.PI * 2 + (i % 2 ? 0.2 : 0)
        const d = i % 2 ? 30 : 42
        return (
          <motion.span
            key={i}
            className={cn('absolute rounded-full bg-accent', i % 3 === 0 ? '-left-[3px] -top-[3px] size-1.5' : '-left-[2px] -top-[2px] size-1')}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, scale: 0, opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />
        )
      })}
    </span>
  )
}

function useResetCountdown() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  const end = new Date(now)
  end.setHours(24, 0, 0, 0)
  const m = Math.max(0, Math.round((end.getTime() - now) / 60_000))
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

function history(items: { date: string; quest?: unknown }[]) {
  const counts = new Map<string, number>()
  for (const l of items) if (l.quest) counts.set(l.date, (counts.get(l.date) ?? 0) + 1)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    const key = dayKey(d)
    return { key, count: Math.min(3, counts.get(key) ?? 0), label: d.toLocaleDateString('en-US', { weekday: 'narrow' }), today: i === 6 }
  })
}

/** Today's 3 quests. Tick for bonus XP; untick to take it back. */
export function Quests({ className }: { className?: string }) {
  const { todayItems, items } = useStore()
  const actions = useActions()
  const today = dayKey(Date.now())
  const quests = useMemo(() => questsFor(today), [today])
  const doneLog = (id: string) => todayItems.find((l) => l.quest?.id === id)
  const [bursts, setBursts] = useState<Record<string, number>>({})
  const resets = useResetCountdown()

  const done = quests.filter((q) => doneLog(q.id))
  const earned = done.reduce((a, q) => a + q.bonus, 0)
  const all = done.length === quests.length

  const toggle = (id: string) => {
    const q = quests.find((x) => x.id === id)!
    const existing = doneLog(id)
    if (existing) return actions.reopenQuest(existing.id)
    actions.completeQuest(q)
    setBursts((b) => ({ ...b, [id]: Date.now() }))
  }

  return (
    <GlassCard
      title="Today’s quests"
      meta={<span className="font-mono text-[11.5px]"><span className="text-text">{done.length}/3</span> · <span className="text-accent">+{earned}xp</span></span>}
      padding="lg"
      tilt={2}
      className={cn('flex h-full flex-col', className)}
      bodyClassName="flex flex-1 flex-col"
    >
      <ul className="flex flex-col gap-2.5">
        {quests.map((q) => {
          const isDone = !!doneLog(q.id)
          const Icon = SKILL_ICON[q.skill]
          return (
            <li key={q.id}>
              <motion.button
                type="button"
                role="checkbox"
                aria-checked={isDone}
                onClick={() => toggle(q.id)}
                whileTap={{ scaleX: 1.02, scaleY: 0.94 }}
                transition={{ type: 'spring', stiffness: 600, damping: 20 }}
                className={cn(
                  'group/q relative flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-[background-color,border-color] duration-300',
                  isDone ? 'border-accent/30 bg-accent/[0.06]' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.04]',
                )}
              >
                {/* checkbox */}
                <span className="relative grid size-6 shrink-0 place-items-center">
                  <motion.span
                    className={cn('absolute inset-0 rounded-lg border-[1.5px] transition-colors', isDone ? 'border-accent bg-accent' : 'border-white/25 group-hover/q:border-white/50')}
                    animate={isDone ? { scale: [1, 1.25, 1] } : { scale: 1 }}
                    transition={{ duration: 0.35 }}
                  />
                  <AnimatePresence>
                    {isDone && (
                      <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="relative">
                        <Check className="size-4 text-black" strokeWidth={3} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <AnimatePresence>{bursts[q.id] && isDone && <Burst key={bursts[q.id]} />}</AnimatePresence>
                </span>

                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-[14px] transition-colors', isDone ? 'text-muted line-through decoration-accent/60' : 'text-text')}>{q.title}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted">
                    <Icon className="size-3" />
                    {SKILL_LABEL[q.skill]}
                  </span>
                </span>

                <span className={cn('relative shrink-0 rounded-lg px-2 py-1 font-mono text-[12px] font-medium', isDone ? 'text-accent' : 'bg-white/[0.04] text-text/80')}>
                  +{q.bonus} XP
                  <AnimatePresence>
                    {bursts[q.id] && isDone && (
                      <motion.span
                        key={bursts[q.id]}
                        className="absolute inset-x-0 -top-1 text-center font-mono text-[12px] font-semibold text-accent"
                        initial={{ y: 0, opacity: 1 }}
                        animate={{ y: -26, opacity: 0 }}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                      >
                        +{q.bonus}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </motion.button>
            </li>
          )
        })}
      </ul>

      {/* last 7 days of quest clears */}
      <div className="mt-auto pt-6">
        <p className="label !text-[9.5px]">// last 7 days</p>
        <div className="mt-3 grid grid-cols-7 gap-2">
          {history(items).map((d) => (
            <div key={d.key} className="group/day flex flex-col items-center gap-1.5" title={`${d.label}: ${d.count}/3 quests`}>
              <div className="flex w-full flex-col-reverse gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      'h-2 rounded-[3px] transition-colors duration-300',
                      i < d.count ? 'bg-accent/70 group-hover/day:bg-accent' : 'bg-white/[0.06] group-hover/day:bg-white/[0.1]',
                    )}
                  />
                ))}
              </div>
              <span className={cn('font-mono text-[10px]', d.today ? 'text-accent' : 'text-muted/70')}>{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-5">
        <div className="flex gap-1.5">
          {quests.map((q) => (
            <span key={q.id} className={cn('h-1 flex-1 rounded-full transition-colors duration-500', doneLog(q.id) ? 'bg-accent shadow-[0_0_8px_rgb(var(--accent-rgb)/0.6)]' : 'bg-white/[0.08]')} />
          ))}
        </div>
        <p className="mt-3 flex justify-between text-[12px] text-muted">
          <span>{all ? <span className="text-accent">All clear. Bonus banked.</span> : `${3 - done.length} left`}</span>
          <span>
            Resets in <span className="font-mono text-text/80">{resets}</span>
          </span>
        </p>
      </div>
    </GlassCard>
  )
}
