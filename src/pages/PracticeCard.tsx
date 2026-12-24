import { useEffect, useMemo, useRef } from 'react'
import { hrefFor } from '../hooks/useHashRoute'
import { MAX } from '../lib/book'
import { cn } from '../lib/cn'
import { answerFor, deckOf } from '../lib/deck'
import { getDrill, setDrill, setHand, startDrill, useDrill } from '../lib/drill'
import { useLog } from '../lib/log'
import { nextLine } from '../lib/pushback'
import { useBook } from '../lib/store'
import { Column, SideSwitch } from './bare'
import { curl } from './kinds'
import { Back, Editable } from './parts'
import { DARK, Paper, QUIET_LINK } from './road/bits'

const LINE = 'h-12 rounded-full border border-ink/25 px-5 text-[15px] font-medium transition-colors hover:bg-ink/5'

/** A line from an owner. Answer it out loud, turn it over, say if you got it. No answer is shown before you try. */
export function PracticeCard({ onAdd }: { onAdd: () => void }) {
  const { view: book, side } = useBook()
  const { tries, lines, sales, addTry, saveLine } = useLog()
  const { hand: hands, left, total } = useDrill()
  const box = useRef<HTMLDivElement>(null)
  const deck = useMemo(() => deckOf(book, lines, side), [book, lines, side])
  const hand = hands[side]

  // coming here on your own starts five
  useEffect(() => {
    if (getDrill().left === 0) startDrill(side)
  }, [])
  useEffect(() => {
    if (hand || !left || !deck.length) return
    // with only a few cards everything was seen a moment ago, so any of them will do
    const any = () => {
      const fresh = deck.filter((x) => x.line !== tries.at(-1)?.line)
      return fresh[Math.floor(Math.random() * fresh.length)] ?? deck[0]
    }
    const d = nextLine(tries, { call: side, extra: deck, only: getDrill().only }) ?? any()
    setHand(side, { line: d.line, kind: d.kind, flipped: false })
  }, [hand, left, side, deck])

  /** The reader and the keyboard come along to the next step. */
  const focus = () => window.setTimeout(() => box.current?.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true }), 50)
  // the buttons share a spot, so a double tap would answer for the next card too
  const at = useRef(0)
  const tooSoon = () => Date.now() - at.current < 400 || !(at.current = Date.now())
  const flip = () => {
    if (tooSoon()) return
    setHand(side, { ...hand!, flipped: true })
    focus()
  }
  const say = (got: boolean) => {
    if (tooSoon() || getDrill().hand[side] !== hand) return
    // the kind was never asked, so this doesn't count as spotting it
    addTry({ line: hand!.line, kind: hand!.kind, guess: hand!.kind, moves: {}, call: side, level: 1, said: '', shown: true, got })
    setDrill({ left: left - 1, hand: { ...getDrill().hand, [side]: null } })
    focus()
  }
  const answer = hand && answerFor(hand.line, book, lines, sales)
  const done = total > 0 && left === 0

  return (
    <Column>
      <div className="flex items-center justify-between">
        <Back to={{ page: 'learn' }}>Learn</Back>
        {left > 0 && total > 1 && deck.length > 0 && (
          <span className="text-[14px] text-text-2">
            {total - left + 1} of {total}
          </span>
        )}
      </div>
      <div ref={box}>
        <Paper label="Practice" className="flex min-h-[min(520px,calc(100dvh-250px))] flex-col">
          {!deck.length ? (
            <>
              <h1 className="text-[30px] leading-tight">No cards yet.</h1>
              <p className="mt-3 text-[17px] leading-snug">Write down something an owner says to you.</p>
              <button type="button" onClick={onAdd} className={cn(DARK, 'mt-auto w-full')}>
                Add a card
              </button>
            </>
          ) : done ? (
            <>
              <h1 className="text-[34px] leading-tight tracking-[-0.025em]">Done.</h1>
              <div className="mt-auto grid gap-3">
                <a href={hrefFor({ page: 'home' })} data-start="" className={cn(DARK, 'grid place-items-center')}>
                  Back to Today
                </a>
                <button type="button" onClick={() => tooSoon() || (startDrill(side), focus())} className={LINE}>
                  Do five more
                </button>
              </div>
            </>
          ) : (
            hand && (
              <div key={`${left}${hand.line}${hand.flipped}`} className="flex flex-1 flex-col">
                {!hand.flipped ? (
                  <>
                    <p className="text-[15px] text-ink/70">{side === 'closing' ? 'In a closing meeting, they say' : 'They say'}</p>
                    <h1 id="card-words" className="mt-1.5 text-balance break-words text-[34px] font-medium leading-[1.12] tracking-[-0.025em]">“{curl(hand.line)}”</h1>
                    <p className="mb-3 mt-auto pt-6 text-center text-[15px] text-ink/70">Say your answer out loud.</p>
                    <button type="button" data-start="" aria-describedby="card-words" onClick={flip} className={DARK}>
                      I said it
                    </button>
                  </>
                ) : (
                  <>
                    <p className="break-words text-[15px] text-ink/70">“{curl(hand.line)}”</p>
                    <div id="card-words" className="mt-4 text-[20px] leading-[1.45]">
                      {answer ? (
                        <p className="whitespace-pre-wrap break-words">{answer.mine ? answer.text : curl(answer.text)}</p>
                      ) : (
                        <Editable multiline label="your answer" value="" placeholder="No answer saved for this one. Tap here to write yours." quiet="!text-ink/70" max={MAX.back} onSave={async (mine) => (mine && saveLine(hand.line, { mine }, side), true)} />
                      )}
                    </div>
                    <div className="mt-auto grid grid-cols-2 gap-2.5 pt-6">
                      <button type="button" onClick={() => say(false)} className={LINE}>
                        Again
                      </button>
                      <button type="button" data-start="" aria-describedby="card-words" onClick={() => say(true)} className={DARK}>
                        Got it
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          )}
        </Paper>
      </div>
      {(done || !deck.length) && <SideSwitch />}
      <a href={hrefFor({ page: 'cards', id: 'all' })} className={cn(QUIET_LINK, 'inline-flex items-center self-center')}>
        All your cards
      </a>
    </Column>
  )
}
