import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { go } from '../../hooks/useHashRoute'
import { cn } from '../../lib/cn'
import { startDrill } from '../../lib/drill'
import { addDays, canUnkeep, cardsFor, currentWeek, inOrder, lastDay, monthInfo, monthKeys, monthOf, mondayOf, partFor, planTarget, type Week } from '../../lib/road'
import { useRoad } from '../../lib/roadStore'
import { useBook } from '../../lib/store'
import { sendAfterVoice } from '../../lib/voice'
import { Voice } from '../../ui'
import { Editable, ICON } from '../parts'
import { DARK, day, LINK, longMonth, Paper, PAPER_FIELD, QUIET_LINK, skillName, type Say } from './bits'
import { Plan } from './Plan'
import { WeekForm } from './forms'

/** What you were writing, in case you look at another page first. */
const drafts = new Map<string, string>()

function Line({ week, say }: { week: Week; say: Say }) {
  const { finish, rewrite } = useRoad()
  const [text, setText] = useState(() => drafts.get(week.id) ?? '')
  const [again, setAgain] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const type = (v: string) => (setText(v), drafts.set(week.id, v))

  if (week.done && !again)
    return (
      <div className="mt-6 border-t border-ink/15 pt-4">
        <h2 className="text-[13px] text-ink/70">What you learned</h2>
        <p className="mt-1 whitespace-pre-wrap break-words text-[19px] leading-snug">{week.done.line}</p>
        <button type="button" onClick={() => (type(week.done!.line), setAgain(true))} className={LINK}>
          Change it
        </button>
      </div>
    )
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (sendAfterVoice(form.current!) || !text.trim()) return
    const undo = again ? rewrite(week, text) : finish(week.id, text)
    drafts.delete(week.id)
    setAgain(false)
    say({ text: 'Saved. It’s with your other lines under Road.', undo })
  }
  return (
    <form ref={form} onSubmit={send} className="mt-6 flex flex-col">
      <label htmlFor="road-line" className="mb-2 text-[15px] font-medium">
        {again ? 'What you learned' : 'Sunday: one line on what you learned'}
      </label>
      <Voice label="what you learned" paper>
        <textarea id="road-line" rows={2} maxLength={600} value={text} onChange={(e) => type(e.target.value)} className={PAPER_FIELD} />
      </Voice>
      <button type="submit" disabled={!text.trim()} className={cn(DARK, 'mt-3 w-full')}>
        {again ? 'Save it' : 'Got it'}
      </button>
    </form>
  )
}

