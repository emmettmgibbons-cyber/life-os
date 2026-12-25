/** The cards: what they say on the front, what you could say on the back. */
export type Card = { id: string; front: string; back: string }
/**
 * What is known about one line. `mine` is your own answer. `sounds` is a better wording for a
 * line that came with the app, and `was` is that app wording exactly: a card that no longer
 * matches it has been changed by you. `plain` is a fact or a rule, not something they say.
 */
export type Line = { at: string; line: string; plain?: boolean; mine?: string; sounds?: string; was?: string; source: 'app' | 'call' | 'box' | 'card' | 'kit'; odd?: boolean }
export type Sales = { price: string; clients: number }
export type Flip = { front: string; back: string; said: boolean }

const tidy = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
/** "I'm busy" and "I’m busy." are one card. */
export const same = (s: string) => tidy(s).replace(/[.!?,\u2026\s]+$/, '')
export const curl = (s: string) => s.replace(/(\w)'(?=\w|\s|$)/g, '$1’').replace(/(^|\s)'(\w)/g, '$1‘$2').replace(/'/g, '’')

/** Newest wins, one per line. */
export function linesBy(rows: Line[]): Map<string, Line> {
  const m = new Map<string, Line>()
  for (const r of rows) {
    const old = m.get(same(r.line))
    if (!old || r.at >= old.at) m.set(same(r.line), r)
  }
  return m
}

/** Nothing that stopped being true, and the saved price in the ones that say it: "{it's $|there's a set price}". */
export function soundsLike(saved: string, { price, clients }: Sales): string {
  const t = tidy(saved)
  if ((clients >= 1 && /nobody yet|just starting|we're new|brand new|so new|don't either yet/.test(t)) || (clients >= 2 && /first two/.test(t))) return ''
  return saved.replace(/\{([^|}]*)\|([^}]*)\}/g, (_, a: string, b: string) => (price ? a.replace('$', () => price) : b))
}

/** Every card with something on the back. Your own words come first, always, and exactly as you wrote them. */
export function flips(cards: Card[], lines: Map<string, Line>, sales: Sales): Flip[] {
  const out = new Map<string, Flip>()
  const put = (front: string, own = '') => {
    const l = lines.get(same(front))
    const mine = l?.mine?.trim() || (own.trim() !== l?.was?.trim() ? own.trim() : '')
    const back = mine || curl(l?.sounds ? soundsLike(l.sounds, sales) : own.trim())
    if (front.trim() && back) out.set(same(front), { front: front.trim(), back, said: !l?.plain })
  }
  for (const c of cards) put(c.front, c.back)
  for (const [key, l] of lines) if ((l.source === 'kit' || l.source === 'call') && !l.odd && !l.plain && !out.has(key)) put(l.line)
  return [...out.values()]
}

/** Any card not seen yet. Once all have been, they start over, but never with the one just shown. */
export function nextFlip(all: Flip[], seen: Set<string>, last = '', random = Math.random): Flip | null {
  let left = all.filter((f) => !seen.has(same(f.front)))
  if (!left.length) {
    seen.clear()
    left = all.filter((f) => same(f.front) !== same(last))
  }
  const f = left[Math.floor(random() * left.length)] ?? all[0] ?? null
  if (f) seen.add(same(f.front))
  return f
}
