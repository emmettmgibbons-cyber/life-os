import { expect, test } from 'vitest'
import { bookName, bookTitle, isBook, plainAreas, plainNotes } from './books'
import { noTape } from './noTapes'

test('a book is an area with a mark on it, and stays off the Notes page', () => {
  const a = { id: 'b', name: bookName(' The 48 Laws of Power '), sort: 0 }
  const b = { id: 'n', name: 'Bookkeeping', sort: 1 }
  expect([isBook(a), bookTitle(a), isBook(b)]).toEqual([true, 'The 48 Laws of Power', false])
  expect(plainAreas([a, b])).toEqual([b])
  const n = (id: string, area_id: string | null) => ({ id, area_id, title: '', body: 'x', side: null, updated_at: '' })
  expect(plainNotes([n('1', 'b'), n('2', 'n'), n('3', null)], [a, b]).map((x) => x.id)).toEqual(['2', '3'])
})
test('tapes go, and the rest still reads right', () => {
  expect(noTape('Make your new tape')).toBe('Say your opener out loud')
  expect(noTape('Run it all, then make Tape 2')).toBe('Run it all')
  expect(noTape('Read, test, new tape')).toBe('Read, test')
  expect(noTape('Make a tape')).toBe('')
  expect(noTape('Record just yourself saying your opener, five times. Slow, then fast.')).toBe('Say your opener, five times. Slow, then fast.')
  expect(noTape('Keep the real one and name it Tape 1. You’ll record the same opener later.')).toBe('You’ll say the same opener later.')
  expect(noTape('They asked about our track record. Say so.')).toBe('They asked about our track record. Say so.')
  expect(noTape('Tape 1 is saved, and you can name what needs work.')).toBe('You can name what needs work.')
  expect(noTape('You play one back and it sounds calm.')).toBe('You say it and it sounds calm.')
  expect(noTape('In 67,149 recorded meetings, people paused.')).toBe('In 67,149 recorded meetings, people paused.')
})
