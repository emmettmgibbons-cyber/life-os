export type Area = { id: string; name: string; sort: number }
export type Note = { id: string; area_id: string | null; title: string; body: string; updated_at: string }

/** A book is kept as a notes area whose name starts with this, and what you write about it as notes in that area. */
const MARK = 'Book: '
/** Same limits as the database. */
export const MAX_BOOK = 120 - MARK.length
export const MAX_NOTE = 50000
export const isBook = (a: Pick<Area, 'name'>) => a.name.startsWith(MARK)
export const bookTitle = (a: Pick<Area, 'name'>) => a.name.slice(MARK.length)
export const bookName = (title: string) => MARK + title.trim()
export const nextSort = (rows: { sort: number }[]) => rows.reduce((m, r) => Math.max(m, r.sort + 1), 0)
/** The newest book first. */
export const booksIn = (areas: Area[]) => areas.filter(isBook).sort((a, b) => b.sort - a.sort)
export const newestFirst = (notes: Note[]) => [...notes].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
