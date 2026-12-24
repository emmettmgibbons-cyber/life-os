/**
 * The pushback practice engine.
 * One move, five kinds. Learn those and any line an owner says has an answer.
 * Pure data and functions. No dependencies, no network, works with no AI.
 */

export type KindKey = 'brushoff' | 'covered' | 'doubt' | 'money' | 'stall' | 'letgo'
export type Call = 'cold' | 'closing'
type Bank = { name: string; under: string; ask: string | null }
export type MoveKey = 'agree' | 'ask' | 'return'
/** One try at one line. `shown` means the card gave the kind away, so it is heard but not spotted. */
export type Try = { line: string; kind: KindKey | null; guess: KindKey | null; moves: Partial<Record<MoveKey, boolean>>; at: string; call?: Call; shown?: boolean; got?: boolean }
/** A line from the person's own cards or a real call. */
export type Extra = { line: string; kind: KindKey | null; call?: Call | null; real?: boolean; unsure?: boolean }
export type Dealt = { line: string; kind: KindKey | null; curveball?: boolean }

/** The move. Same every time, on both kinds of call. */
export const MOVE: { key: MoveKey; name: string; how: string }[] = [
  { key: 'agree',  name: 'Agree',  how: 'Say what is true in it. If they asked you something, answer that first.' },
  { key: 'ask',    name: 'Ask',    how: 'One short question. Then stop.' },
  { key: 'return', name: 'Return', how: 'Back to the one thing you want from this call.' },
]

export const RETURN_TO = { cold: 'the free email', closing: 'the offer, and ask again' }

/**
 * under: what is really going on. ask: the kind's own question. This is the only wording worth knowing by heart.
 * The lines owners say, and how an answer could sound, are private. They load from the account, never from here.
 */
export const KINDS: Record<KindKey, Bank> = {
  brushoff: {
    name: 'Brush-off', under: "They want off the phone. They haven't thought about it yet.",
    ask: 'Is it bad timing, or just not something you need?',
  },
  covered: {
    name: 'Already covered', under: 'They think they have this. Maybe they do. Find out.',
    ask: 'Does it say the same thing to everyone?',
  },
  doubt: {
    name: 'Doubt', under: "They don't know you. Tell the truth first, then ask.",
    ask: 'What would you need to see?',
  },
  money: {
    name: 'Money', under: "It's the price, or they don't believe it'll work. Find out which.",
    ask: "Is it the price, or whether it'll work?",
  },
  stall: {
    name: 'Stall', under: "There's something they haven't said. Go find it, nicely.",
    ask: "What's the main thing you're deciding on?",
  },
  letgo: {
    name: 'Let them go', under: 'This one is a real no, or a bad fit. The good move is to be nice and leave.',
    ask: null,
  },
}

export const ORDER: KindKey[] = ['brushoff', 'covered', 'doubt', 'money', 'stall']

/** For a line that fits nothing. Same move, plainest question there is. */
export const ANYTHING = { agree: 'React like a person. No line, just you.', how: 'One question about what they just said.', ask: 'What makes you say that?', back: 'Go back only if it still fits. Sometimes you wish them well and hang up.', give_up: "Good question. I don't know. I'll find out and tell you when we talk." }

