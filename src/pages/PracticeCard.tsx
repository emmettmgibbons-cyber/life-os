import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCardLevel } from '../hooks/useCardLevel'
import { LEVELS, type Side } from '../lib/book'
import { cn } from '../lib/cn'
import { answerFor, deckOf, kindFor, oddOnes, type CardLevel } from '../lib/deck'
import { getDrill, handFor, setDrill, setHand, useDrill, type Hand } from '../lib/drill'
import { useLog } from '../lib/log'
import { ANYTHING, KINDS, MOVE, nextLine, quickCheck, RETURN_TO, same, type KindKey, type MoveKey } from '../lib/pushback'
import { useBook } from '../lib/store'
import { sendAfterVoice } from '../lib/voice'
import { Segmented, Voice } from '../ui'
import { CoachCheck } from './Coach'
import { ALL_KINDS, curl, kindColor, KindPick, kindName } from './kinds'
import { GROW } from './parts'

const DARK = 'h-12 rounded-full bg-ink px-5 text-[15px] font-medium text-paper transition-colors hover:bg-black'
const LINE = 'h-12 rounded-full border border-ink/25 px-5 text-[15px] font-medium transition-colors hover:bg-ink/5'
const LINK = 'min-h-11 self-start text-left text-[14px] text-ink/75 underline underline-offset-4 hover:text-ink'
const HELLO_AFTER = 10_000
const DID: Record<MoveKey, (side: Side) => string> = {
  agree: () => 'Agreed with something true',
  ask: () => 'Asked one question, then stopped',
  return: (side) => `Went back to ${side === 'cold' ? 'the free email' : 'the offer'} (can wait)`,
}

/** Ten seconds of nothing, then the owner speaks up. */
function Hello({ since }: { since: number }) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), Math.max(0, HELLO_AFTER - (Date.now() - since)))
    return () => window.clearTimeout(t)
  }, [since])
  return (
    <p role="status" className="min-h-6 text-[17px] font-medium">
      {late && '“Hello?”'}
    </p>
  )
}

/**
 * One line from an owner. Say what is going on, answer out loud in your own
 * words, then be honest about what you did. No answer is shown before you try.
 */
