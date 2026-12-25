import { useMemo, useRef, useState } from 'react'
import { curl, flips, nextFlip, type Flip } from '../lib/cards'
import { useLog } from '../lib/log'
import { useBook } from '../lib/store'

/** Lives outside the page, so looking at another page and coming back changes nothing. */
const seen = new Set<string>()
let hand: { front: string; flipped: boolean } | null = null

/** What they say. Answer out loud, flip it, next. */
export function Cards() {
  const { cards } = useBook()
  const { lines, sales } = useLog()
  const all = useMemo(() => flips(cards, lines, sales), [cards, lines, sales])
  const [, redraw] = useState(0)
  const at = useRef(0)

  const deal = (f: Flip | null) => (hand = f && { front: f.front, flipped: false })
  const held = all.find((f) => f.front === hand?.front)
  const card = held ?? nextFlip(all, seen)
  if (!held) deal(card)

  const tap = () => {
    // both buttons share a spot, so a double tap would skip a card
    if (Date.now() - at.current < 350) return
    at.current = Date.now()
    if (hand && !hand.flipped) hand = { ...hand, flipped: true }
    else deal(nextFlip(all, seen, hand?.front))
    redraw((n) => n + 1)
  }

  const front = card && (card.said ? `“${curl(card.front)}”` : card.front)
  return (
    <section className="flex flex-1 flex-col rounded-[22px] bg-paper p-6 text-ink">
      <h1 className="sr-only">Cards</h1>
      {card ? (
        <>
          <div aria-live="polite" className="break-words">
            {hand?.flipped ? (
              <>
                <p className="text-[16px] text-ink/70">{front}</p>
                <p className="mt-4 whitespace-pre-wrap text-[22px] leading-[1.4]">{card.back}</p>
              </>
            ) : (
              <p className="text-balance text-[34px] font-medium leading-[1.15] tracking-[-0.025em]">{front}</p>
            )}
          </div>
          <div className="mt-auto pt-6">
            <button type="button" onClick={tap} className="h-14 w-full rounded-full bg-ink text-[17px] font-medium text-paper active:bg-black">
              {hand?.flipped ? 'Next' : 'Flip'}
            </button>
          </div>
        </>
      ) : (
        <p className="text-[26px] font-medium">No cards yet.</p>
      )}
    </section>
  )
}
