import type { Area, Note } from './book'

/**
 * A book you read is kept as a notes area whose name starts with this, and what you
 * write about it as notes in that area. So it is saved, backed up and searched like every other note.
 */
const MARK = 'Book: '
/** An area's name can be 120 long, and the mark takes some of it. */
export const MAX_BOOK = 120 - MARK.length
export const isBook = (a: Pick<Area, 'name'>) => a.name.startsWith(MARK)
export const bookTitle = (a: Pick<Area, 'name'>) => a.name.slice(MARK.length)
export const bookName = (title: string) => MARK + title.trim()
/** The areas on the Notes page, without the books. */
export const plainAreas = <T extends Pick<Area, 'name'>>(areas: T[]) => areas.filter((a) => !isBook(a))
/** Notes that are not about a book. */
export const plainNotes = (notes: Note[], areas: Area[]) => {
  const books = new Set(areas.filter(isBook).map((a) => a.id))
  return notes.filter((n) => !n.area_id || !books.has(n.area_id))
}
