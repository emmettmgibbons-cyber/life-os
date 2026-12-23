import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Snowflake } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { go, hrefFor } from '../hooks/useHashRoute'
import { useStreak } from '../hooks/useStreak'
import { cn } from '../lib/cn'
import { today } from '../lib/format'
import { useBook } from '../lib/store'
import { MAX_FREEZES, MILESTONES, nextMilestone, promptFor, shiftDay, STAGES, stageOf, type Streak } from '../lib/streak'
import { Button } from '../ui'
import { Flame } from './Flame'
import { ICON } from './parts'
import type { Kind } from './QuickAdd'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const utc = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts })

/** What the flame has to say today. */
function message(s: Streak) {
  if (s.doneToday) {
    const next = nextMilestone(s.current)
    return next ? `Done for today. ${count(next - s.current, 'more day')} to reach ${next}.` : 'Done for today.'
  }
  return promptFor(today())
}

/** Always in the top bar. */
export function StreakChip() {
  const s = useStreak()
  return (
    <a href={hrefFor({ page: 'streak' })} aria-label={`Streak: ${count(s.current, 'day')}${s.doneToday ? ', done for today' : ', not done yet today'}`} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[14px] transition-colors hover:bg-white/[0.06]">
      <Flame stage={s.doneToday ? stageOf(s.current) : 0} awake={s.doneToday} size={20} />
      <span className={cn('num', s.doneToday ? 'text-text' : 'text-muted')}>{s.current}</span>
    </a>
  )
}

function Day({ day, s, label }: { day: string; s: Streak; label: string }) {
  const done = s.days.has(day)
  const frozen = s.frozen.has(day)
  const now = day === today()
  return (
    <span
      role="img"
      aria-label={`${utc(day, { month: 'long', day: 'numeric' })}: ${done ? 'done' : frozen ? 'saved by a freeze' : now ? 'not done yet' : 'nothing'}`}
      className={cn('grid aspect-square w-full max-w-9 place-items-center rounded-full text-[12px]', done ? 'bg-card-2 font-medium text-ink' : frozen ? 'bg-card-1/25 text-card-1' : 'bg-white/[0.05] text-muted', now && 'ring-2 ring-white/40 ring-offset-2 ring-offset-bg')}
    >
      {frozen ? <Snowflake size={13} /> : label}
    </span>
  )
}

/** Across the top of the dashboard. */
export function StreakBand({ add }: { add: (k: Kind) => void }) {
  const s = useStreak()
  const week = Array.from({ length: 7 }, (_, i) => shiftDay(today(), i - 6))
  return (
    <section aria-label="Streak" className="panel flex flex-wrap items-center gap-x-6 gap-y-4 px-5 py-4">
      <a href={hrefFor({ page: 'streak' })} aria-label="Open your streak" className="flex min-w-0 flex-1 basis-[280px] items-center gap-4">
        <Flame stage={stageOf(s.current)} awake={s.doneToday} size={84} className="shrink-0" />
        <span className="min-w-0">
          <span className="block text-[22px] leading-tight text-text">{s.current ? `${s.current} day streak` : 'Light your first spark'}</span>
          <span className="mt-1 block text-[14px] leading-snug text-text-2">{message(s)}</span>
        </span>
      </a>
      <div className="flex w-full max-w-[250px] gap-1.5 max-sm:max-w-none max-sm:justify-between">
        {week.map((d) => (
          <Day key={d} day={d} s={s} label={utc(d, { weekday: 'narrow' })} />
        ))}
      </div>
      {!s.doneToday && (
        <Button variant="primary" className="max-sm:w-full" onClick={() => add('note')}>
          Write today’s note
        </Button>
      )}
    </section>
  )
}

function Month({ s }: { s: Streak }) {
  const [first, setFirst] = useState(() => `${today().slice(0, 7)}-01`)
  const next = `${shiftDay(first, 31).slice(0, 7)}-01`
  const start = new Date(`${first}T00:00:00Z`).getUTCDay()
  const days: string[] = []
  for (let d = first; d < next; d = shiftDay(d, 1)) days.push(d)
  return (
    <section aria-label="Calendar" className="panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[15px] text-text">{utc(first, { month: 'long', year: 'numeric' })}</h2>
        <div className="flex">
          <button type="button" className={ICON} aria-label="Month before" onClick={() => setFirst(`${shiftDay(first, -1).slice(0, 7)}-01`)}>
            <ChevronLeft size={16} strokeWidth={1.5} />
          </button>
          <button type="button" className={ICON} aria-label="Month after" disabled={next > today()} onClick={() => setFirst(next)}>
            <ChevronRight size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 justify-items-center gap-2">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} aria-hidden className="text-[12px] text-muted">
            {d}
          </span>
        ))}
        {days.map((d, i) => (
          <div key={d} className={cn('flex w-full justify-center', d > today() && 'opacity-40')} style={i ? undefined : { gridColumnStart: start + 1 }}>
            <Day day={d} s={s} label={String(i + 1)} />
          </div>
        ))}
      </div>
    </section>
  )
}

