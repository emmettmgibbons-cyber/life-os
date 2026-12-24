import type { Side } from './book'
import type { Attempt, Sales } from './deck'
import { dayKey } from './format'
import type { Dealt, Extra } from './pushback'
import { count, nextAction, weakStep, week, type Logged, type Next, type Studio } from './sales'
import { untried } from './deck'

/** One sentence about what is really going on, and one button that does something about it. */
export type Today = {
  text: string
  more?: string
  button: string
  /** Nothing has to be done. The button is only there if you want more. */
  done?: boolean
  /** Which kind of call it is about, when it matters. */
  side?: Side
  do: { type: 'cards'; left: number; line?: Dealt } | { type: 'log'; studio?: Studio } | { type: 'calls'; people?: boolean } | { type: 'lesson' }
}
type Facts = { now: Date; side: Side; lesson?: string | null; tries: Attempt[]; deck: Extra[]; calls: Logged[]; studios: Studio[]; sales: Pick<Sales, 'ready'> }

const FIVE = 5
const times = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const clock = (d: string) => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const quote = (s: string) => `“${s.replace(/[.\s]+$/, '')}”`

function aboutStudio(n: Next): Today {
  const s = n.studio!
  const who = s.owner ? `${s.owner} at ${s.name}` : s.name
  const log = { type: 'log' as const, studio: s }
  switch (n.type) {
    case 'closing':
      return { text: `Call ${who}. You set ${clock(s.closingAt!)}.`, button: 'Log how it went', side: 'closing', do: log }
    case 'promise':
      return { text: `You told ${who} you’d ${s.promise!.what || 'get back to them'}.`, more: 'Promises come before new calls.', button: 'Open your list', do: { type: 'calls', people: true } }
    case 'sample_not_sent':
      return { text: `${who} said yes to the free email. It hasn’t gone out yet.`, more: 'Call and offer to stay on the phone while they send it.', button: 'Open your list', do: { type: 'calls', people: true } }
    case 'no_next_date':
      return { text: `${who} sent the email, and there’s no next call.`, more: 'Pick a day with them.', button: 'Open your list', do: { type: 'calls', people: true } }
    case 'follow_up':
      return { text: `Check in with ${who} today.`, button: 'Log how it went', side: 'cold', do: log }
    default:
      return { text: `${who} said now is a good time to try again.`, button: 'Log how it went', side: 'cold', do: log }
  }
}

function afterBlock(calls: Logged[], now: Date): Pick<Today, 'text' | 'more'> {
  const w = weakStep(calls, now, { ready: true })
  const done = `${week(calls, now).calls} calls done this week.`
  if (w.kind === 'dropped') return { text: `${done} ${cap(w.step!.name)} slipped to ${w.step!.text}. It was ${w.step!.past!.text}.`, more: 'That’s the last two weeks next to the ones before.' }
  if (w.kind === 'lowest') return { text: `${done} Your low spot is ${w.step!.name}: ${w.step!.text}.`, more: w.trust.level === 'solid' ? undefined : 'It’s early, so don’t lean on that too hard.' }
  if (w.kind === 'too_early') return { text: `${done} You’ve talked to ${times(count(calls).owners, 'owner')}.`, more: `${w.trust.need} more before the numbers mean much. That cut-off is a guess.` }
  return { text: done }
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** Five cards a day is enough. After that there is nothing left to do. */
function practice({ tries, deck, now }: Facts): Today {
  const real = untried(deck, tries)
  if (real.length) {
    const l = real[real.length - 1]
    return { text: `An owner told you ${quote(l.line)}. What would you say now?`, button: 'Try that one', do: { type: 'cards', left: 1, line: { line: l.line, kind: l.kind } } }
  }
  const today = tries.filter((t) => dayKey(t.at) === dayKey(now)).length
  if (today >= FIVE) return { text: 'That’s all for today.', button: 'Do five more', done: true, do: { type: 'cards', left: FIVE } }
  const left = FIVE - today
  return { text: today ? `${['', 'One', 'Two', 'Three', 'Four'][left]} more ${left === 1 ? 'card' : 'cards'}.` : 'Do five cards.', button: today ? 'Keep going' : 'Start', do: { type: 'cards', left } }
}

export function todayFor(f: Facts): Today {
  const n = nextAction({ now: f.now, calls: f.calls, studios: f.studios, ready: f.sales.ready })
  if (n.studio) return aboutStudio(n)
  if (f.lesson) return { text: f.lesson, more: 'This week’s lesson.', button: 'Open it', do: { type: 'lesson' } }
  if (n.type === 'block') {
    const calls = f.calls.length
    if (n.inThisBlock === 0 && calls && week(f.calls, f.now).calls) return { ...afterBlock(f.calls, f.now), button: 'Start the next 20', side: 'cold', do: { type: 'calls' } }
    const real = untried(f.deck, f.tries)
    if (n.inThisBlock === 0 && real.length) return practice(f)
    return n.inThisBlock ? { text: `${times(n.blockLeft!, 'call')} left in this block.`, more: 'Finish it, then stop and look.', button: 'Log a call', side: 'cold', do: { type: 'log' } } : { text: 'Twenty calls is one block. Start one.', more: 'Say your opener out loud once first.', button: 'Go to calls', side: 'cold', do: { type: 'calls' } }
  }
  return practice(f)
}