const RULES: [KindKey, RegExp][] = [
  ['brushoff', /on my hip|my hands are full|(i'?m|i am) (driving|teaching|with a client|about to)/],
  ['letgo', /\b(don'?t|do not|stop|never) (ever )?(call|calling|contact|contacting)( me| us| here| this|$|[.!,])|(don'?t|do not|stop) (email|emailing) (me|us)\b|(take|remove) (me|us|this|my|our)\b|lose (my|this|our) number|leave (me|us) alone|(said|told you) no\b|please stop|wait ?list|(?<!not )(completely|totally|fully|all) (full|booked)|don'?t (need|want) (any )?more (people|members|clients)|we'?re (pretty much |really |already )?(full|packed)\b|franchise|corporate (does|handles|decides|runs|controls)|physical therap|medical clinic|just opened/],
  ['doubt', /bad (time|experience|luck) with|(already |we |i )tried|got nothing|burned|vanished|disappeared|rip.?off|ripped (me|us)|charged (me|us)|waste of (time|money)/],
  ['covered', /\b(front desk|receptionist|niece|nephew|daughter|son|cousin|wife|husband|sister|brother|manager)\b.*\b(handles?|does|runs?|sends?|writes?) (all |most )?(of )?(the|our|that|those|it|my)\b|\b(pay|hired|hire|have|got|use|there'?s) (a |an |my |this |our )?(guy|girl|lady|person|someone|somebody|agency|company|kid|team|intern|va)\b/],
  ['money', /how much|\b(no|zero|any|extra|spare) (extra |spare )?cash|\bbroke\b|(make|made|making) rent|\bprice(?!s)|(your|the) prices|\bcosts?\b|expensive|budget|afford|cheap|dollar|\bpay\b|\bbill\b|catch|for free|hundred|money|tight right now|\$\d|slow (season|month)|can'?t add/],
  ['stall', /think (about|on|it)|sit with it|sleep on|get back to you|ask my|talk to my|check with|speak to my|(call|send it to|email) my (manager|partner|assistant|office|husband|wife|sister|accountant)|run (it|this) (by|past)|(ask|tell) (my|the) |my (partner|husband|wife|sister|manager) (decides|and i|has to|would)|(send|email) me (some|the|more|a) ?(info|details|something|link|deck)?|send me something|after the|in the (spring|summer|fall|new year)|next (month|year)|some ?time|see how|not sure|on the fence|weird time|we'?ll see|circle back|maybe|out of town|let (you|me) know|(look|check) (at )?(my|the) (schedule|calendar)|hit you up|chew on|mull|get back to me|(couple|few) (of )?(weeks|months)|does the (books|money)|call you back|reach out/],
  ['covered', /already|software|mindbody|mariana|momence|we use \w+|we'?ve got \w+ for|i (handle|do|write|run) (all |most )?(of )?(that|the|our|my)|automat|newsletter|we (have|got|'ve got) (someone|somebody|a )|handles? (that|it|our)|does (that|our|it|all)|win.?back|we do (that|our|it)|do it (myself|ourselves)|in.?house/],
  ['doubt', /who (have|else|are) you|who is this|who'?s this|what (do|does) (you|your)|what is (this|it)\b|(is|what'?s) this about|get my number|get my (client|member|email)|worked with|how long have you|how old|know (anything|a thing|much) about|what'?s your company|company called|real company|don'?t work|didn'?t work|guarantee|promise|spam|too (much|many|often)|annoy|salesy|creepy|sketchy|desperate|\bai\b|chatgpt|scam|trust|how do (i|we) know|results|reviews|references|proof|see (the|some|any) numbers|nobody comes|legit|legal|sign (something|anything|a contract)|in it for you|hate (those|these|that|marketing|getting)|scheme|sounds like a|makes you (any )?different|website|where are you|office|refund/],
  ['brushoff', /busy|not (today|now)\b|call (me )?back|not interested|no thank|^no+[.! ]*$|^nah\b|not looking|not right now|don'?t need|all set|we'?re good|with a client|on my hip|my hands (are )?full|(baby|toddler|kids?) (is|are|just|here)|teach(ing)?\b|driving|on the (other line|phone)|hold on|in the middle|make it quick|gotta (go|run)|class (is|starts)|sales call|bad time(?! with)|not a good time|no time|have time|only have a|just email me|another time|five of these|called me (last|yesterday|already)/],
]

/**
 * Some lines make the kind's own question sound deaf ("How much is it?" / "Is it the price?").
 * Same kinds, a question that fits what was said. First match wins. start: what to do before asking.
 */
const FITS: [RegExp, KindKey | null, string, string?][] = [
  [/surgery|hospital|flood|died|passed away|funeral|emergency|\bfire\b|sick/, null, 'Is everybody okay?', 'Drop the pitch.'],
  [/who is this|who'?s this|who are you|what (do|does) (you|your)|what is (this|it)\b|(is|what'?s) this about/, 'doubt', 'Is now an okay time?', 'Say your name, what you do in a few words, and that it\'s a cold call.'],
  [/gave you (my|this) number/, null, 'Is there a better one to reach you on?', 'Tell them where you found it.'],
  [/get (my|this) number/, 'doubt', 'Is there a better one to reach you on?', 'Tell them where you found it.'],
  [/get my (client|member|email)/, 'doubt', 'What worries you about it?', "Say exactly what you would see, and what you wouldn't."],
  [/how much|what('?s| is| are) (the|your) (price|cost)|what (does|would|will) (it|this|that) cost|gonna cost/, 'money', 'Does that sound okay, or crazy?', 'Tell them the price, straight.'],
  [/tried|burned|vanished|disappeared|rip.?off|ripped (me|us)|charged (me|us)|got nothing|didn'?t work|don'?t work/, 'doubt', 'What happened?'],
  [/with a client|driving|on my hip|hands are full|teach|class (is|starts)|other line|on the phone|in the middle|make it quick/, 'brushoff', "When's better today?", 'Let them go do that.'],
  [/\b(guy|girl|lady|person|someone|somebody|agency|company|kid|intern|team|va)\b/, 'covered', 'Do they go after new people, or the ones who used to come?'],
  [/ask my|(talk|speak) to my|check with|run (it|this) by|my (partner|husband|wife|sister|manager)/, 'stall', "What do you think they'll ask first?"],
  [/(send|email) me/, 'stall', 'What would you want to know?'],
  [/after the|in the (spring|summer|fall)|next (month|year)|new year/, 'stall', "What's different then?"],
  [/(lost|lose) (a lot|a bunch|so many|people|members|half)|(they|people|members|everyone) (all )?(left|leave|quit|moved)|moved away/, null, 'Does anyone write to them after they go?'],
  [/(getting|get|need|want|on|find) (more )?new (people|clients|members|customers)/, null, 'What happens to the ones who come once and stop?'],
  [/^(i'?m|my|our|we'?re|we (got|do|had|just|lost)) /, null, "How's that going?"],
]
/** They asked something, with or without a question mark. */
const asks = (t: string) => /\?\s*$/.test(t) || /^(who|what|what'?s|how|why|when|where|is this|are you|do you|do i|can you|could you|would you|will you|did you|have you)\b/.test(t)


/** Two lines are the same line if only case or end marks differ: "I'm busy" and "I'm busy." */
export const same = (s: string) => tidy(s).replace(/[.!?,\u2026\s]+$/, '')
const tidy = (s: string) => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()

/** Best guess at the kind from what they said. null means use ANYTHING, never force a kind. */
export function kindOf(text: string): KindKey | null {
  const t = tidy(text)
  if (!t) return null
  for (const [key, re] of RULES) if (re.test(t)) return key
  return null
}

/** For the "What did they say?" box on a live call: the kind and the question. No paragraph to read out. */
export function help(text: string, call: Call = 'cold', known?: KindKey | null): { kind: KindKey | null; name: string; ask: string | null; start: string | null; returnTo: string | null } {
  const t = tidy(text), key = known === undefined ? kindOf(text) : known, k = key ? KINDS[key] : null
  if (key === 'letgo') return { kind: key, name: KINDS.letgo.name, ask: null, start: null, returnTo: null }
  const fit = FITS.find(([re, want]) => (want === key) && re.test(t))
  const start = fit?.[3] ?? (asks(t) ? 'They asked you something. Answer it first, in a few words.' : null)
  return { kind: key, name: k ? k.name : 'New one', ask: fit?.[2] ?? k?.ask ?? (asks(t) ? 'What made you ask?' : ANYTHING.ask), start, returnTo: RETURN_TO[call] }
}

/** The saved wording for a line, ready to show. Null once it stops being true: some answers only hold while the team is new. */
export function soundsLike(saved: string, { price = '', clients = 0 } = {}): string | null {
  const t = tidy(saved)
  const stale = (clients >= 1 && /nobody yet|just starting|we're new|brand new|so new|don't either yet/.test(t)) || (clients >= 2 && /first two/.test(t))
  return stale ? null : fill(saved, price)
}

/** "{it's $|there's a set price}": the first half with the saved price in it, or the second when no price is saved. */
export const fill = (s: string, price: string) => s.replace(/\{([^|}]*)\|([^}]*)\}/g, (_, a: string, b: string) => (price ? a.replace('$', () => price) : b))

/**
 * Quick check with no AI. Finds plain mistakes in what was typed. It cannot tell if an answer is good.
 * Returns the one most important note, or null.
 */
export function quickCheck(text: string, kind?: KindKey | null, clients = 0): string | null {
  const t = tidy(text)
  if (!t) return null
  if (!clients && !/\b(no|any|zero|nobody|haven'?t|don'?t have|first (two|2)) ?(\w+ ){0,2}(clients|studios|gyms|yet)\b|how many|first (two|2) (studios|gyms)/.test(t) && /(many|lots of|several|\d+|all our|our other|a few|some|couple( of)?) (other )?(studios|gyms|clients)|our clients|clients (love|see|got|get)|we'?ve (helped|worked with)|(studios|gyms) we'?ve|proven|(i|we) (promise|guarantee) (you|it|they|that)|definitely (work|come)/.test(t)) return 'Is that true? If you have no clients yet, say "we\'re new" and it gets easier.'
  // Nobody types question marks in a hurry.
  const q = (t.match(/\?/g) || []).length || (/(^|[.,!] ?|\b(yeah|ok|okay|oh|sure|fair|sick|nice|cool|totally|so|and|but) )(is|are|do|does|did|can|could|would|will|what|what'?s|when|where|who|how|why|which|want to)\b/.test(t) ? 1 : 0)
  if (kind === 'letgo') return q ? "That one was a no. Thank them and go, no question." : null
  if (!q) return "There's no question in there. Agree, then ask one thing."
  if (/^(yeah |yes |okay |ok |sure |totally |i (understand|hear you|get (it|that)) ?)?,? ?but\b|\b(understand|hear you|get (it|that)|sense|fair),? but\b/.test(t)) return 'The "but" takes back the agreeing. Stop after the true part.'
  if (q > 2) return 'Too many questions. Pick one and wait.'
  if (t.split(' ').length > 45) return 'Too long for a phone call. Cut it in half.'
  return null
}

/**
 * attempts: [{ line, kind, guess, moves: { agree, ask, return }, at, call, shown }]
 * A kind is known when it works on lines not practiced before, not when one card is right twice.
 */
export type Progress = Record<KindKey, { tried: number; fresh: number; right: number; of: number; known: boolean }>
export function progress(attempts: Try[], need = 5): Progress {
  return Object.fromEntries([...ORDER, 'letgo' as const].map((key) => {
    const mine = attempts.filter((a) => a.kind === key).sort((a, b) => a.at.localeCompare(b.at))
    const seen = new Map<string, number>(), fresh: boolean[] = [] // going back to the offer can wait for their answer, so it isn't needed here
    for (const a of mine) {
      const last = seen.get(same(a.line)) // only a first try shows if the kind is understood
      seen.set(same(a.line), Date.parse(a.at))
      if (a.shown) continue // the kind was on the card (Simple), so it was heard, not spotted
      if (last && Date.parse(a.at) - last < 21 * 864e5) continue // three weeks on, it counts as new again
      fresh.push(a.guess === key && (key === 'letgo' || !!(a.moves?.agree && a.moves?.ask)))
    }
    const lastFive = fresh.slice(-need), right = lastFive.filter(Boolean).length
    return [key, { tried: mine.length, fresh: fresh.length, right, of: need, known: lastFive.length === need && right >= need - 1 }]
  })) as Progress
}

/** Which kinds get mixed up. "You hear Stall and think Brush-off." */
export function mixUp(attempts: Try[]): { heard: KindKey; thought: KindKey; times: number } | null {
  const n: Record<string, number> = {}
  for (const a of attempts.slice(-40)) if (!a.shown && a.kind && a.guess && a.guess !== a.kind) n[`${a.kind}>${a.guess}`] = (n[`${a.kind}>${a.guess}`] || 0) + 1
  const [pair, times] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] ?? []
  if (!pair || times < 2) return null
  const [heard, thought] = pair.split('>') as [KindKey, KindKey]
  return { heard, thought, times }
}

/**
 * Next line. Mixes kinds, leans toward the weakest, prefers words not heard yet, never repeats the last few.
 * scored: the attempts that count toward progress. only: kinds to drill. extra: every line there is to deal: cards, practice lines, real owner lines.
 * curveballs: strange ones that fit no kind, mixed in when given.
 */
export function nextLine(attempts: Try[], { call = 'cold', extra = [], curveballs = [], only = null, scored = attempts, random = Math.random }: { call?: Call; extra?: Extra[]; curveballs?: string[]; only?: KindKey[] | null; scored?: Try[]; random?: () => number } = {}): Dealt | null {
  const recent = attempts.slice(-6).map((a) => same(a.line)), heard = new Map(attempts.map((a) => [same(a.line), a.got]))
  if (curveballs.length && random() < 0.25) {
    const c = curveballs.filter((l) => !recent.includes(same(l)))
    if (c.length) return { line: c[Math.floor(random() * c.length)], kind: null, curveball: true }
  }
  const focus = only && random() < 0.75 ? only : null // a few others stay in, or the drill gives the answer away
  const p = progress(scored), lastKind = attempts.at(-1)?.kind
  const pool: [number, Dealt][] = []
  for (const key of [...ORDER, 'letgo' as const, null]) {
    if (focus && (!key || !focus.includes(key))) continue
    const lines = extra.filter((e) => (e.kind ?? null) === key && (!e.call || e.call === call))
    for (const { line, real } of lines) {
      if (recent.includes(same(line))) continue
      let w = key && key !== 'letgo' ? 1 + (p[key].of - p[key].right) : 2
      if (!heard.has(same(line))) w *= real ? 9 : 3 // something an owner really said comes up soon
      if (heard.get(same(line)) === false) w *= 4 // you said "Again"
      if (key && key === lastKind) w *= 0.3 // same kind in a row gives the answer away
      if (key === 'letgo') w *= 0.8
      pool.push([w, { line, kind: key }])
    }
  }
  if (!pool.length) return only ? nextLine(attempts, { call, extra, scored, random }) : null
  let x = random() * pool.reduce((a, [w]) => a + w, 0)
  for (const [w, item] of pool) if ((x -= w) <= 0) return item
  return pool.at(-1)![1]
}