export function StreakPage({ add }: { add: (k: Kind) => void }) {
  const s = useStreak()
  const { activity } = useBook().book
  const distinct = (kind: string) => new Set(activity.filter((a) => a.kind === kind).map((a) => a.item_id)).size
  const stage = stageOf(s.current)
  const stats: [string, number][] = [
    ['Best streak', s.best],
    ['Days you showed up', s.days.size],
    ['Notes written', distinct('note')],
    ['Framework parts worked on', distinct('framework')],
  ]
  return (
    <div className="flex flex-col gap-5">
      <section className="panel flex flex-col items-center gap-x-10 gap-y-5 p-6 sm:flex-row sm:p-8">
        <Flame stage={stage} awake={s.doneToday} size={190} className="shrink-0" />
        <div className="min-w-0 flex-1 max-sm:text-center">
          <p className="text-[14px] text-text-2">{STAGES[stage]}</p>
          <h1 className="mt-1 text-[36px] leading-tight text-text">{s.current ? `${s.current} day streak` : 'No streak yet'}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-text-2">{message(s)}</p>
          {!s.doneToday && (
            <div className="mt-5 flex gap-2 max-sm:justify-center">
              <Button variant="primary" onClick={() => add('note')}>
                Write today’s note
              </Button>
              <Button onClick={() => go({ page: 'frameworks' })}>Improve a framework</Button>
            </div>
          )}
        </div>
        <div className="shrink-0 text-center">
          <div role="img" aria-label={`${s.freezes} of ${MAX_FREEZES} freezes saved`} className="flex justify-center gap-2">
            {Array.from({ length: MAX_FREEZES }, (_, i) => (
              <span key={i} className={cn('grid size-11 place-items-center rounded-full', i < s.freezes ? 'bg-card-1/25 text-card-1' : 'bg-white/[0.05] text-muted')}>
                <Snowflake size={18} />
              </span>
            ))}
          </div>
          <p className="mt-2.5 max-w-[190px] text-[13px] leading-snug text-muted">Every 7 days earns a freeze. It covers one missed day.</p>
        </div>
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
        <Month s={s} />
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-2 gap-5">
            {stats.map(([label, n]) => (
              <div key={label} className="panel flex flex-col-reverse p-5">
                <dt className="mt-1.5 text-[13px] text-muted">{label}</dt>
                <dd className="text-[28px] leading-none text-text">{n}</dd>
              </div>
            ))}
          </dl>
          <section aria-label="Milestones" className="panel p-5">
            <h2 className="mb-4 text-[15px] text-text">What it grows into</h2>
            <ol className="grid grid-cols-3 gap-y-4 sm:grid-cols-6">
              {MILESTONES.slice(0, 6).map((m) => (
                <li key={m} className="flex flex-col items-center gap-2 text-center">
                  <Flame stage={s.best >= m ? stageOf(m) : 0} awake={s.best >= m} size={58} />
                  <span className={cn('text-[13px]', s.best >= m ? 'text-text' : 'text-muted')}>{m} days</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  )
}

/** Pops up the first time each day counts, bigger on a milestone. Never takes focus, so you can keep typing. */
export function Celebration() {
  const s = useStreak()
  const reduce = useReducedMotion()
  const before = useRef(s)
  const [day, setDay] = useState<number | null>(null)

  useEffect(() => {
    const was = before.current
    before.current = s
    if (s.doneToday && !was.doneToday) setDay(s.current)
  }, [s])
  const big = day !== null && MILESTONES.includes(day)
  useEffect(() => {
    if (day === null) return
    const t = window.setTimeout(() => setDay(null), big ? 7000 : 3500)
    return () => window.clearTimeout(t)
  }, [day, big])

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 sm:bottom-8">
      <AnimatePresence>
        {day !== null && (
          <motion.button
            type="button"
            onClick={() => setDay(null)}
            initial={{ opacity: 0, y: reduce ? 0 : 40, scale: reduce ? 1 : 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduce ? 0 : 20 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className={cn('pointer-events-auto relative flex items-center rounded-[24px] border border-line-2 bg-surface-2 text-left shadow-[0_20px_50px_-10px_rgb(0_0_0/0.8)]', big ? 'flex-col gap-3 px-10 pb-7 pt-8 text-center' : 'gap-3 py-3 pl-4 pr-6')}
          >
            {big &&
              !reduce &&
              Array.from({ length: 18 }, (_, i) => {
                const a = (i / 18) * Math.PI * 2
                return <motion.span key={i} aria-hidden className={cn('absolute left-1/2 top-24 size-2 rounded-full', ['bg-card-1', 'bg-card-2', 'bg-card-3'][i % 3])} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(a) * (130 + (i % 3) * 30), y: Math.sin(a) * (110 + (i % 3) * 25), opacity: 0 }} transition={{ duration: 1.3, delay: 0.25, ease: 'easeOut' }} />
              })}
            <Flame stage={stageOf(day)} awake size={big ? 140 : 52} />
            <span>
              <span className={cn('block text-text', big ? 'text-[24px]' : 'text-[15px]')}>{day === 1 ? 'Your streak has started' : `${day} days in a row`}</span>
              <span className="mt-0.5 block text-[13px] text-text-2">{big ? (day <= 100 ? `Your flame grew: ${STAGES[stageOf(day)]}` : 'A new record to be proud of') : 'Today counts. See you tomorrow.'}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
