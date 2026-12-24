import { Pencil } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { cn } from '../../lib/cn'
import { inOrder, LATER, monthInfo, monthKeys, monthOf, partFor, type Find } from '../../lib/road'
import { useRoad } from '../../lib/roadStore'
import { Voice } from '../../ui'
import { DeleteButton, Editable } from '../parts'
import { DARK, day, Head, longMonth, Paper, shortMonth, skillName, type Say } from './bits'
import { PartForm } from './forms'
import { Tapes } from './Tapes'

export function YearView({ today, open }: { today: string; open: (key: string) => void }) {
  const { road } = useRoad()
  const keys = monthKeys(road)
  const now = [monthOf(today), keys[0] ?? ''].sort().at(-1)!
  const from = keys.includes(now) ? keys.indexOf(now) : Math.max(0, keys.findIndex((k) => k >= now))
  const next = now > (keys.at(-1) ?? '') ? [] : keys.slice(from, from + 12)
  return (
    <div className="grid gap-5">
      <Head title={next.length === 12 ? 'Your next 12 months' : next.length ? 'The last stretch' : 'You got to the end of the road'}>{next.length > 0 && 'Tap a month to see its weeks.'}</Head>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {next.map((k) => {
          const m = monthInfo(road, k)
          const on = k === now
          return (
            <li key={k}>
              <button type="button" aria-current={on ? 'date' : undefined} onClick={() => open(k)} className={cn('flex h-full min-h-[108px] w-full flex-col rounded-[var(--radius-card)] border p-4 text-left transition-colors sm:min-h-[136px]', on ? 'border-paper bg-paper text-ink' : 'border-line bg-surface-1 hover:border-line-2')}>
                <span className={cn('text-[13px]', on ? 'text-ink/70' : 'text-text-2')}>{longMonth(k)}</span>
                <span className="mt-1 text-balance text-[17px] font-medium leading-snug">{m.title}</span>
                <span className={cn('mt-auto pt-3 text-[13px]', on ? 'text-ink/70' : 'text-text-2')}>{skillName(road, m.skill)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function RoadView({ today, say }: { today: string; say: Say }) {
  const { road } = useRoad()
  const [edit, setEdit] = useState<string | null>(null)
  const now = partFor(road.parts, today)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-5 gap-y-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="grid gap-5">
        <Head title="From now to graduation">{road.parts.some((p) => p.guess) && 'The dates are guesses until you know your school calendar. Tap the pencil to change one.'}</Head>
        <ol className="relative grid gap-3 pl-7 before:absolute before:bottom-8 before:left-[7px] before:top-8 before:w-px before:bg-line-2">
          {road.parts.map((p) => {
            const on = p.id === now?.id
            return (
              <li key={p.id} aria-current={on ? 'step' : undefined} className="relative">
                <span aria-hidden className={cn('absolute -left-7 top-6 size-[15px] rounded-full border-2', on ? 'border-paper bg-paper' : 'border-[#48484d] bg-bg')} />
                {edit === p.id ? (
                  <div className="panel p-5">
                    <PartForm part={p} say={say} close={() => setEdit(null)} />
                  </div>
                ) : (
                  <div className={cn('relative rounded-[var(--radius-card)] border p-4 pr-14', on ? 'border-paper bg-paper text-ink' : 'border-line bg-surface-1')}>
                    <button type="button" aria-label={`Change ${p.name}`} onClick={() => setEdit(p.id)} className={cn('absolute right-2 top-2 grid size-11 place-items-center rounded-full', on ? 'text-ink/70 hover:bg-ink/5' : 'text-muted hover:bg-white/[0.06] hover:text-text')}>
                      <Pencil aria-hidden size={15} strokeWidth={1.7} />
                    </button>
                    <p className={cn('text-[13px]', on ? 'text-ink/70' : 'text-text-2')}>
                      {p.name}, {shortMonth(p.start)} to {shortMonth(p.end)}
                    </p>
                    <h2 className="mt-1 text-balance text-[18px] leading-snug">{p.title}</h2>
                    {p.note && <p className={cn('mt-1 text-[14px] leading-snug', on ? 'text-ink/80' : 'text-text')}>{p.note}</p>}
                    {p.pieces.length > 0 && <p className={cn('mt-1.5 text-[13px] leading-snug', on ? 'text-ink/70' : 'text-text-2')}>{p.pieces.join(', ')}</p>}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </div>
      <div className="grid gap-5">
        <Tapes today={today} say={say} />
        <Lines />
      </div>
    </div>
  )
}

/** Every line you ever wrote, newest first, under the part it belongs to. */
function Lines() {
  const { road, rewrite } = useRoad()
  const done = inOrder(road.weeks).filter((w) => w.done).reverse()
  const parts = [...road.parts].reverse().map((p) => ({ p, weeks: done.filter((w) => partFor(road.parts, w.start)?.id === p.id) })).filter((x) => x.weeks.length)
  return (
    <section id="lines" className="panel scroll-mt-[calc(var(--nav-h)+16px)] p-5">
      <h2 className="text-[18px]">What you learned</h2>
      {!parts.length && <p className="mt-2 text-[14px] leading-relaxed text-text-2">Your Sunday lines show up here, newest first.</p>}
      {parts.map(({ p, weeks }) => (
        <div key={p.id} className="mt-4">
          <h3 className="text-[13px] text-text-2">{p.name}</h3>
          <ul className="mt-1 divide-y divide-line border-t border-line">
            {weeks.map((w) => (
              <li key={w.id} className="py-3">
                <Editable label={`Your line for ${w.title}`} value={w.done!.line} onSave={async (v) => (v && rewrite(w, v), true)} max={600} multiline className="text-[15px] leading-snug text-text" />
                <p className="mt-1 text-[13px] text-text-2">
                  {day(w.start)}. {w.title}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

/** Kept while you look at another tab. */
let typed = ''

export function SkillsView({ say }: { say: Say }) {
  const { road, saveFind, score, full } = useRoad()
  const [text, setText] = useState(typed)
  const [to, setTo] = useState(road.skills[0]?.id ?? LATER)
  /** A find that needs a spot, while you pick the one that gives it up. */
  const [waiting, setWaiting] = useState<Partial<Find> & { text: string; to: string } | null>(null)
  const place = (f: { id?: string; text: string; to: string; on?: string }, swap?: Find) => {
    if (full(f.to, f.id) && !swap) return setWaiting(f)
    const undo = saveFind(f, swap)
    if (!undo) return
    setWaiting(null)
    if (!f.id) setText((typed = ''))
    const name = f.to === LATER ? 'Later' : skillName(road, f.to)
    say({ text: swap ? `Added to ${name}. “${swap.text}” went to Later.` : `Added to ${name}.`, undo })
  }
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim()) place({ text, to })
  }
  const later = road.finds.filter((f) => f.to === LATER)
  return (
    <div className="grid gap-6">
      <Head title="Six skills. Get amazing at these.">Score each one now and at the end of every part. {road.levels.map((l, i) => `${i} is ${l[0].toLowerCase()}${l.slice(1)}`).join('. ')}.</Head>
      <Paper label="Add a find">
        {waiting ? (
          <div role="group" aria-label="Pick one to swap out">
            <h2 className="text-[19px] leading-snug">{skillName(road, waiting.to)} has five. Which one makes room?</h2>
            <p className="mt-1 text-[14px] text-ink/75">“{waiting.text}” takes its spot. The one you tap goes to Later.</p>
            <ul className="mt-4 grid gap-2">
              {road.finds.filter((f) => f.to === waiting.to).map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => place(waiting, f)} className="min-h-12 w-full break-words rounded-[14px] bg-[#f0e6d3] px-4 py-2.5 text-left text-[15px] leading-snug hover:bg-[#e7dac1]">
                    {f.text}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-x-5">
              {!waiting.id && (
                <button type="button" onClick={() => place({ ...waiting, to: LATER })} className="min-h-11 text-[14px] underline underline-offset-4">
                  Put the new one in Later
                </button>
              )}
              <button type="button" onClick={() => setWaiting(null)} className="min-h-11 text-[14px] underline underline-offset-4">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={add}>
            <label htmlFor="find" className="text-[17px] font-medium">
              Found something good? Ask Claude about it first, then add one line.
            </label>
            <div className="mt-3 grid gap-2 md:grid-cols-[1fr_220px]">
              <Voice label="your find" kind="line" small paper>
                <input id="find" value={text} maxLength={240} onChange={(e) => setText((typed = e.target.value))} className="h-12 w-full rounded-[14px] border border-ink/25 bg-white/50 px-4 text-[16px] text-ink outline-none focus:border-ink" />
              </Voice>
              <select aria-label="Which skill" value={to} onChange={(e) => setTo(e.target.value)} className="h-12 w-full rounded-[14px] border border-ink/25 bg-white/50 px-3 text-[16px] text-ink outline-none focus:border-ink">
                {road.skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                <option value={LATER}>Later</option>
              </select>
            </div>
            <button type="submit" disabled={!text.trim()} className={cn(DARK, 'mt-3 w-full')}>
              Add it
            </button>
            <p className="mt-3 text-[13px] text-ink/70">Five for each skill at most. This week never changes.</p>
          </form>
        )}
      </Paper>
      <div className="grid items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
        {road.skills.map((s) => {
          const scores = road.scores.filter((x) => x.skill === s.id)
          const last = scores.at(-1)
          return (
            <section key={s.id} className="panel min-w-0 p-5">
              <h2 className="text-[18px]">{s.name}</h2>
              <p className="mt-1.5 text-[14px] leading-snug text-text-2">{s.what}</p>
              <p className="mt-2 text-[14px] leading-snug text-text">Amazing means: {s.amazing}</p>
              <div role="group" aria-label={`Score ${s.name}`} className="mt-4 grid grid-cols-4 gap-2">
                {road.levels.map((l, i) => (
                  <button key={i} type="button" aria-pressed={last?.level === i} aria-label={`${i}, ${l}`} title={l} onClick={() => say({ text: `${s.name}: ${i}. ${l}.`, undo: score(s.id, i) })} className={cn('h-11 rounded-[12px] text-[15px] font-medium transition-colors', last?.level === i ? 'bg-paper text-ink' : 'bg-white/[0.06] text-text hover:bg-white/[0.1]')}>
                    {i}
                  </button>
                ))}
              </div>
              {last && (
                <p className="mt-2.5 text-[13px] leading-relaxed text-text-2">
                  {scores.map((x) => `${x.on.slice(0, 4) === last.on.slice(0, 4) ? day(x.on) : `${day(x.on)}, ${x.on.slice(0, 4)}`}: ${x.level}`).join(' → ')}
                </p>
              )}
              <Finds finds={road.finds.filter((f) => f.to === s.id)} place={place} say={say} />
            </section>
          )
        })}
      </div>
      {later.length > 0 && (
        <section className="panel p-5">
          <h2 className="text-[18px]">Later</h2>
          <Finds finds={later} place={place} say={say} />
        </section>
      )}
    </div>
  )
}

function Finds({ finds, place, say }: { finds: Find[]; place: (f: Find) => void; say: Say }) {
  const { road, dropFind, saveFind } = useRoad()
  if (!finds.length) return null
  return (
    <ul className="mt-4 divide-y divide-line border-t border-line">
      {finds.map((f) => (
        <li key={f.id} className="py-2">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1 pt-1.5">
              <Editable label="Find" value={f.text} onSave={async (v) => (v && saveFind({ ...f, text: v }), true)} max={240} className="text-[14px] leading-snug text-text" />
            </div>
            <DeleteButton label={f.text} onDelete={() => say({ text: 'Deleted.', undo: dropFind(f.id) })} />
          </div>
          {f.to === LATER && (
            <select aria-label={`Move “${f.text}” to`} value={LATER} onChange={(e) => (place({ ...f, to: e.target.value }), window.scrollTo({ top: 0 }))} className="-ml-1 h-8 rounded-[8px] bg-transparent px-1 text-[13px] text-text-2 pointer-coarse:h-11">
              <option value={LATER}>Move it to a skill</option>
              {road.skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </li>
      ))}
    </ul>
  )
}
