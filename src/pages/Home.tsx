import { ArrowRight, NotebookPen } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { cardLevel, rememberCardLevel } from '../hooks/useCardLevel'
import { go, hrefFor, type Route } from '../hooks/useHashRoute'
import { useLevel } from '../hooks/useLevel'
import { bySort, newestFirst, noteTitle, partsOf, type Level } from '../lib/book'
import { cn } from '../lib/cn'
import { deckOf } from '../lib/deck'
import { startDrill } from '../lib/drill'
import { dayLabel, today } from '../lib/format'
import { useLog } from '../lib/log'
import type { Studio } from '../lib/sales'
import { useBook } from '../lib/store'
import { promptFor } from '../lib/streak'
import { todayFor } from '../lib/today'
import { Button, Quiet, Segmented, Select } from '../ui'
import { Ask } from './Ask'
import { asTalk, asTips, withBlanks } from './parts'
import { Piles } from './Piles'
import { PracticeCard } from './PracticeCard'
import { ReplyRow, Reveal } from './Pushback'
import type { Kind } from './QuickAdd'
import { StreakBand } from './Streak'

const KEY = 'life-os:on-call'

function Panel({ title, all, children, className }: { title: string; all?: Route; children: ReactNode; className?: string }) {
  return (
    <section className={cn('panel flex min-w-0 flex-col p-5', className)}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-[15px] text-text">{title}</h2>
        {all && (
          <a href={hrefFor(all)} aria-label={`See all: ${title}`} className="flex items-center gap-1 text-[13px] text-muted transition-colors hover:text-text-2">
            See all <ArrowRight aria-hidden size={13} strokeWidth={1.5} />
          </a>
        )}
      </div>
      {children}
    </section>
  )
}

