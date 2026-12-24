import { Plus } from 'lucide-react'
import { hrefFor } from '../hooks/useHashRoute'
import { bySort, levelsOf, partsOf } from '../lib/book'
import { KINDS, ORDER } from '../lib/pushback'
import { useBook } from '../lib/store'
import { Button, Quiet } from '../ui'
import { Dot } from './kinds'
import type { Kind } from './QuickAdd'

/** One framework for each situation you end up in. */
export function Frameworks({ add }: { add: (k: Kind) => void }) {
  const { view: book, side } = useBook()
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight text-text">{side === 'cold' ? 'Cold call' : 'Closing meeting'} frameworks</h1>
          <p className="mt-1 text-[14px] text-muted">One for each situation. Change any part, or add your own.</p>
        </div>
        <Button onClick={() => add('framework')}>
          <Plus aria-hidden size={14} /> New framework
        </Button>
      </header>
      {book.frameworks.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <li>
            <a href={hrefFor({ page: 'framework', id: 'pushback' })} className="flex h-full min-h-[190px] flex-col rounded-[var(--radius-card)] bg-paper p-5 text-ink transition-transform hover:-translate-y-0.5">
              <h2 className="text-[17px] font-medium">When they push back</h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink/75">Agree, ask, return. Works on anything they say.</p>
              <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1.5 pt-5 text-[13px]">
                {ORDER.map((k) => (
                  <li key={k} className="flex items-center gap-1.5">
                    <Dot kind={k} /> {KINDS[k].name}
                  </li>
                ))}
              </ul>
            </a>
          </li>
          {bySort(book.frameworks).map((f) => {
            const levels = levelsOf(book, f.id)
            const parts = partsOf(book, f.id, levels[0]?.value)
            return (
              <li key={f.id}>
                <a href={hrefFor({ page: 'framework', id: f.id })} className="glass glass-hover flex h-full min-h-[190px] flex-col p-5">
                  <h2 className="text-[17px] text-text">{f.name}</h2>
                  {f.description && <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-text-2">{f.description}</p>}
                  {levels.length > 1 && <p className="mt-3 text-[13px] text-text-2">{levels.map((l) => l.label).join(' · ')}</p>}
                  <p className="mt-auto line-clamp-2 pt-5 text-[13px] leading-relaxed text-muted">{parts.length ? parts.map((p) => p.title).join(' → ') : 'No parts yet'}</p>
                </a>
              </li>
            )
          })}
        </ul>
      ) : (
        <Quiet title="No frameworks yet">Make one for each situation you end up in.</Quiet>
      )}
    </div>
  )
}
