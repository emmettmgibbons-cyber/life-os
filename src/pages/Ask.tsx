import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { hrefFor, type Route } from '../hooks/useHashRoute'
import { search, type Hit } from '../lib/book'
import { cn } from '../lib/cn'
import { kindFor } from '../lib/deck'
import { useLog } from '../lib/log'
import { help, KINDS, same, type KindKey } from '../lib/pushback'
import { useBook } from '../lib/store'
import { curl, kindColor, KindPick } from './kinds'

const WHERE: Record<Hit['kind'], string> = { card: 'Card', framework: 'Script', note: 'Note' }
const target = (h: Hit): Route => (h.kind === 'card' ? { page: 'cards', id: h.id } : { page: h.kind, id: h.id })

/** Anything of yours that has these words in it. Quiet, because the question above comes first. */
function Matches({ query }: { query: string }) {
  const { book, side } = useBook()
  const other = (h: Hit) => Boolean(h.side && h.side !== side)
  const hits = useMemo(() => search(book, query).sort((a, b) => Number(other(a)) - Number(other(b))).slice(0, 6), [book, query, side])
  if (!hits.length) return null
  return (
    <ul aria-label="In your notes and cards" className="-mx-2 mt-4 border-t border-line pt-2">
      {hits.map((h) => (
        <li key={h.id}>
          <a href={hrefFor(target(h))} className="flex min-h-10 items-center gap-3 rounded-[10px] px-2 text-[13px] transition-colors hover:bg-white/[0.04] pointer-coarse:min-h-11">
            <span className="min-w-0 flex-1 truncate text-text-2">{h.title}</span>
            <span className="shrink-0 text-[12px] text-muted">{WHERE[h.kind]}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Kept while you open something and come back. */
let last = { text: '', kind: undefined as KindKey | null | undefined }

/**
 * For a live call: type a few words, get one question to ask. The kinds are
 * always right there, because the app often can't tell and you can.
 */
export function Ask() {
  const { side } = useBook()
  const { lines, saveLine } = useLog()
  const [{ text, kind }, set] = useState(last)
  const box = useRef<HTMLInputElement>(null)
  const [near, setNear] = useState(false)
  last = { text, kind }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return
      e.preventDefault()
      box.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const said = text.trim()
  const typed = said.length >= 3
  const k = kind !== undefined ? kind : typed ? kindFor(lines, said) : undefined
  const show = typed || kind !== undefined
  const h = help(typed ? said : '', side, k ?? null)
  const clear = () => {
    set({ text: '', kind: undefined })
    box.current?.focus()
  }
  const pick = (next: KindKey | null) => {
    set({ text, kind: next })
    // your answer beats the app's guess, next time too
    if (typed) saveLine(said, { kind: next, plain: false, ...(!lines.has(same(said)) && { source: 'box' as const }) }, side)
  }

  return (
    <section aria-label="What did they say?">
      <div role="search" className="relative">
        <Search aria-hidden size={17} strokeWidth={1.5} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={box}
          value={text}
          onFocus={() => setNear(true)}
          onChange={(e) => set({ text: e.target.value, kind: undefined })}
          onKeyDown={(e) => e.key === 'Escape' && clear()}
          placeholder="What did they say?"
          aria-label="What did they say?"
          enterKeyHint="done"
          autoComplete="off"
          className="h-12 w-full rounded-full border border-line bg-white/[0.04] pl-11 pr-12 text-[16px] text-text outline-none transition-colors placeholder:text-text-2 hover:border-line-2 focus:border-white/25"
        />
        {show && (
          <button type="button" aria-label="Clear" onClick={clear} className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-text-2 hover:text-text">
            <X size={15} strokeWidth={1.5} />
          </button>
        )}
      </div>
      {(near || show) && <div className={cn('mt-3', show && 'panel p-5')}>
        {show && (
          <div aria-live="polite" className="mb-5 border-l-4 border-(--k) pl-4" style={kindColor(k)}>
            <p className="text-[14px] text-text-2">{k === undefined ? 'Not sure which kind this is. Ask this, or tap the closest one below.' : k ? KINDS[k].name : 'A new one'}</p>
            {h.start && <p className="mt-1.5 text-[16px] text-text">{curl(h.start)}</p>}
            <p className="mt-1 text-balance text-[26px] font-medium leading-tight tracking-[-0.02em] text-text max-sm:text-[24px]">{h.ask ? curl(h.ask) : 'Thank them and go.'}</p>
            <p className="mt-2 text-[14px] text-text-2">{h.returnTo ? `Then stop talking. Once they answer, back to ${h.returnTo}.` : 'Don’t push. Log it so nobody calls them again.'}</p>
          </div>
        )}
        <KindPick label="What kind is it?" value={k} onPick={pick} />
        {typed && <Matches query={said} />}
      </div>}
    </section>
  )
}