/** The framework you are using right now, one part at a time, in type you can read while talking. */
function OnCall({ add }: { add: (k: Kind) => void }) {
  const { view: book, side } = useBook()
  const frameworks = bySort(book.frameworks)
  const [chosen, setChosen] = useState(() => localStorage.getItem(`${KEY}:${side}`))
  const [at, setAt] = useState(0)
  const f = frameworks.find((x) => x.id === chosen) ?? frameworks[0]
  const { level: saved, setLevel, written } = useLevel(f?.id)
  const level = written.some((l) => l.value === saved) ? saved : written[0]?.value
  if (!f)
    return (
      <Panel title="On a call">
        <div className="my-auto flex flex-col items-center pb-6">
          <Quiet title="No frameworks yet">A framework is what you follow on a call, part by part.</Quiet>
          <Button onClick={() => add('framework')}>Add a framework</Button>
        </div>
      </Panel>
    )
  const parts = partsOf(book, f.id, level)
  const i = Math.min(at, Math.max(0, parts.length - 1))
  const part = parts[i]
  const words = part?.say && <p className="mt-3 whitespace-pre-wrap break-words text-[18px] leading-[1.55] text-text">{withBlanks(part.say)}</p>
  const example = part?.example && (
    <div className="mt-4 rounded-[16px] bg-paper p-4 text-ink">
      <p className="text-[12px] text-ink/70">Example{f.example && `: ${f.example}`}</p>
      <div className="mt-1 whitespace-pre-wrap break-words text-[17px] leading-[1.5]">{asTalk(part.example)}</div>
    </div>
  )
  const tip = part?.tip && <div className="mt-4 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-text-2">{asTips(part.tip)}</div>
  return (
    <section aria-label="On a call" className="panel flex min-w-0 flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] text-text">{side === 'closing' ? 'In the meeting' : 'On a call'}</h2>
        <div className="w-full sm:w-[240px]">
          <Select
            aria-label="Framework to follow"
            value={f.id}
            onChange={(e) => {
              setChosen(e.target.value)
              localStorage.setItem(`${KEY}:${side}`, e.target.value)
              setAt(0)
            }}
          >
            {frameworks.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {written.length > 1 && (
        <div className="mt-4">
          <Segmented
            id="call-level"
            label="Level"
            value={String(level)}
            onChange={(v) => {
              setLevel(Number(v) as Level)
              setAt(0)
            }}
            options={written.map((l) => ({ value: String(l.value), label: l.label }))}
          />
        </div>
      )}
      {!part ? (
        <Quiet title="This framework has no parts yet" className="my-auto">
          Open it under Frameworks to add the first one.
        </Quiet>
      ) : (
        <div className="mt-5 grid min-h-0 flex-1 gap-6 md:grid-cols-[180px_1fr]">
          <ol className="flex gap-1.5 md:flex-col md:gap-0.5">
            {parts.map((p, k) => (
              <li key={p.id} className="max-md:flex-1">
                <button
                  type="button"
                  aria-current={k === i ? 'step' : undefined}
                  aria-label={`Part ${k + 1}: ${p.title}`}
                  onClick={() => setAt(k)}
                  className={cn('w-full rounded-[10px] text-left text-[13px] transition-colors max-md:py-2 md:flex md:gap-2.5 md:px-2.5 md:py-2', k === i ? 'text-text md:bg-white/[0.07]' : 'text-muted hover:text-text-2')}
                >
                  <span aria-hidden className={cn('block h-1 rounded-full md:hidden', k <= i ? 'bg-paper' : 'bg-white/10')} />
                  <span aria-hidden className="num w-4 shrink-0 max-md:hidden">
                    {k + 1}
                  </span>
                  <span className="max-md:hidden">{p.title}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className={cn('flex min-w-0 flex-col', parts.some((p) => p.replies.length) ? 'md:h-[560px]' : 'md:h-[480px]')}>
            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto max-md:min-h-[190px]" tabIndex={0} aria-live="polite">
              <h3 className="text-[14px] text-text-2">{part.title}</h3>
              {part.goal && <p className="mt-1 text-[15px] text-text-2">{part.goal}</p>}
              {/* the higher the level, the less it shows until you ask */}
              {level === 4 ? (part.say || part.tip) && <Reveal key={`w${part.id}`} label="Show the words">{words}{tip}</Reveal> : words}
              {part.example && (level >= 3 ? <Reveal key={`e${part.id}`} label="Show the example">{example}</Reveal> : example)}
              {level < 4 && tip}
              {part.replies.length > 0 && (
                <div key={part.id} className="mt-5 grid items-start gap-1.5 xl:grid-cols-2">
                  {part.replies.map((r, k) => (
                    <ReplyRow key={k} {...r} />
                  ))}
                </div>
              )}
              {!part.say && !part.goal && !part.example && !part.tip && !part.replies.length && <p className="mt-2 text-[14px] text-muted">Nothing written here yet.</p>}
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Button disabled={i === 0} onClick={() => setAt(i - 1)}>
                Back
              </Button>
              <Button variant="primary" onClick={() => setAt(i + 1 < parts.length ? i + 1 : 0)}>
                {i + 1 < parts.length ? 'Next' : 'Start over'}
              </Button>
              <a href={hrefFor({ page: 'framework', id: f.id })} className="ml-auto text-[13px] text-muted transition-colors hover:text-text-2">
                Edit
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/** What to do right now, and one button that does it. */
function Now({ add, log }: { add: (k: Kind) => void; log: (s?: Studio) => void }) {
  const { view: book, side } = useBook()
  const { tries, lines, calls, studios, sales } = useLog()
  const [now, tick] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => tick(new Date()), 60_000)
    return () => window.clearInterval(t)
  }, [])
  const t = useMemo(() => todayFor({ now, side, level: cardLevel(), tries, deck: deckOf(book, lines, side), calls, studios, sales }), [now, side, tries, book, lines, calls, studios, sales])
  const act = () => {
    if (t.do.type === 'note') return add('note')
    if (t.do.type === 'calls') return go({ page: 'calls' })
    if (t.do.type === 'log') return log(t.do.studio)
    if (t.do.level) rememberCardLevel(t.do.level)
    startDrill(side, t.do)
    const card = document.getElementById('practice')
    card?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    window.setTimeout(() => card?.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true }), 400)
  }
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
      <div className="min-w-0 max-w-[720px] flex-1 basis-[320px]">
        <h1 className="text-balance text-[26px] leading-tight text-text">{t.text}</h1>
        {t.more && <p className="mt-1.5 text-[14px] text-text-2">{t.more}</p>}
      </div>
      <Button variant="primary" onClick={act} className="h-11 !px-6 !text-[15px] max-sm:w-full">
        {t.button}
      </Button>
    </header>
  )
}

export function Home({ add, log }: { add: (k: Kind) => void; log: (s?: Studio) => void }) {
  const { view: book, side } = useBook()
  const notes = newestFirst(book.notes).slice(0, 5)
  return (
    <div className="flex flex-col gap-5">
      <Now add={add} log={log} />
      <Ask />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <PracticeCard onAdd={() => add('card')} />
        <OnCall key={`call-${side}`} add={add} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Piles />
        <Panel title="Latest notes" all={{ page: 'notes' }}>
          <button type="button" onClick={() => add('note')} className="mb-2 flex min-h-11 w-full items-center gap-3 rounded-[12px] border border-line px-3.5 py-2 text-left text-[14px] text-text transition-colors hover:border-line-2">
            <NotebookPen aria-hidden size={15} strokeWidth={1.6} className="shrink-0 text-text-2" />
            <span className="flex-1">{promptFor(today())}</span>
            <span className="shrink-0 text-[13px] text-text-2">Write it down</span>
          </button>
          {notes.length > 0 && (
            <ul className="-mx-2">
              {notes.map((n) => (
                <li key={n.id}>
                  <a href={hrefFor({ page: 'note', id: n.id })} className="flex min-h-10 items-center gap-4 rounded-[10px] px-2 text-[14px] transition-colors hover:bg-white/[0.04] pointer-coarse:min-h-11">
                    <span className="min-w-0 flex-1 truncate text-text">{noteTitle(n)}</span>
                    <span className="hidden max-w-[30%] truncate text-[13px] text-muted sm:block">{book.note_areas.find((a) => a.id === n.area_id)?.name}</span>
                    <span className="shrink-0 text-[13px] text-muted">{dayLabel(n.updated_at.slice(0, 10), { month: 'short', day: 'numeric' })}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <StreakBand />
    </div>
  )
}