function WeekCard({ week, now, today, say, edit, close }: { week: Week; now: boolean; today: string; say: Say; edit: () => void; close: () => void }) {
  const { road, keep, unkeep, bring, setCalling } = useRoad()
  const part = partFor(road.parts, today)
  // Tape 1 as soon as you like, then one in the last week of each part
  const tapeDue = now && (!road.tapes.length || (part && part.end <= addDays(mondayOf(today), 6) && !road.tapes.some((t) => t.n > 1 && t.on >= mondayOf(part.end))))
  const { setSide } = useBook()
  const cards = cardsFor(week)
  const current = currentWeek(road.weeks, today)
  const ahead = !now && !week.done
  // a week whose dates are over can still get its line, on a Monday for example
  const canWrite = now || week.done || week.start < mondayOf(today)
  const twoWays = week.use !== week.practice
  const boxes = [
    ['Practice it', week.drill],
    ['Use it', road.calling ? week.use : week.practice],
    ['You’ve got it when', week.got_it],
  ]
  const bringIt = () => {
    const undo = bring(week.id)
    close()
    say({ text: current?.done ? `“${week.title}” is next.` : `“${week.title}” is this week now.`, undo })
  }
  return (
    <Paper label={now ? 'This week' : week.title}>
      <button type="button" onClick={edit} aria-label="Change this week" className="absolute right-3 top-3 grid size-11 place-items-center rounded-full text-ink/70 hover:bg-ink/5 hover:text-ink">
        <Pencil aria-hidden size={16} strokeWidth={1.7} />
      </button>
      <p className="pr-12 text-[13px] text-ink/70">
        {now ? 'This week' : 'Week of'}, {day(week.start)} to {day(lastDay(week))}. {skillName(road, week.skill)}
      </p>
      <h1 className="mt-1.5 text-balance break-words pr-8 text-[32px] leading-[1.1]">{week.title}</h1>
      <p className="mt-3 max-w-[52ch] text-[17px] leading-snug">{week.learn}</p>
      <dl className="mt-5 grid gap-2">
        {boxes.map(([k, v]) => (
          <div key={k} className="rounded-[14px] bg-[#f0e6d3] px-4 py-3 text-[15px] leading-snug">
            <dt className="font-semibold">{k}</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {week.why && <p className="mt-4 text-[14px] leading-snug text-ink/75">{week.why}</p>}
      {week.book && <p className="mt-3 text-[14px] text-ink/75">In your short book: {week.book}</p>}
      <div className="flex flex-wrap gap-x-5">
        {tapeDue && (
          <button type="button" className={LINK} onClick={() => go({ page: 'road', id: 'road', area: 'tapes' })}>
            {road.tapes.length ? 'Record this part’s tape' : 'Record Tape 1'}
          </button>
        )}
        {cards && (
          <button
            type="button"
            className={LINK}
            onClick={() => {
              setSide(cards.side)
              startDrill(cards.side, cards)
              go({ page: 'cards' })
            }}
          >
            Open the cards for this
          </button>
        )}
        {twoWays && (
          <button type="button" className={LINK} onClick={() => setCalling(!road.calling)}>
            {road.calling ? 'I’m only practicing right now' : 'I’m making real calls now'}
          </button>
        )}
      </div>
      {ahead && (
        <button type="button" onClick={bringIt} className={cn(canWrite ? 'mt-4 h-12 w-full rounded-full border border-ink/25 px-5 text-[15px] font-medium hover:bg-ink/5' : cn(DARK, 'mt-5 w-full'))}>
          {current?.done ? 'Do it next' : 'Do it this week'}
        </button>
      )}
      {canWrite && <Line key={week.id} week={week} say={say} />}
      {now && !week.done && (canUnkeep(week, today) ? (
          <p className="mt-2 flex min-h-11 flex-wrap items-center gap-x-3 text-[14px] text-ink/75">
            You’re keeping it until {day(lastDay(week))}.
            <button type="button" onClick={() => unkeep(week.id)} className={LINK}>
              Never mind
            </button>
          </p>
        ) : (
          <button type="button" className={cn(LINK, 'mt-2')} onClick={() => say({ text: 'It stays one more week. The rest moved back one.', undo: keep(week.id) })}>
            Not yet. Keep it one more week
          </button>
        ))}
      {!now && (
        <button type="button" onClick={close} className={cn(LINK, 'mt-1 block')}>
          Back to this week
        </button>
      )}
    </Paper>
  )
}

/** A week nobody has planned yet. The topic, and a way to plan it. Never a made-up week. */
function NoWeek({ today, plan, open }: { today: string; plan: () => void; open: (id: string) => void }) {
  const { road } = useRoad()
  const next = inOrder(road.weeks).find((w) => !w.done && w.start > today)
  const target = planTarget(road, today)
  // the last days of a month whose weeks are used up can belong to the next one
  const m = target?.slots[0] === mondayOf(today) ? target.month : monthInfo(road, monthOf(today))
  const start = mondayOf(today)
  if (!next && !target)
    return (
      <Paper label="This week">
        <h1 className="text-[32px] leading-[1.1]">You got to the end of the road.</h1>
        <p className="mt-3 text-[17px] leading-snug">Every line and tape is still here, under Road.</p>
      </Paper>
    )
  return (
    <Paper label="This week">
      <p className="text-[13px] text-ink/70">
        This week, {day(start)} to {day(addDays(start, 6))}. {skillName(road, m.skill)}
      </p>
      <h1 className="mt-1.5 text-balance text-[32px] leading-[1.1]">{m.title}</h1>
      <p className="mt-3 text-[17px] leading-snug">{next ? 'Nothing is planned for this week.' : 'These weeks aren’t planned yet.'}</p>
      <Pieces pieces={m.pieces} className="mt-4 text-[15px] text-ink/80" />
      {target && (
        <button type="button" onClick={plan} className={cn(DARK, 'mt-6 w-full')}>
          Plan next month
        </button>
      )}
      {next && (
        <button type="button" onClick={() => open(next.id)} className={cn(LINK, 'mt-2 block')}>
          Next is “{next.title}”, {day(next.start)}
        </button>
      )}
    </Paper>
  )
}
const Pieces = ({ pieces, className }: { pieces: string[]; className?: string }) =>
  pieces.length ? (
    <ul className={cn('grid gap-2', className)}>
      {pieces.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  ) : null

function MonthPanel({ month, setMonth, open, today, pick, plan }: { month: string; setMonth: (k: string) => void; open?: string; today: string; pick: (id: string) => void; plan: () => void }) {
  const { road, nameMonth } = useRoad()
  const keys = monthKeys(road)
  const i = keys.indexOf(month)
  const m = monthInfo(road, month)
  const now = currentWeek(road.weeks, today)
  const target = planTarget(road, today)
  // the month to plan next, or the last few weeks before the plan runs out
  const left = road.weeks.filter((w) => !w.done && w.start > today).length
  const canPlan = open && target && (target.month.key === month || (!m.weeks.length && month < target.month.key) || left < 3)
  return (
    <section id="month" aria-label="Month" className="panel scroll-mt-[calc(var(--nav-h)+16px)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-text-2">{longMonth(month)}</p>
          <h2>
            <Editable key={month} label="this month’s title" value={m.title} max={120} onSave={async (v) => (v && nameMonth(m, v), true)} className="mt-0.5 text-[18px] leading-snug text-text pointer-coarse:min-h-11" />
          </h2>
        </div>
        <div className="-mr-2 -mt-1 flex shrink-0">
          <button type="button" aria-label="The month before" disabled={i < 1} onClick={() => setMonth(keys[i - 1])} className={cn(ICON, '!size-11 !text-text-2')}>
            <ChevronLeft aria-hidden size={18} strokeWidth={1.6} />
          </button>
          <button type="button" aria-label="The month after" disabled={i === keys.length - 1} onClick={() => setMonth(keys[i + 1])} className={cn(ICON, '!size-11 !text-text-2')}>
            <ChevronRight aria-hidden size={18} strokeWidth={1.6} />
          </button>
        </div>
      </div>
      {m.weeks.length > 0 ? (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {m.weeks.map((w) => (
            <li key={w.id}>
              <button type="button" aria-current={w.id === open ? 'true' : undefined} onClick={() => pick(w.id)} className={cn('-mx-2 flex min-h-12 w-[calc(100%+16px)] items-center gap-3 rounded-[10px] px-2 text-left text-[14px] transition-colors hover:bg-white/[0.04]', w.id === open ? 'text-text' : 'text-text-2')}>
                <span className="w-14 shrink-0 text-[13px] text-muted">{day(w.start)}</span>
                <span className={cn('min-w-0 flex-1 py-2', w.id === open && 'font-medium')}>{w.title}</span>
                {(w.done || w.id === now?.id) && <span className="shrink-0 text-[13px] text-text-2">{w.done ? 'Got it' : 'Now'}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <Pieces pieces={m.pieces} className="mt-4 border-t border-line pt-4 text-[14px] text-text" />
          <p className="mt-3 text-[13px] text-text-2">You plan these weeks when you get there.</p>
        </>
      )}
      {m.weeks.length > 0 && left > 0 && <p className="mt-3 text-[13px] leading-relaxed text-text-2">Got a closing call coming up? Tap ahead and do that week early.</p>}
      {canPlan && (
        <button type="button" onClick={plan} className="mt-3 h-11 rounded-full border border-line-2 px-5 text-[14px] text-text transition-colors hover:bg-white/[0.06]">
          Plan next month
        </button>
      )}
    </section>
  )
}

export function WeekView({ today, month: asked, setAsked, say }: { today: string; month: string | null; setAsked: (k: string | null) => void; say: Say }) {
  const { road } = useRoad()
  const now = currentWeek(road.weeks, today)
  const [picked, setPicked] = useState<string | null>(null)
  const [mode, setMode] = useState<'see' | 'edit' | 'plan'>('see')
  const top = useRef<HTMLDivElement>(null)
  const week = road.weeks.find((w) => w.id === picked) ?? now
  const keys = monthKeys(road)
  const here = week?.month ?? monthOf(today)
  const month = asked && keys.includes(asked) ? asked : keys.includes(here) ? here : (keys.filter((k) => k <= here).at(-1) ?? keys[0])
  const show = (id: string | null) => {
    setPicked(id === now?.id ? null : id)
    setMode('see')
    // the month list is under the card on a phone
    window.requestAnimationFrame(() => top.current && top.current.getBoundingClientRect().top < 0 && top.current.scrollIntoView({ block: 'start' }))
  }
  useEffect(() => {
    if (mode !== 'see') top.current?.scrollIntoView({ block: 'start' })
  }, [mode])
  const target = planTarget(road, today)

  return (
    <div ref={top} className="grid scroll-mt-[calc(var(--nav-h)+16px)] grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
      {mode === 'plan' && target ? (
        <Plan target={target} today={today} say={say} close={() => setMode('see')} saved={() => (setMode('see'), setAsked(target.month.key))} />
      ) : mode === 'edit' && week ? (
        <WeekForm key={week.id} week={week} say={say} close={() => show(week.id)} />
      ) : week ? (
        <WeekCard key={week.id} week={week} now={week.id === now?.id} today={today} say={say} edit={() => (setPicked(week.id), setMode('edit'))} close={() => (show(null), setAsked(null))} />
      ) : (
        <NoWeek today={today} plan={() => setMode('plan')} open={show} />
      )}
      <div className="grid gap-5 lg:pt-3">
        <MonthPanel month={month} setMonth={setAsked} open={week?.id} today={today} pick={show} plan={() => setMode('plan')} />
        <div className="px-1">
          <button type="button" onClick={() => go({ page: 'road', id: 'road', area: 'lines' })} className={QUIET_LINK}>
            Look back at your lines
          </button>
        </div>
      </div>
    </div>
  )
}
