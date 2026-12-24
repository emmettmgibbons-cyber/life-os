import { useState } from 'react'
import { askCoach, useCoachOn, type Review } from '../lib/coach'
import type { KindKey } from '../lib/pushback'
import { useLog } from '../lib/log'
import { brief, type Measure } from '../lib/sales'
import { useBook } from '../lib/store'
import { Button, Voice } from '../ui'
import { kindName } from './kinds'
import { AREA, Block, GROW } from './parts'

function useBrief() {
  const { calls, studios, sales } = useLog()
  return () => brief({ now: new Date(), calls, studios, fix: sales.fix, pastFixes: sales.pastFixes, teamTouches: sales.teamTouches, clients: sales.clients, ready: sales.ready })
}

/** Under a card answer you typed. A tap each time, because each one costs a little. */
export function CoachCheck({ line, kind, said, className }: { line: string; kind: KindKey | null; said: string; className?: string }) {
  const on = useCoachOn()
  const { side } = useBook()
  const snapshot = useBrief()
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | { said: string }>('idle')
  if (!on) return null
  if (typeof state === 'object') return <p role="status" className="mt-3 border-l-4 border-ink pl-3 text-[16px] leading-snug">{state.said}</p>
  return (
    <button
      type="button"
      disabled={state !== 'idle'}
      className={className}
      onClick={async () => {
        setState('busy')
        setState((await askCoach('check_answer', snapshot(), `Which call: ${side}\nThe owner said: ${line}\nKind: ${kind ? kindName(kind) : 'new one'}\nI said: ${said}`)) ?? 'failed')
      }}
    >
      {state === 'busy' ? 'Reading it…' : state === 'failed' ? 'The coach can’t answer right now' : 'Ask the coach'}
    </button>
  )
}

const MEASURE: Record<Measure, string> = { owner: 'Getting to the owner', interest: 'Getting a yes to the free email', booking: 'Setting the next call', close: 'Asking for the yes' }

/** Notes on a real call in, one thing to say next time out. */
export function CoachReview() {
  const on = useCoachOn()
  const { side } = useBook()
  const { sales, saveSales } = useLog()
  const snapshot = useBrief()
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [r, setR] = useState<Review | null>(null)
  if (!on) return null
  return (
    <Block title="Go over a call">
      <Voice label="what happened" small>
        <textarea rows={3} value={notes} maxLength={4000} aria-label="What happened on the call?" placeholder="What happened? Write what they said and what you said." onChange={(e) => setNotes(e.target.value)} className={AREA} style={GROW} />
      </Voice>
      <Button
        className="mt-3 h-11"
        disabled={busy || !notes.trim()}
        onClick={async () => {
          setBusy(true)
          setFailed(false)
          const a = await askCoach('review', snapshot(), `Which call: ${side}\nMy notes:\n${notes.trim()}`)
          setBusy(false)
          setR(a?.review ?? null)
          setFailed(!a)
        }}
      >
        {busy ? 'Reading it…' : 'Go over it'}
      </Button>
      <div role="status">
        {failed && <p className="mt-3 text-[14px] text-text-2">The coach can’t answer right now. Your notes are still here. While you wait: what was the last thing they said before it turned?</p>}
        {r?.ask && <p className="mt-4 text-[17px] text-text">{r.ask}</p>}
        {r && !r.ask && (
          <div className="mt-4 flex flex-col gap-3 text-[15px]">
            <p className="text-[17px] text-text">{r.headline}</p>
            {r.they_said && <p className="text-text-2">They said “{r.they_said}”</p>}
            {r.you_said && <p className="text-text-2">You said “{r.you_said}”</p>}
            {r.say_this && (
              <div className="rounded-[16px] bg-paper p-4 text-ink">
                <p className="text-[13px] text-ink/70">Say this next time</p>
                <p className="mt-1 text-[18px] leading-snug">{r.say_this}</p>
              </div>
            )}
            {r.keep && <p className="text-text-2">Keep: {r.keep}</p>}
            {r.say_this && (sales.fix ? sales.fix.words !== r.say_this && <p className="text-[13px] text-text-2">You’re still trying another line. Finish that one first.</p> : <Button className="h-11 self-start" onClick={() => saveSales({ fix: { moment: MEASURE[r.measure], words: r.say_this!, measure: r.measure, setAt: new Date().toISOString() } })}>Try this line on my next calls</Button>)}
          </div>
        )}
      </div>
    </Block>
  )
}
