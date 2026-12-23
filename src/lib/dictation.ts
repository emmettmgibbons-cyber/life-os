/** Turning what the browser heard into clean writing. No browser code here, so all of it can be tested. */

/** One stretch of speech. `pause`: a long silence came before it. */
export type Heard = { text: string; pause?: boolean }
export type Style = {
  /** More than one line allowed. */
  lines: boolean
  /** End sentences at long pauses and when you finish. Off for names and titles. */
  sentences: boolean
  /** Done talking, so the last sentence can be closed. */
  done?: boolean
}

/** Words that always go with "period", and ones that do when more follows. */
const PERIOD = /\b(?:trial|grace|probation|notice|payback|pay|billing|renewal|evaluation|cooling[- ]off|(?:an?|the|this|that|any|each|every|per|my|your|our|their)(?: (?:long|short|slow|busy|quiet|first|second|last|same|whole|free|time))?)$/i
/** "a new line of classes", "the question mark over it": things, not commands. */
const THING = /\b(?:an?|the|their|our|your|my|whole|brand)$/i
const WORDS: [RegExp, string][] = [
  [/[,.]?\s*\bnew paragraph\b[,.]?\s*/gi, '\n\n'],
  [/[,.]?\s*\bnew line\b(?! (?:of|item|manager)\b)[,.]?\s*/gi, '\n'],
  [/[,.]?\s*\bbullet point\b[,.]?\s*/gi, '\n- '],
  [/[,.?]?\s*\bquestion mark\b[,.?]?/gi, '?'],
  [/[,.!]?\s*\bexclamation (?:mark|point)\b[,.!]?/gi, '!'],
  [/[,.]?\s*\bfull stop\b[,.]?/gi, '.'],
  [/[,.]?\s*\bsemicolon\b[,.]?/gi, ';'],
  [/[,.]?\s*\bcolon\b[,.]?/gi, ':'],
  [/[,.]?\s*\bcomma\b[,.]?/gi, ','],
]
/** Words from sales that come back spelled wrong. */
const SPELLING: [RegExp, string][] = [
  [/\bb (?:to|2) b\b|\bb2b\b/gi, 'B2B'],
  [/\bb (?:to|2) c\b|\bb2c\b/gi, 'B2C'],
  [/\bc ?r ?m\b/gi, 'CRM'],
  [/\br ?o ?i\b/gi, 'ROI'],
  [/\bk ?p ?i(s?)\b/gi, 'KPI$1'],
  [/\blinkedin\b/gi, 'LinkedIn'],
  [/\bgate keeper(s?)\b/gi, 'gatekeeper$1'],
  [/\bvoice mail(s?)\b/gi, 'voicemail$1'],
  [/\bi(?=$|[\s,.?!;:]|['’](?:m|ll|ve|d)\b)/g, 'I'],
]

/** Spoken marks into real ones, and the spelling fixes. */
function marks(raw: string): string {
  let t = ` ${raw.replace(/\s+/g, ' ').trim()} `
  for (const [find, put] of WORDS) t = t.replace(find, (m: string, at: number, all: string) => (THING.test(all.slice(0, at)) ? m : put))
  t = t.replace(/[,.]?\s*\bperiod\b(?! (?:of|is|was|ends|ended|starts|started)\b)[,.]?/gi, (m: string, at: number, all: string) => (PERIOD.test(all.slice(0, at)) ? m : '.'))
  for (const [find, put] of SPELLING) t = t.replace(find, put)
  return t
    .replace(/[ \t]+([,.?!;:”])/g, '$1')
    .replace(/“\s+/g, '“')
    .replace(/([,?!;”])(?=[A-Za-z“])/g, '$1 ')
    .replace(/ {2,}/g, ' ')
    .replace(/^ +| +$/g, '')
}

const ASKS = /^(?:(?:who|what|why|how|when|where|which)(?:['’]s| (?:is|are|was|were|do|does|did|can|could|would|will|should|has|have|if))\b|(?:is|are|was|were|do|does|did|can|could|would|will|should|have|has|don['’]t|isn['’]t|aren['’]t|won['’]t) (?:you|i|we|they|he|she|it|that|this|there|your|the|my|our)\b)/i
const CARRIES_ON = /^(?:and|but|because|or|which|to|of|with|if|than|as|for|in|on|at|from)\b/i
const lastSentence = (t: string) => t.split(/[.?!]\s+|\n/).at(-1)!.replace(/^- /, '').trim()

/** A sentence never ends on one of these: you stopped to think. */
const UNFINISHED = /\b(?:an?|the|to|of|on|at|with|for|from|in|by|and|but|or|so|because|if|my|his|her|their|our|your|is|are|was|were|about|than|as|like|um|uh)$/i
/** Close the last sentence, if it is long enough to be one. */
function close(t: string): string {
  const s = lastSentence(t)
  if (s.split(/\s+/).length < 3 || UNFINISHED.test(s) || /[.?!,;:”\-–—]$/.test(t.trimEnd())) return t
  return `${t.trimEnd()}${ASKS.test(s) ? '?' : '.'}`
}

const join = (a: string, b: string) => (!a || !b || /[\s“(]$/.test(a) || /^[\s,.?!;:”)]/.test(b) ? a + b : `${a} ${b}`)

const SCRATCH = /[,.]?\s*\bscratch that\b(?! (?:off|from|itch)\b)[,.]?\s*/i
/** What is left after taking back the last sentence, or the last few words of a long run of them. */
function takeBack(t: string): string {
  const body = t.replace(/[.?!,;:\s]+$/, '')
  const cut = Math.max(...[...body.matchAll(/[.?!]\s|\n/g)].map((m) => m.index + 1), 0)
  const words = body.slice(cut).trim().split(/\s+/)
  return (words.length > 12 ? `${body.slice(0, cut)} ${words.slice(0, -5).join(' ')}` : body.slice(0, cut)).trim()
}
/** a.m., U.S., Dr. */
const SHORT = /(?:\b(?:\p{L}\.)+|\b(?:inc|vs|mr|mrs|ms|dr|ltd|co|etc|st)\.)["”]?\s*$/iu
/** Safari starts every stretch with a capital, even in the middle of a sentence. */
const lower = (t: string) => t.replace(/^(?:The|An?|And|But|So|Or|If|To|Then|That|This|They|Their|There|He|She|We|You|Your|It|Its|In|On|At|For|From|With|When|While|Because|After|Before|My|His|Her|Our|What|Which|Who|Where|How|Not|Just|Is|Was|Were|Are|About|By|Of|As|Than)\b/, (w) => w.toLowerCase())

/** Everything said so far as one piece of writing, to sit between `before` and `after`. */
export function compose(heard: Heard[], before: string, after: string, style: Style): string {
  // "scratch that" takes back what came before it: this stretch, or the one before if this one is empty
  const kept: { text: string; pause: boolean }[] = []
  for (const h of heard) {
    const bits = h.text.split(new RegExp(SCRATCH, 'gi'))
    bits.forEach((bit, i) => {
      const text = marks(bit)
      if (text) kept.push({ text, pause: Boolean(h.pause) && i === 0 })
      if (i === bits.length - 1 || !kept.length) return
      const last = kept.at(-1)!
      last.text = takeBack(last.text)
      if (!last.text) kept.pop()
    })
  }
  if (!kept.length) return ''

  let out = ''
  for (const k of kept) {
    if (k.pause && style.sentences && out && !CARRIES_ON.test(k.text) && !/^[,.?!;:]/.test(k.text)) out = close(out)
    out = join(out, !out || /[.?!“][”"]?$|\n(?:- )?$/.test(out) ? k.text : lower(k.text))
  }
  out = out.replace(/\b(?:open|start) quotes?\b[,.]?\s*(.+?)[,\s]*\b(?:close|end|un) ?quotes?\b/gi, '“$1”')
  if (style.done && style.sentences && !after.trim()) out = close(out)
  if (!style.lines) out = out.replace(/\s*\n+(?:- )?\s*/g, ' ').trim()
  out = out.replace(/ *\n */g, '\n').replace(/\n-(?=\S)/g, '\n- ')
  if (!before) out = out.replace(/^\s+/, '')

  // capitals: at the very start, after a finished sentence, and on a new line
  out = out.replace(/([.?!]["”]?\s+|\n(?:- )?)(\p{Ll})/gu, (m, a: string, b: string, at: number, all: string) => (a.startsWith('.') && SHORT.test(all.slice(0, at + 1)) ? m : a + b.toUpperCase()))
  const fresh = !before.trim() || (/(?:[.?!]["”]?\s*|\n(?:- )?\s*)$/.test(before) && !SHORT.test(before))
  if (fresh) out = out.replace(/^((?:- |“)?)(\p{Ll})/u, (_, a: string, b: string) => a + b.toUpperCase())
  else out = lower(out)

  if (before && !/[\s“(]$/.test(before) && !/^[\s,.?!;:”)]/.test(out)) out = ` ${out}`
  if (after && !/^[\s,.?!;:”)]/.test(after) && !/\s$/.test(out)) out += ' '
  return out
}

export const flat = (s: string) => s.trim().toLowerCase().replace(/[.,?!]/g, '')

/**
 * Results that say the same thing again. Some browsers repeat a phrase word for word.
 * Some Android phones repeat everything so far in each new result (`growing`).
 */
export function dedupe(texts: string[], growing: boolean): string[] {
  const out: string[] = []
  for (const t of texts) {
    const last = flat(out.at(-1) ?? '')
    const same = flat(t) === last && (growing || last.split(/\s+/).length > 2)
    if (last && (same || (growing && flat(t).startsWith(`${last} `)))) out[out.length - 1] = t
    else out.push(t)
  }
  return out
}
