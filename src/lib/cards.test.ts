import { expect, test } from 'vitest'
import { bookName, booksIn, bookTitle, newestFirst } from './books'
import { flips, linesBy, nextFlip, soundsLike, type Line } from './cards'

const none = { price: '', clients: 0 }
const line = (l: Partial<Line> & { line: string }): Line => ({ at: '2026-01-01', source: 'card', ...l })
const card = (front: string, back: string) => ({ id: front, front, back })

test('your own words win and stay exactly as written', () => {
  const lines = linesBy([line({ line: 'I’m busy.', was: 'Old app words', sounds: "I'll be quick" })])
  expect(flips([card("I'm busy", 'Old app words')], lines, none)[0].back).toBe('I’ll be quick')
  expect(flips([card("I'm busy", "What I'd say")], lines, none)[0].back).toBe("What I'd say")
  const mine = linesBy([line({ line: "I'm busy", mine: 'Mine', sounds: 'App' })])
  expect(flips([card("I'm busy", 'Old')], mine, none)[0].back).toBe('Mine')
})
test('one card per line, practice lines included, nothing without a back', () => {
  const lines = linesBy([line({ line: 'No thanks', source: 'kit', sounds: 'Sure.' }), line({ line: 'Odd one', source: 'kit', odd: true, sounds: 'x' }), line({ line: 'They said this', source: 'call' }), line({ line: 'A rule', plain: true })])
  const all = flips([card('No thanks.', 'Fair.'), card('Empty', ' '), card('A rule', 'Know it')], lines, none)
  expect(all.map((f) => [f.front, f.back, f.said])).toEqual([['No thanks.', 'Fair.', true], ['A rule', 'Know it', false]])
})
test('nothing untrue: the saved price goes in and old claims come out', () => {
  expect(soundsLike("{It's $|There's a set price}.", none)).toBe("There's a set price.")
  expect(soundsLike("{It's $|There's a set price}.", { price: '$5', clients: 0 })).toBe("It's $5.")
  expect(soundsLike("We're new.", { price: '', clients: 1 })).toBe('')
})
test('every card comes up before one repeats, and never the same one twice in a row', () => {
  const all = ['a', 'b', 'c'].map((front) => ({ front, back: 'x', said: true }))
  const seen = new Set<string>()
  let last = ''
  for (let round = 0; round < 40; round++) {
    const got = all.map(() => {
      const f = nextFlip(all, seen, last)!.front
      expect(f).not.toBe(last)
      return (last = f)
    })
    if (!round) expect(new Set(got).size).toBe(3)
  }
  expect(nextFlip(all.slice(0, 1), new Set(['a']), 'a')?.front).toBe('a')
  expect(nextFlip([], seen)).toBe(null)
})
test('books are kept apart from other areas, newest first', () => {
  const areas = [{ id: '1', name: 'Rules', sort: 0 }, { id: '2', name: bookName(' One '), sort: 1 }, { id: '3', name: bookName('Two'), sort: 2 }]
  expect(booksIn(areas).map(bookTitle)).toEqual(['Two', 'One'])
  const n = (id: string, updated_at: string) => ({ id, updated_at, area_id: null, title: '', body: '' })
  expect(newestFirst([n('a', '2026-01-01'), n('b', '2026-02-01')])[0].id).toBe('b')
})