export function PracticeCard({ onAdd, className }: { onAdd: () => void; className?: string }) {
  const { view: book, side } = useBook()
  const { tries, lines, sales, addTry, saveLine } = useLog()
  const { hand: hands, left } = useDrill()
  const [level, setLevel] = useCardLevel()
  const reduce = useReducedMotion()
  const box = useRef<HTMLElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const [kept, setKept] = useState(false)
  const [resort, setResort] = useState(false)
  const deck = useMemo(() => deckOf(book, lines, side), [book, lines, side])
  const hand = hands[side]

  const deal = (at: CardLevel = level) => {
    const d = nextLine(tries, { call: side, extra: deck, curveballs: at === 4 ? oddOnes(lines) : [], only: getDrill().only })
    if (!d) return
    const extra = deck.find((e) => same(e.line) === same(d.line))
    // nobody has said what this one is, so there is no right or wrong yet
    const unsure = Boolean(extra && extra.kind === null && lines.get(same(d.line))?.kind === undefined)
    setHand(side, handFor({ ...d, unsure }, at === 1 && d.kind ? 'say' : 'sort'))
  }
  useEffect(() => {
    if (!hand) deal()
  }, [hand, side])
  // dealt before the saved kinds came in from the account
  useEffect(() => {
    const now = hand?.unsure && hand.step === 'sort' ? kindFor(lines, hand.line) : undefined
    if (now !== undefined) setHand(side, { ...hand!, kind: now, unsure: false })
  }, [lines, hand, side])
  useEffect(() => {
    setKept(false)
    setResort(false)
  }, [hand?.line, hand?.step])

  if (!hand) return <section aria-label="Practice" className={cn('min-h-[420px] rounded-[22px] bg-paper', className)} />

  const set = (change: Partial<Hand>) => setHand(side, { ...hand, ...change })
  /** Moves on, with the reader and the keyboard brought along. */
  const step = (change: Partial<Hand>) => {
    set(change)
    window.setTimeout(() => box.current?.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true }), 30)
  }
  const { kind } = hand
  const simple = level === 1 && kind !== null && !hand.unsure
  const pick = (guess: KindKey | null) => {
    if (hand.unsure) saveLine(hand.line, { kind: guess }, side)
    step({ guess, step: 'say', ...(hand.unsure && { kind: guess }) })
  }
  const log = () => {
    if (hand.logged) return
    addTry({ line: hand.line, kind, guess: simple ? kind : hand.guess, moves: kind === 'letgo' ? {} : hand.ticks, call: side, level, said: hand.said.trim(), ...((simple || hand.unsure) && { shown: true }) })
  }
  const again = () => {
    log()
    step({ step: 'say', said: '', ticks: {}, shown: false, logged: true })
  }
  const next = () => {
    log()
    // one line on its own is not a run
    if (left > 0) setDrill({ left: left - 1, ...(left === 1 && { only: null }) })
    setHand(side, null)
    window.setTimeout(() => box.current?.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true }), 60)
  }
  const refile = (k: KindKey | null) => {
    saveLine(hand.line, { kind: k }, side)
    set({ kind: k, unsure: true })
    setResort(false)
  }

  const done: { line: string; kind: KindKey | null }[] = []
  for (const t of [...tries].reverse()) if ((t.call ?? 'cold') === side && same(t.line) !== same(hand.line) && !done.some((d) => same(d.line) === same(t.line)) && done.push({ line: t.line, kind: t.kind }) === 3) break
  done.reverse()

  const right = hand.guess === kind
  const K = kind ? KINDS[kind] : null
  const hideAsk = level >= 3
  const note = quickCheck(hand.said, kind, sales.clients)
  const answer = answerFor(hand.line, book, lines, sales)
  const inBank = lines.get(same(hand.line))?.source === 'kit'

  return (
    <section ref={box} id="practice" aria-label="Practice" className={cn('flex min-w-0 flex-col', className)}>
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <Segmented
          id="card-level"
          label="How hard"
          value={String(level)}
          onChange={(v) => {
            const l = Number(v) as CardLevel
            setLevel(l)
            // a card you have not answered yet starts over at the new level
            if (hand.step !== 'check' && !hand.logged) l === 4 || l === 1 || hand.step === 'say' ? deal(l) : set({ since: Date.now() })
          }}
          options={LEVELS.map((l) => ({ value: String(l.value), label: l.label }))}
        />
        {left > 0 && <span className="text-[13px] text-text-2">{left} to go</span>}
      </div>

      {Array.from({ length: 3 }, (_, i) => {
        const d = done[i - (3 - done.length)]
        const under = '-mb-6 rounded-t-[22px] shadow-[0_-8px_18px_-10px_rgb(0_0_0/0.55)]'
        // cards still to come are blank: nothing on them gives the kind away
        if (!d) return <span key={i} aria-hidden className={cn('block h-9', under)} style={{ background: ['#a79f90', '#c2b9a7', '#ddd3c0'][i] }} />
        return (
          <button key={i} type="button" onClick={() => setHand(side, handFor(d, level === 1 && d.kind ? 'say' : 'sort'))} aria-label={`Do this one again: ${d.line}`} className={cn('relative block h-[68px] truncate bg-(--k) px-5 pb-6 text-left text-[14px] font-medium text-ink transition-transform hover:-translate-y-1', under)} style={kindColor(d.kind)}>
            {curl(d.line)}
          </button>
        )
      })}
      <div className="relative flex min-h-[420px] flex-col rounded-[22px] bg-paper text-ink shadow-[0_-10px_22px_-12px_rgb(0_0_0/0.6)]" style={kindColor(kind)}>
        <span aria-hidden className={cn('h-2.5 shrink-0 rounded-t-[22px] transition-colors', hand.step === 'sort' ? 'bg-transparent' : 'bg-(--k)')} />
        <button type="button" onClick={onAdd} aria-label="Add a card" className="absolute right-4 top-5 grid size-11 place-items-center rounded-full bg-ink text-paper transition-transform hover:scale-105">
          <Plus size={18} strokeWidth={2} />
        </button>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={hand.line + hand.step + hand.since} initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="flex flex-1 flex-col px-5 pb-5 pt-3">
            <p className="text-[13px] text-ink/70">They say</p>
            <h2 className="mt-1 text-balance break-words pr-12 text-[26px] font-medium leading-tight tracking-[-0.02em]">{curl(hand.line)}</h2>

            {hand.step === 'sort' && (
              <>
                {level === 4 && <Hello since={hand.since} />}
                <p className="mb-3 mt-5 text-[15px]">{hand.unsure ? 'No kind saved for this one yet. What do you think it is?' : 'What’s really going on?'}</p>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_KINDS.map((k, i) => (
                    <button key={k} type="button" data-start={i ? undefined : ''} onClick={() => pick(k)} className={cn('min-h-12 rounded-[14px] px-3.5 py-2 text-left text-[15px] font-medium transition-colors', k === 'letgo' ? 'border border-ink/20 hover:bg-ink/5' : 'bg-[#f0e6d3] hover:bg-[#e7dac1]')}>
                      {KINDS[k].name}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => pick(null)} className={cn(LINK, 'mt-auto pt-3')}>
                  None of these. It’s a new one.
                </button>
              </>
            )}

            {hand.step === 'say' && (
              <form
                ref={form}
                className="flex flex-1 flex-col"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!sendAfterVoice(form.current!)) step({ step: 'check' })
                }}
              >
                <p className="mt-4 rounded-[14px] bg-(--k) px-4 py-3 text-[15px] leading-snug">
                  {K ? (
                    <>
                      <b className="font-semibold">{simple || right ? `${K.name}.` : `It’s ${K.name}.`}</b> {curl(K.under)}
                    </>
                  ) : (
                    <>
                      <b className="font-semibold">{right ? 'Right, a new one.' : 'This one is new.'}</b> It fits none of the kinds. Same move anyway.
                    </>
                  )}
                </p>
                {level === 4 && <div className="mt-2"><Hello since={hand.since} /></div>}
                {kind === 'letgo' ? (
                  <p className="mt-4 text-[16px]">Say it kindly, in one breath. Then hang up.</p>
                ) : (
                  <dl className="mt-4 grid grid-cols-[64px_1fr] gap-x-3 gap-y-2.5 text-[15px] leading-snug">
                    <dt className="font-semibold">{MOVE[0].name}</dt>
                    <dd>{K ? MOVE[0].how : ANYTHING.agree}</dd>
                    <dt className="font-semibold">{MOVE[1].name}</dt>
                    <dd>{!K ? ANYTHING.how : hideAsk ? 'You know this one. One short question, then stop.' : curl(K.ask!)}</dd>
                    <dt className="font-semibold">{MOVE[2].name}</dt>
                    <dd>{K ? `Once they answer, back to ${RETURN_TO[side]}.` : ANYTHING.back}</dd>
                  </dl>
                )}
                <Voice label="your answer" paper className="mt-5">
                  <textarea
                    data-start
                    rows={2}
                    value={hand.said}
                    maxLength={1000}
                    onChange={(e) => set({ said: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        form.current?.requestSubmit()
                      }
                    }}
                    aria-label="Your answer"
                    placeholder="Breathe, then say it out loud your way. Type it if you want it checked."
                    className="w-full resize-none rounded-[14px] border border-ink/25 bg-white/50 px-4 py-3 text-[16px] leading-relaxed text-ink outline-none placeholder:text-ink/65 focus:border-ink"
                    style={GROW}
                  />
                </Voice>
                <button type="submit" className={cn(DARK, 'mt-3 w-full')}>
                  I said it
                </button>
              </form>
            )}

            {hand.step === 'check' && (
              <>
                {hand.said.trim() && (
                  <div className="mt-4">
                    <p className="text-[13px] text-ink/70">You said</p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[18px] leading-snug">{hand.said.trim()}</p>
                  </div>
                )}
                {note && <p className="mt-3 text-[15px] font-medium leading-snug">{curl(note)}</p>}
                {kind === 'letgo' ? (
                  <p className="mt-4 text-[16px] leading-snug">Knowing when to leave is part of this. Nothing else to do here.</p>
                ) : (
                  <>
                    <p className="mb-2 mt-4 text-[15px]">Which ones did you really do?</p>
                    <div className="grid gap-2">
                      {MOVE.map((m, i) => (
                        <button key={m.key} type="button" data-start={i ? undefined : ''} aria-pressed={!!hand.ticks[m.key]} onClick={() => set({ ticks: { ...hand.ticks, [m.key]: !hand.ticks[m.key] } })} className={cn('flex min-h-12 items-center gap-3 rounded-[14px] px-4 py-2 text-left text-[15px] transition-colors', hand.ticks[m.key] ? 'bg-(--k)' : 'bg-[#f0e6d3] hover:bg-[#e7dac1]')}>
                          <span aria-hidden className={cn('size-5 shrink-0 rounded-[6px] border-2 border-ink', hand.ticks[m.key] && 'bg-ink')} />
                          {DID[m.key](side)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {K?.ask && hideAsk && <p className="mt-3 text-[14px] text-ink/75">The question for {K.name}: {curl(K.ask)}</p>}
                {hand.shown && answer && (
                  <div className="mt-4">
                    <p className="text-[13px] text-ink/70">{answer.mine ? 'Your own words, from before' : 'One way it could sound'}</p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[17px] leading-snug">{answer.mine ? answer.text : curl(answer.text)}</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-x-5">
                  {hand.said.trim() && kind !== 'letgo' && <CoachCheck line={hand.line} kind={kind} said={hand.said.trim()} className={LINK} />}
                  {answer && !hand.shown && (
                    <button type="button" onClick={() => set({ shown: true })} className={LINK}>
                      How could it sound?
                    </button>
                  )}
                  {hand.said.trim() && (
                    <button type="button" disabled={kept} onClick={() => (saveLine(hand.line, { mine: hand.said.trim() }, side), setKept(true))} className={cn(LINK, kept && 'no-underline')}>
                      {kept ? 'Kept. It shows first next time.' : 'Keep my answer'}
                    </button>
                  )}
                  {!inBank && (
                    <button type="button" aria-expanded={resort} onClick={() => setResort(!resort)} className={LINK}>
                      Not {kindName(kind).toLowerCase()}?
                    </button>
                  )}
                </div>
                {resort && (
                  <div className="mt-1 rounded-[14px] bg-ink p-3">
                    <KindPick label="Change the kind" value={kind} onPick={refile} />
                  </div>
                )}
                <div className="mt-auto grid grid-cols-[1fr_1.6fr] gap-2 pt-4">
                  <button type="button" onClick={again} className={LINE}>
                    Again
                  </button>
                  <button type="button" data-start={kind === 'letgo' ? '' : undefined} onClick={next} className={DARK}>
                    Next
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}
