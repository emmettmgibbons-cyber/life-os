import type { Side } from './book'
import type { Attempt, CardLevel, Sales } from './deck'
import { dayKey } from './format'
import { KINDS, mixUp, ORDER, progress, type Dealt, type Extra, type KindKey } from './pushback'
import { count, nextAction, weakStep, week, type Logged, type Next, type Studio } from './sales'
import { untried } from './deck'

/** One sentence about what is really going on, and one button that does something about it. */
export type Today = {
  text: string
  more?: string
  button: string
  do: { type: 'cards'; only?: KindKey[]; left?: number; line?: Dealt & { unsure?: boolean }; level?: CardLevel } | { type: 'log'; studio?: Studio; back?: boolean } | { type: 'calls' } | { type: 'note' }
}
type Facts = { now: Date; side: Side; level: CardLevel; tries: Attempt[]; deck: Extra[]; calls: Logged[]; studios: Studio[]; sales: Pick<Sales, 'ready'> }

const ENOUGH = 20
const times = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const clock = (d: string) => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const quote = (s: string) => `“${s.replace(/[.\s]+$/, '')}”`

function aboutStudio(n: Next): Today {
  const s = n.studio!
  const who = s.owner ? `${s.owner} at ${s.name}` : s.name
  const log = { type: 'log' as const, studio: s }
  switch (n.type) {
    case 'closing':
      return { text: `Call ${who}. You set ${clock(s.closingAt!)}.`, button: 'Log how it went', do: log }
    case 'promise':
      return { text: `You told ${who} you’d ${s.promise!.what || 'get back to them'}.`, more: 'Promises come before new calls.', button: 'Open your studios', do: { type: 'calls' } }
    case 'sample_not_sent':
      return { text: `${who} said yes to the free email. It hasn’t gone out yet.`, more: 'Call and offer to stay on the phone while they send it.', button: 'Open your studios', do: { type: 'calls' } }
    case 'no_next_date':
      return { text: `${who} sent the email, and there’s no next call.`, more: 'Pick a day with them.', button: 'Open your studios', do: { type: 'calls' } }
    case 'follow_up':
      return { text: `Check in with ${who} today.`, button: 'Log how it went', do: log }
    default:
      return { text: `${who} said now is a good time to try again.`, button: 'Log how it went', do: log }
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

/** What to practice, from what practice has shown so far. */
function practice({ side, level, tries, deck, now }: Facts): Today {
  const five = { type: 'cards' as const, left: 5 }
  const today = tries.filter((t) => dayKey(t.at) === dayKey(now)).length
  const real = untried(deck, tries)
  if (real.length) {
    const l = real[real.length - 1]
    return { text: `An owner told you ${quote(l.line)}. What would you say now?`, button: 'Try that one', do: { type: 'cards', left: 1, line: { line: l.line, kind: l.kind, unsure: l.unsure } } }
  }
  if (!tries.length) return { text: 'Do five cards and see which kinds you already hear.', more: side === 'cold' ? 'An owner says something. You say what’s going on, then answer out loud.' : 'They push back on the offer. You say what’s going on, then answer out loud.', button: 'Do five cards', do: five }
  if (today >= ENOUGH) return { text: `${today} cards today. That’s plenty.`, more: 'Write down the one that got you, while you still remember it.', button: 'Write it down', do: { type: 'note' } }
  const spotted = tries.filter((t) => !t.shown)
  if (tries.length >= 5 && !spotted.length) return { text: 'You’ve got the hang of the move. Now spot the kind yourself.', more: 'The kinds only fill up when you name them on your own.', button: 'Do five at Medium', do: { ...five, level: 2 } }
  const mix = mixUp(tries)
  if (mix) return { text: `You hear ${KINDS[mix.heard].name} and think ${KINDS[mix.thought].name}. Do five of those.`, more: 'Both kinds will come up, mixed. It feels harder that way, and it sticks better.', button: 'Do those five', do: { ...five, only: [mix.heard, mix.thought] } }
  const p = progress(tries)
  const open = ORDER.filter((k) => !p[k].known)
  if (!open.length) {
    if (level < 4) return { text: 'You can handle all five kinds on lines you’d never heard.', more: 'Make it harder.', button: level < 3 ? 'Try Advanced' : 'Try Super advanced', do: { ...five, level: (level < 3 ? 3 : 4) as CardLevel } }
    return { text: 'You can handle all five kinds. Keep them warm.', button: 'Do five cards', do: five }
  }
  const missed = open.filter((k) => p[k].fresh >= 2 && p[k].right < p[k].fresh).sort((a, b) => p[a].right / p[a].fresh - p[b].right / p[b].fresh)[0]
  if (missed) return { text: `${KINDS[missed].name} is the one that gets you. ${p[missed].right} of your last ${Math.min(5, p[missed].fresh)} new ones.`, button: `Work on ${KINDS[missed].name}`, do: { ...five, only: [missed] } }
  const fresh = open.filter((k) => !p[k].fresh)
  if (fresh.length && fresh.length < 5) return { text: `You haven’t tried ${KINDS[fresh[0]].name} yet.`, more: 'A few others will be mixed in, so you still have to listen.', button: 'Do five cards', do: { ...five, only: [fresh[0]] } }
  const near = open.sort((a, b) => p[b].right - p[a].right)[0]
  if (!p[near].right) return { text: 'Do five more, and name the kind yourself.', more: 'The kinds only fill up when you spot them on your own.', button: 'Do five cards', do: level === 1 ? { ...five, level: 2 } : five }
  return { text: `${KINDS[near].name} is close: ${p[near].right} of 5 new lines.`, button: 'Do five cards', do: { ...five, only: [near] } }
}

export function todayFor(f: Facts): Today {
  const n = nextAction({ now: f.now, calls: f.calls, studios: f.studios, ready: f.sales.ready })
  if (n.studio) return aboutStudio(n)
  // a block is cold calls, and the closing side can't log those
  if (n.type === 'block' && f.side === 'cold') {
    const calls = f.calls.length
    if (n.inThisBlock === 0 && calls && week(f.calls, f.now).calls) return { ...afterBlock(f.calls, f.now), button: 'Start the next 20', do: { type: 'calls' } }
    const real = untried(f.deck, f.tries)
    if (n.inThisBlock === 0 && real.length) return practice(f)
    return n.inThisBlock ? { text: `${times(n.blockLeft!, 'call')} left in this block.`, more: 'Finish it, then stop and look.', button: 'Log a call', do: { type: 'log' } } : { text: 'Twenty calls is one block. Start one.', more: 'Say your opener out loud once first.', button: 'Go to calls', do: { type: 'calls' } }
  }
  return practice(f)
}
