import { describe, expect, it } from 'vitest'
import { drawOrder, EMPTY, nextSort, noteTitle, parseList, partsOf, search, type Book, type Card, onSide } from './book'

const card = (id: string, level: number, practiced_at: string | null = null, sort = 0): Card => ({ id, front: id, back: '', level, practiced_at, side: null, sort })
const ids = (c: { id: string }[]) => c.map((x) => x.id).join('')

describe('practice order', () => {
  it('starts with the least known, then the longest unseen', () => {
    expect(ids(drawOrder([card('a', 2, '2026-12-01'), card('b', 0, '2026-12-03'), card('c', 0, '2026-12-02'), card('d', 0), card('e', 1, '2026-12-09')]))).toBe('dcbea')
  })
  it('does not repeat the card just missed', () => {
    expect(ids(drawOrder([card('a', 0, '2026-12-09'), card('b', 2, '2026-12-01'), card('c', 3, '2026-12-02')]))).toBe('bca')
  })
  it('copes with one card or none', () => {
    expect(ids(drawOrder([card('a', 0, '2026-12-09')]))).toBe('a')
    expect(drawOrder([])).toEqual([])
  })
  it('keeps the order cards were added in before any practice', () => expect(ids(drawOrder([card('b', 0, null, 1), card('a', 0, null, 0)]))).toBe('ab'))
})

describe('search', () => {
  const b: Book = {
    ...EMPTY,
    cards: [{ ...card('c', 0), front: '“It’s too expensive”', back: 'Compared to what?' }],
    frameworks: [{ id: 'f', name: 'Cold call', description: '', sort: 0, example: '', side: 'cold' }],
    framework_parts: [
      { id: 'p2', framework_id: 'f', goal: '', example: '', level: 1, replies: [{ they: 'We are full', you: 'Nice problem' }], title: 'Price', say: 'Compared to what they pay now', tip: '', sort: 1 },
      { id: 'p1', framework_id: 'f', goal: '', example: '', level: 1, replies: [], title: 'Open', say: 'Hello', tip: 'Slow down', sort: 0 },
    ],
    notes: [{ id: 'n', area_id: null, title: '', body: 'Compared notes with Sam\nCall back Tuesday', updated_at: '2026-12-01', side: 'closing' }],
  }
  it('finds cards, frameworks and notes, and ignores quotes and case', () => {
    expect(search(b, 'ITS EXPENSIVE').map((h) => h.id)).toEqual(['c'])
    expect(ids(search(b, 'compared'))).toBe('ncf') // the untitled note is titled by its first line
  })
  it('needs every word, in any part, and previews the match', () => {
    expect(search(b, 'slow hello')).toMatchObject([{ kind: 'framework', id: 'f' }])
    expect(search(b, 'tuesday')[0].text).toBe('Call back Tuesday')
    expect(search(b, 'we are full')[0].text).toBe('We are full: Nice problem')
    expect(search(b, 'hello zebra')).toEqual([])
    expect(search(b, ' ')).toEqual([])
  })
  it('keeps parts in order', () => expect(partsOf(b, 'f').map((p) => p.title)).toEqual(['Open', 'Price']))
})

it('reads a typed list', () => expect(parseList('1. Open\n\n- Ask why\n 3 questions ')).toEqual(['Open', 'Ask why', '3 questions']))
it('titles notes and numbers new rows', () => {
  expect(noteTitle({ title: ' ', body: '\nFirst line\nmore' })).toBe('First line')
  expect(noteTitle({ title: '', body: '' })).toBe('Untitled')
  expect(nextSort([])).toBe(0)
  expect(nextSort([{ sort: 4 }, { sort: 1 }])).toBe(5)
})

describe('two pages', () => {
  it('shows one side, and what belongs to both', () => {
    const cards = [{ ...card('a', 0), side: 'cold' as const }, { ...card('b', 0), side: 'closing' as const }, card('c', 0)]
    expect(onSide({ ...EMPTY, cards }, 'cold').cards.map((c) => c.id)).toEqual(['a', 'c'])
    expect(onSide({ ...EMPTY, cards }, 'closing').cards.map((c) => c.id)).toEqual(['b', 'c'])
  })
})
