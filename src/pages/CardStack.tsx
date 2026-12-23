import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../lib/cn'
import { drawOrder, TOP_LEVEL, type Card } from '../lib/book'
import { useBook } from '../lib/store'

const BAND = ['bg-card-1', 'bg-card-2', 'bg-card-3']
const PEEK = 46

/** The last coloured card dips into the paper one, like a thumb notch in a wallet. */
function Notch({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 26" className={cn('pointer-events-none absolute left-1/2 top-[-1px] h-[26px] w-[120px] -translate-x-1/2', className)}>
      <path d="M0 0 C22 0 24 26 60 26 C96 26 98 0 120 0 Z" fill="currentColor" />
    </svg>
  )
}

/**
 * A stack of notecards. The front one shows what they say: answer out loud,
 * turn it over, and mark how it went. The ones you miss come back sooner.
 */
export function CardStack({ onAdd, className }: { onAdd: () => void; className?: string }) {
  const { view: book, patch } = useBook()
  const reduce = useReducedMotion()
  const [picked, setPicked] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const order = drawOrder(book.cards)
  const front = order.find((c) => c.id === picked) ?? order[0]
  const behind = order.filter((c) => c !== front).slice(0, 3)

  const show = (c: Card | null) => {
    setPicked(c?.id ?? null)
    setOpen(false)
  }
  const mark = (level: number) => {
    patch('cards', front.id, { level, practiced_at: new Date().toISOString() })
    show(null)
  }

  return (
    <section aria-label="Notecards" className={cn('relative flex min-h-[380px] flex-col', className)}>
      {behind.map((c, i) => (
        <button
          key={i}
          type="button"
          onClick={() => show(c)}
          aria-label={`Bring to front: ${c.front}`}
          className={cn('relative flex h-[84px] shrink-0 items-start justify-between gap-4 rounded-[22px] px-5 pt-3 text-left text-[13px] font-medium text-ink shadow-[0_-8px_18px_-10px_rgb(0_0_0/0.55)] transition-transform hover:-translate-y-1', BAND[i + 3 - behind.length])}
          style={{ marginBottom: PEEK - 84 }}
        >
          <span className="truncate">{c.front}</span>
        </button>
      ))}
      <div className="relative flex min-h-[242px] flex-1 flex-col rounded-[22px] bg-paper p-5 pt-9 text-ink shadow-[0_-10px_22px_-12px_rgb(0_0_0/0.6)]">
        {behind.length > 0 && <Notch className="text-card-3" />}
        <button type="button" onClick={onAdd} aria-label="Add a card" className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-ink text-paper transition-transform hover:scale-105">
          <Plus size={18} strokeWidth={2} />
        </button>
        {!front ? (
          <div className="my-auto pr-10">
            <p className="text-[18px] font-medium">No cards yet</p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink/65">Write what they say on the front and what you say back on the other side.</p>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={front.id + open} initial={{ opacity: 0, rotateX: reduce ? 0 : -12 }} animate={{ opacity: 1, rotateX: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} className="flex flex-1 flex-col">
              <p className="text-[12px] text-ink/60">{open ? 'You say' : 'They say'}</p>
              <p className={cn('mt-2 whitespace-pre-wrap break-words', open ? 'text-[16px] leading-relaxed' : 'pr-8 text-[24px] font-medium leading-tight tracking-[-0.02em]')}>{open ? front.back || 'Nothing on the back yet. Open Cards to write it.' : front.front}</p>
              <div className="mt-auto pt-5">
                {open ? (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => mark(0)} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-ink/20 text-[14px] font-medium hover:bg-ink/5">
                      <RotateCcw aria-hidden size={14} /> Again
                    </button>
                    <button type="button" onClick={() => mark(Math.min(TOP_LEVEL, front.level + 1))} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-medium text-paper hover:bg-black">
                      <Check aria-hidden size={15} /> Got it
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setOpen(true)} className="h-11 w-full rounded-full bg-ink text-[14px] font-medium text-paper hover:bg-black">
                    Turn over
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </section>
  )
}
