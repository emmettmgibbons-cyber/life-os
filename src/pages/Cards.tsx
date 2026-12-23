import { Plus } from 'lucide-react'
import { useEffect } from 'react'
import { useHashRoute } from '../hooks/useHashRoute'
import { bySort, KNOWN, MAX } from '../lib/book'
import { cn } from '../lib/cn'
import { useBook } from '../lib/store'
import { Button } from '../ui'
import { CardStack } from './CardStack'
import { DeleteButton, Editable, MoveButtons, QUIET_ACTIONS, SidePick } from './parts'
import type { Kind } from './QuickAdd'

const EDGE = ['bg-card-1', 'bg-card-2', 'bg-card-3']

/** Practice on the left, every card written out on the right. */
export function Cards({ add }: { add: (k: Kind) => void }) {
  const { book, view, side, patch, remove, reorder } = useBook()
  const { id } = useHashRoute()
  const all = bySort(book.cards)
  const cards = bySort(view.cards)
  /** Swaps two cards you can see, and leaves the other side's cards where they are. */
  const swap = (a: string, b: string) => reorder('cards', all.map((c) => (c.id === a ? b : c.id === b ? a : c.id)), all)

  // opened from a search result: bring that card into view
  useEffect(() => {
    if (id) document.getElementById(`card-${id}`)?.scrollIntoView({ block: 'center' })
  }, [id])

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight text-text">Cards</h1>
          <p className="mt-1 text-[14px] text-muted">Answer out loud, then turn it over.</p>
        </div>
        <Button onClick={() => add('card')}>
          <Plus aria-hidden size={14} /> New card
        </Button>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <CardStack key={side} onAdd={() => add('card')} className="lg:sticky lg:top-[calc(var(--nav-h)+24px)]" />
        <ul className="flex flex-col gap-3">
          {cards.map((c, i) => (
            <li key={c.id} id={`card-${c.id}`} className={cn('panel group flex gap-4 p-5 max-sm:p-4', c.id === id && '!border-white/30')}>
              <span aria-hidden className={cn('w-1 shrink-0 rounded-full', EDGE[i % 3])} />
              <div className="min-w-0 flex-1">
                <div className="flex min-h-8 items-start gap-2">
                  <h2 className="min-w-0 flex-1">
                    <Editable label="what they say" value={c.front} max={MAX.front} onSave={async (front) => !front || patch('cards', c.id, { front })} className="py-0.5 text-[17px] leading-snug text-text" />
                  </h2>
                  <span className={QUIET_ACTIONS}>
                    <MoveButtons label={`card ${i + 1}`} first={i === 0} last={i === cards.length - 1} onMove={(dir) => swap(c.id, cards[i + dir].id)} />
                    <DeleteButton label={`card ${i + 1}`} onDelete={() => remove('cards', c.id)} />
                  </span>
                  {c.level >= KNOWN && <span className="shrink-0 py-1.5 text-[12px] text-pos">Known</span>}
                </div>
                <Editable multiline label="what you say" value={c.back} placeholder="What do you say back?" max={MAX.back} onSave={(back) => patch('cards', c.id, { back })} className="mt-1.5 text-[15px] leading-relaxed text-text-2" />
                <SidePick label={`card ${i + 1}`} value={c.side} onChange={(s) => patch('cards', c.id, { side: s })} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
