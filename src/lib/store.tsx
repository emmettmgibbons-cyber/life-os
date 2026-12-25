import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import type { Area, Note } from './books'
import type { Card } from './cards'
import { supabase } from './supabase'

type Book = { cards: Card[]; note_areas: Area[]; notes: Note[] }
type Table = keyof Book
type Row<T extends Table> = Book[T][number]

const EMPTY: Book = { cards: [], note_areas: [], notes: [] }
const COLUMNS: Record<Table, string> = { cards: 'id,front,back', note_areas: 'id,name,sort', notes: 'id,area_id,title,body,updated_at' }
const TABLES = Object.keys(EMPTY) as Table[]
const CACHE = 'life-os:book:v3'
const PAGE = 1000

async function readTable(table: Table): Promise<unknown[]> {
  const rows: unknown[] = []
  // the server hands out at most 1,000 rows at a time
  for (;;) {
    const { data, error } = await supabase.from(table).select(COLUMNS[table]).order('id').range(rows.length, rows.length + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

/** Cards, books and notes, in step with the account. Edits show at once and save in the background. */
function useStore(uid: string) {
  const [book, setBook] = useState<Book>(EMPTY)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const pending = useRef(0)
  const now = useRef(book)
  now.current = book

  /** `keep` leaves the message on screen alone. */
  const reload = useCallback(async (keep = false) => {
    try {
      const rows = await Promise.all(TABLES.map(readTable))
      const next = Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) as unknown as Book
      setBook(next)
      setStatus('ready')
      if (!keep) setError('')
      try {
        localStorage.setItem(CACHE, JSON.stringify({ uid, book: next }))
      } catch {
        /* storage full or blocked: the live copy is still on screen */
      }
    } catch {
      // offline: show the last copy saved in this browser
      try {
        const c = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
        if (c?.uid === uid) {
          setBook({ ...EMPTY, ...c.book })
          setStatus('ready')
          if (!keep) setError('You seem to be offline.')
          return
        }
      } catch {
        /* no saved copy */
      }
      setStatus('error')
    }
  }, [uid])

  useEffect(() => {
    reload()
    // pick up changes made on another device when this tab comes back
    const onVisible = () => void (document.visibilityState === 'visible' && !pending.current && void reload())
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  const actions = useMemo(() => {
    /** Show the change now and save it. Resolves false, after putting things back, if saving fails. */
    const run = async (next: (b: Book) => Book, save: () => PromiseLike<{ error: unknown }>): Promise<boolean> => {
      const before = now.current
      setBook(next)
      pending.current++
      try {
        if ((await save()).error) throw new Error()
        setError('')
        return true
      } catch {
        setBook(before)
        setError('That did not save. Try again.')
        void reload(true)
        return false
      } finally {
        pending.current--
      }
    }
    return {
      add: <T extends Table>(table: T, row: Row<T>) => run((b) => ({ ...b, [table]: [...b[table], row] }), () => supabase.from(table as string).insert(row as never)),
      patch: <T extends Table>(table: T, id: string, change: Partial<Row<T>>) => run((b) => ({ ...b, [table]: b[table].map((r) => (r.id === id ? { ...r, ...change } : r)) }), () => supabase.from(table as string).update(change as never).eq('id', id)),
      remove: (table: Table, id: string) => run((b) => ({ ...b, [table]: (b[table] as { id: string }[]).filter((r) => r.id !== id) }), () => supabase.from(table).delete().eq('id', id)),
    }
  }, [reload])

  return { ...book, status, error, reload, ...actions }
}

const Ctx = createContext<ReturnType<typeof useStore> | null>(null)
export function BookProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useStore(useAuth().session!.user.id)}>{children}</Ctx.Provider>
}
export function useBook() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useBook outside BookProvider')
  return v
}
