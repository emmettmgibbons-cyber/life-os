import { ArrowRight, ChevronDown, ListOrdered, NotebookPen, Search, WalletCards, X, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { hrefFor, type Route } from '../hooks/useHashRoute'
import { useLevel } from '../hooks/useLevel'
import { cn } from '../lib/cn'
import { dayLabel } from '../lib/format'
import { bySort, KNOWN, newestFirst, noteTitle, partsOf, search, SIDES, type Hit, type Level } from '../lib/book'
import { useBook } from '../lib/store'
import { supabase } from '../lib/supabase'
import { Button, Quiet, Segmented, Select } from '../ui'
import { CardStack } from './CardStack'
import { asTalk, asTips, withBlanks } from './parts'
import type { Kind } from './QuickAdd'
import { StreakBand } from './Streak'

const KEY = 'life-os:on-call'

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

let savedName: string | null = null
/** The name saved in the account, if there is one. */
function useName() {
  const [name, setName] = useState(savedName ?? '')
  useEffect(() => {
    if (savedName !== null) return
    supabase
      .from('settings')
      .select('display_name')
      .maybeSingle()
      .then(({ data }) => {
        savedName = (data?.display_name as string | undefined)?.trim() ?? ''
        setName(savedName)
      })
  }, [])
  return name
}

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
                  <span aria-hidden className={cn('block h-1 rounded-full md:hidden', k <= i ? 'bg-card-1' : 'bg-white/10')} />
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
              <h3 className="text-[13px] text-card-1">{part.title}</h3>
              {part.goal && <p className="mt-1 text-[15px] text-text-2">{part.goal}</p>}
              {part.say && <p className="mt-3 whitespace-pre-wrap break-words text-[18px] leading-[1.55] text-text">{withBlanks(part.say)}</p>}
              {part.example && (
                <div className="mt-4 rounded-[16px] bg-paper p-4 text-ink">
                  <p className="text-[12px] text-ink/60">Example{f.example && `: ${f.example}`}</p>
                  <div className="mt-1 whitespace-pre-wrap break-words text-[17px] leading-[1.5]">{asTalk(part.example)}</div>
                </div>
              )}
              {part.tip && <div className="mt-4 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-text-2">{asTips(part.tip)}</div>}
              {part.replies.length > 0 && (
                <div key={part.id} className="mt-5 grid items-start gap-1.5 xl:grid-cols-2">
                  {part.replies.map((r, k) => (
                    <details key={k} name="reply" className="group rounded-[12px] bg-white/[0.05]">
                      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2 text-[14px] text-card-2">
                        {r.they}
                        <ChevronDown aria-hidden size={14} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                      </summary>
                      <p className="whitespace-pre-wrap px-3.5 pb-3 text-[16px] leading-relaxed text-text">{r.you || 'Nothing written yet.'}</p>
                    </details>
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

function Progress() {
  const { view: book } = useBook()
  const total = book.cards.length
  const known = book.cards.filter((c) => c.level >= KNOWN).length
  const BARS = 32
  const lit = total ? Math.round((known / total) * BARS) : 0
  return (
    <Panel title="Cards you know" all={{ page: 'cards' }}>
      <p className="text-[28px] leading-none tracking-[-0.02em] text-text">
        {known} <span className="text-[16px] text-muted">of {total}</span>
      </p>
      <div aria-hidden className="mt-5 flex h-6 gap-[3px]">
        {Array.from({ length: BARS }, (_, i) => (
          <span key={i} className={cn('flex-1 rounded-full', i < lit ? 'bg-card-1' : 'bg-white/[0.08]')} />
        ))}
      </div>
      <p className="mt-4 text-[13px] leading-relaxed text-muted">A card counts once you get it right twice in a row.</p>
    </Panel>
  )
}

const KIND: Record<Hit['kind'], string> = { card: 'Card', framework: 'Framework', note: 'Note' }
const target = (h: Hit): Route => (h.kind === 'card' ? { page: 'cards', id: h.id } : { page: h.kind, id: h.id })

function Results({ query }: { query: string }) {
  const { book, side } = useBook()
  // this side first, then the rest: on a call you want the answer wherever it is
  const other = (h: Hit) => Boolean(h.side && h.side !== side)
  const hits = useMemo(() => search(book, query).sort((a, b) => Number(other(a)) - Number(other(b))), [book, query, side])
  if (!hits.length) return <Quiet title={`Nothing found for “${query.trim()}”`}>Try fewer words, or press Add to write it down.</Quiet>
  return (
    <ul aria-label="Search results" className="panel overflow-hidden">
      {hits.map((h) => (
        <li key={h.id} className="border-b border-line last:border-0">
          <a href={hrefFor(target(h))} className="flex flex-col gap-1 px-5 py-3.5 transition-colors hover:bg-white/[0.03]">
            <span className="flex items-baseline gap-3 text-[15px] text-text">
              <span className="min-w-0 truncate">{h.title}</span>
              <span className="ml-auto shrink-0 text-[12px] text-muted">{KIND[h.kind]}{other(h) && `, ${SIDES.find((s) => s.value === h.side)?.label.toLowerCase()}`}</span>
            </span>
            {h.text && <span className="line-clamp-3 text-[14px] leading-relaxed text-text-2">{h.text}</span>}
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Kept while you open a result and come back. */
let lastQuery = ''

export function Home({ add }: { add: (k: Kind) => void }) {
  const { view: book, side } = useBook()
  const name = useName()
  const [query, setQuery] = useState(lastQuery)
  const box = useRef<HTMLInputElement>(null)
  lastQuery = query

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return
      e.preventDefault()
      box.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const actions: [Kind, string, LucideIcon][] = [
    ['note', 'Note', NotebookPen],
    ['card', 'Card', WalletCards],
    ['framework', 'Framework', ListOrdered],
  ]
  const notes = newestFirst(book.notes).slice(0, 5)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="text-[26px] leading-tight text-text">
          {greeting()}
          {name && `, ${name}`}
        </h1>
        <div className="flex gap-2 max-sm:hidden">
          {actions.map(([kind, label, Icon]) => (
            <button key={kind} type="button" onClick={() => add(kind)} className="flex h-9 items-center gap-2 rounded-full border border-line bg-white/[0.04] px-4 text-[13px] text-text transition-colors hover:border-line-2 hover:bg-white/[0.07]">
              <Icon aria-hidden size={14} strokeWidth={1.6} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div role="search" className="relative">
        <Search aria-hidden size={17} strokeWidth={1.5} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={box}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          placeholder="What did they say?"
          aria-label="Search cards, frameworks and notes"
          enterKeyHint="search"
          autoComplete="off"
          className="h-12 w-full rounded-full border border-line bg-white/[0.04] pl-11 pr-12 text-[15px] text-text outline-none transition-colors placeholder:text-muted hover:border-line-2 focus:border-white/25"
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => (setQuery(''), box.current?.focus())} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-text">
            <X size={15} strokeWidth={1.5} />
          </button>
        )}
      </div>

      {query.trim() ? (
        <Results query={query} />
      ) : (
        <>
          <StreakBand add={add} />
          <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
            <CardStack key={side} onAdd={() => add('card')} />
            <OnCall key={`call-${side}`} add={add} />
          </div>
          <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
            <Progress />
            <Panel title="Latest notes" all={{ page: 'notes' }}>
              {notes.length ? (
                <ul className="-mx-2">
                  {notes.map((n) => (
                    <li key={n.id}>
                      <a href={hrefFor({ page: 'note', id: n.id })} className="flex min-h-10 items-center gap-4 rounded-[10px] px-2 text-[14px] transition-colors hover:bg-white/[0.04]">
                        <span className="min-w-0 flex-1 truncate text-text">{noteTitle(n)}</span>
                        <span className="hidden max-w-[30%] truncate text-[13px] text-muted sm:block">{book.note_areas.find((a) => a.id === n.area_id)?.name}</span>
                        <span className="shrink-0 text-[13px] text-muted">{dayLabel(n.updated_at.slice(0, 10), { month: 'short', day: 'numeric' })}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[14px] text-muted">Nothing yet. After your next call, write two sentences: where did it turn, and what will you say there next time?</p>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}
