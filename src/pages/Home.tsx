import { ArrowRight, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { hrefFor } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { frameworkOf, homeStages, OBJECTIONS, search, skillsIn, type Funnel, type Skill } from '../lib/funnel'
import { useNotes } from '../lib/notes'
import { Quiet } from '../ui'

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** An objection: what they say, and the first thing you say back. */
function BigCard({ f, s }: { f: Funnel; s: Skill }) {
  const fw = frameworkOf(f, s)
  return (
    <a href={hrefFor({ page: 'topic', id: s.id })} className="glass glass-hover flex min-h-[148px] flex-col p-5">
      <h3 className="text-[16px] text-text">{s.name}</h3>
      <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-text-2">{s.lines[0]?.text ?? (s.description || 'Nothing written yet.')}</p>
      <p className="mt-auto flex flex-wrap gap-x-3 pt-4 text-[12px] text-muted">
        {fw && <span className="text-accent">{fw.name}</span>}
        <span>{count(s.lines.length, 'line')}</span>
        {s.notes.length > 0 && <span>{count(s.notes.length, 'note')}</span>}
      </p>
    </a>
  )
}

function Results({ query }: { query: string }) {
  const { funnel } = useNotes()
  const hits = useMemo(() => search(funnel, query), [funnel, query])
  if (!hits.length) return <Quiet title={`Nothing found for “${query.trim()}”`}>Try fewer words, or press Add to write it down.</Quiet>
  return (
    <ul aria-label="Search results" className="panel overflow-hidden">
      {hits.map((h) => (
        <li key={h.id} className="border-b border-line last:border-0">
          <a href={hrefFor({ page: h.kind, id: h.id })} className="flex flex-col gap-1 px-5 py-3.5 transition-colors hover:bg-white/[0.03]">
            <span className="text-[15px] text-text">{h.title}</span>
            {h.text && (
              <span className="line-clamp-2 text-[13px] leading-relaxed text-text-2">
                <span className="text-muted">{h.where}: </span>
                {h.text}
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Kept while you open a result and come back. */
let lastQuery = ''

export function Home() {
  const { funnel } = useNotes()
  const [query, setQuery] = useState(lastQuery)
  const box = useRef<HTMLInputElement>(null)
  lastQuery = query

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as HTMLElement).closest('input, textarea, select, [role=dialog]')) return
      e.preventDefault()
      box.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="flex flex-col gap-10">
      <h1 className="sr-only">Sales notes</h1>
      <div role="search" className="relative">
        <Search aria-hidden size={17} strokeWidth={1.5} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={box}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          placeholder="What did they say?"
          aria-label="Search objections, lines, notes and frameworks"
          enterKeyHint="search"
          autoComplete="off"
          className="h-13 w-full rounded-[14px] border border-line bg-white/[0.04] pl-11 pr-12 text-[16px] text-text outline-none transition-colors placeholder:text-muted hover:border-line-2 focus:border-white/25"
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
        homeStages(funnel).map((stage) => {
          const skills = skillsIn(funnel, stage.id)
          const big = stage.slug === OBJECTIONS
          return (
            <section key={stage.id} aria-labelledby={stage.id}>
              <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
                <h2 id={stage.id} className={cn('text-text', big ? 'text-[22px]' : 'text-[16px]')}>
                  {stage.name}
                </h2>
                <p className="text-[13px] text-muted">{stage.purpose}</p>
              </div>
              {!skills.length ? (
                <p className="text-[13px] text-muted">Nothing here yet. Press Add to start.</p>
              ) : big ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {skills.map((s) => (
                    <BigCard key={s.id} f={funnel} s={s} />
                  ))}
                </div>
              ) : (
                <ul className="panel overflow-hidden">
                  {skills.map((s) => (
                    <li key={s.id} className="border-b border-line last:border-0">
                      <a href={hrefFor({ page: 'topic', id: s.id })} className="group flex min-h-12 items-center gap-4 px-5 py-2.5 transition-colors hover:bg-white/[0.03]">
                        <span className="text-[14px] text-text">{s.name}</span>
                        <span className="ml-auto shrink-0 text-[12px] text-muted">{s.notes.length > 0 ? count(s.notes.length, 'note') : ''}</span>
                        <ArrowRight aria-hidden size={14} strokeWidth={1.5} className="shrink-0 text-muted transition-colors group-hover:text-text-2" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })
      )}
    </div>
  )
}
