/** What the app stores, and the pure logic over it. */
/** The two halves of the app. Null means both. */
export type Side = 'cold' | 'closing'
/** `example` is who the example is about: "a gym". */
export type Framework = { id: string; name: string; description: string; example: string; side: Side | null; sort: number }
/** What to say back to one way they might answer. */
export type Reply = { they: string; you: string }
export type Level = 1 | 2 | 3 | 4
export type Part = { id: string; framework_id: string; level: Level; title: string; goal: string; tip: string; say: string; example: string; replies: Reply[]; sort: number }
export type Card = { id: string; front: string; back: string; level: number; practiced_at: string | null; side: Side | null; sort: number }
export type Area = { id: string; name: string; sort: number }
export type Note = { id: string; area_id: string | null; title: string; body: string; side: Side | null; updated_at: string }
/** One thing worked on, on one day. */
export type Activity = { id: string; day: string; kind: 'note' | 'framework'; item_id: string }
export type Book = { frameworks: Framework[]; framework_parts: Part[]; cards: Card[]; note_areas: Area[]; notes: Note[]; activity: Activity[] }
export type Table = keyof Book

export const EMPTY: Book = { frameworks: [], framework_parts: [], cards: [], note_areas: [], notes: [], activity: [] }
export const TABLES = Object.keys(EMPTY) as Table[]
/** Same limits as the database. */
export const MAX = { name: 120, description: 500, goal: 300, example: 10000, say: 10000, tip: 2000, front: 300, back: 2000, title: 200, body: 50000 }
export const MAX_REPLIES = 12
/** Right answers in a row before a card counts as known. */
export const KNOWN = 2
export const TOP_LEVEL = 3

export const bySort = <T extends { sort: number }>(rows: T[]) => [...rows].sort((a, b) => a.sort - b.sort)
export const nextSort = (rows: { sort: number }[]) => rows.reduce((m, r) => Math.max(m, r.sort + 1), 0)
export const LEVELS: { value: Level; label: string }[] = [
  { value: 1, label: 'Simple' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'Advanced' },
  { value: 4, label: 'Insanely advanced' },
]
export const SIDES: { value: Side; label: string }[] = [
  { value: 'cold', label: 'Cold calls' },
  { value: 'closing', label: 'Closing meetings' },
]
/** The book with only this side in it. Areas and the streak are shared. */
export function onSide(b: Book, side: Side): Book {
  const here = <T extends { side: Side | null }>(rows: T[]) => rows.filter((r) => !r.side || r.side === side)
  return { ...b, frameworks: here(b.frameworks), cards: here(b.cards), notes: here(b.notes) }
}
export const newPart = (p: Pick<Part, 'framework_id' | 'level' | 'title' | 'sort'> & Partial<Part>): Part => ({ id: crypto.randomUUID(), goal: '', tip: '', say: '', example: '', replies: [], ...p })
export const partsOf = (b: Book, frameworkId: string, level?: Level) => bySort(b.framework_parts.filter((p) => p.framework_id === frameworkId && (!level || p.level === level)))
/** The levels a framework has anything written for. */
export const levelsOf = (b: Book, frameworkId: string) => LEVELS.filter((l) => b.framework_parts.some((p) => p.framework_id === frameworkId && p.level === l.value))
export const newestFirst = (notes: Note[]) => [...notes].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
export const noteTitle = (n: Pick<Note, 'title' | 'body'>) => n.title.trim() || n.body.trim().split('\n')[0].slice(0, 80) || 'Untitled'

/**
 * The order to practice in: the cards you know least, then the ones you have
 * not seen for longest. The card you just did never comes straight back.
 */
export function drawOrder(cards: Card[]): Card[] {
  const order = [...cards].sort((a, b) => a.level - b.level || (a.practiced_at ?? '').localeCompare(b.practiced_at ?? '') || a.sort - b.sort)
  const last = cards.reduce<Card | null>((m, c) => (c.practiced_at && (!m || c.practiced_at > m.practiced_at!) ? c : m), null)
  if (last && order.length > 1 && order[0].id === last.id) order.push(order.shift()!)
  return order
}

/** One per line; blank lines and hand-typed "1." or "-" markers dropped. */
export const parseList = (raw: string) =>
  raw
    .split('\n')
    .map((l) => l.replace(/^\s*(?:\d+[.)]\s+|[-*•]\s+)/, '').replace(/\s+/g, ' ').trim().slice(0, MAX.name))
    .filter(Boolean)

const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘'“”"]/g, '')

export type Hit = { kind: 'card' | 'framework' | 'note'; side: Side | null; id: string; title: string; text: string }

/** Everything containing every word typed. Title matches come first; `text` is the part that matched best. */
export function search(b: Book, query: string): Hit[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const count = (t: string) => words.filter((w) => plain(t).includes(w)).length
  const hits: (Hit & { rank: number })[] = []
  const test = (kind: Hit['kind'], { id, side }: { id: string; side: Side | null }, title: string, texts: string[]) => {
    const all = plain([title, ...texts].join('\n'))
    if (!words.every((w) => all.includes(w))) return
    const text = texts.filter((t) => t.trim()).reduce((best, t) => (count(t) > count(best) ? t : best), texts.find((t) => t.trim()) ?? '')
    hits.push({ kind, id, side, title, text, rank: count(title) })
  }
  for (const c of bySort(b.cards)) test('card', c, c.front, [c.back])
  for (const f of bySort(b.frameworks)) test('framework', f, f.name, [f.description, ...partsOf(b, f.id).flatMap((p) => [p.say ? `${p.title}: ${p.say}` : p.title, p.goal, p.tip, p.example, ...p.replies.map((r) => `${r.they}: ${r.you}`)])])
  for (const n of newestFirst(b.notes)) test('note', n, noteTitle(n), n.body.split('\n'))
  return hits.sort((x, y) => y.rank - x.rank).map(({ rank: _, ...h }) => h)
}

/** A plain starting point, offered when there are no frameworks yet. */
export const STARTER = {
  name: 'Cold call',
  description: 'A simple call from hello to a next step. Rewrite every part in your own words.',
  parts: [
    { title: 'Open', say: 'Hi, this is … This is a cold call, so I’ll be quick.', tip: 'Go slower than feels natural.' },
    { title: 'Say why you called', say: '', tip: 'One sentence, in words they would use.' },
    { title: 'Ask one easy question', say: '', tip: 'Then stop talking.' },
    { title: 'Make the offer', say: '', tip: 'Small and easy to say yes to.' },
    { title: 'Book the next step', say: 'Is … good, or …?', tip: 'A day and a time, before you hang up.' },
  ],
}
