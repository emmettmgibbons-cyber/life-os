/** Which lines get dealt, which kind each one is, and what to show after trying. */
import type { Book, Side } from './book'
import type { Fix, PastFix } from './sales'
import { kindOf, same, soundsLike, type Extra, type KindKey, type Try } from './pushback'

export type CardLevel = 1 | 2 | 3 | 4
export type Attempt = Try & { id: string; level: CardLevel; said: string }
/**
 * What is known about one line an owner says. `kind` null is "a new one"; left out, nobody has said yet.
 * `mine` is your own best answer. `sounds` is a better wording for a line that came with the app, and
 * `was` is that app wording exactly: a card that no longer matches it has been changed by you.
 * A 'kit' line is there to practice on and has no card. `odd` ones fit nothing and only come up on the hardest level.
 */
export type Line = { id: string; at: string; line: string; kind?: KindKey | null; call: Side | null; plain?: boolean; mine?: string; sounds?: string; was?: string; source: 'app' | 'call' | 'box' | 'card' | 'kit'; odd?: boolean }
/** Set in one place, used in answers and by the coach. */
export type Sales = { price: string; ready: boolean; clients: number; teamTouches: number | null; fix: Fix | null; pastFixes: PastFix[] }

/** Newest wins, one per line, whatever the capitals or full stops. */
export function linesBy(rows: Line[]): Map<string, Line> {
  const m = new Map<string, Line>()
  for (const r of rows) {
    const old = m.get(same(r.line))
    if (!old || r.at >= old.at) m.set(same(r.line), r)
  }
  return m
}

/** undefined: not sorted yet. null: fits none of the kinds. */
export const kindFor = (lines: Map<string, Line>, text: string): KindKey | null | undefined => {
  const known = lines.get(same(text))
  return known && known.kind !== undefined ? known.kind : (kindOf(text) ?? undefined)
}

/** Your cards and what owners really said, ready to be dealt. Plain facts stay out. */
/** `unsure` when nobody has said what it is yet, which is not the same as a new kind. */
const sorted = (lines: Map<string, Line>, text: string) => {
  const kind = kindFor(lines, text)
  return { kind: kind ?? null, ...(kind === undefined && { unsure: true }) }
}

export function deckOf(book: Pick<Book, 'cards'>, lines: Map<string, Line>, side: Side): Extra[] {
  const out = new Map<string, Extra>()
  for (const c of book.cards) {
    if (!c.front.trim() || lines.get(same(c.front))?.plain) continue
    out.set(same(c.front), { line: c.front, ...sorted(lines, c.front), call: c.side })
  }
  for (const [key, l] of lines) if (l.source === 'kit' && !l.odd && !l.plain && !out.has(key)) out.set(key, { line: l.line, ...sorted(lines, l.line), call: l.call })
  for (const [key, l] of lines) if (l.source === 'call' && !l.plain) out.set(key, { line: l.line, ...sorted(lines, l.line), call: l.call, real: true })
  return [...out.values()].filter((e) => !e.call || e.call === side)
}

export const oddOnes = (lines: Map<string, Line>) => [...lines.values()].filter((l) => l.source === 'kit' && l.odd).map((l) => l.line)

/** What to show after trying: your own words first, always. */
export function answerFor(text: string, book: Pick<Book, 'cards'>, lines: Map<string, Line>, sales: Pick<Sales, 'price' | 'clients'>): { text: string; mine: boolean } | null {
  const l = lines.get(same(text))
  if (l?.mine) return { text: l.mine, mine: true }
  const back = book.cards.find((c) => same(c.front) === same(text))?.back.trim()
  if (back && back !== l?.was?.trim()) return { text: back, mine: true }
  const sounds = l?.sounds ? soundsLike(l.sounds, sales) : back
  return sounds ? { text: sounds, mine: false } : null
}

/** What owners really said that you have not answered since. */
export const untried = (deck: Extra[], tries: Try[]) => {
  const heard = new Set(tries.map((t) => same(t.line)))
  return deck.filter((e) => e.real && !heard.has(same(e.line)))
}
