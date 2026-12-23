import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { EMPTY, TABLES, type Book, type Table } from './book'
import { supabase } from './supabase'

export type Status = 'loading' | 'ready' | 'missing' | 'error'
type Row<T extends Table> = Book[T][number]
type DbError = { code?: string; message: string } | null

const CACHE = 'life-os:book:v1'
const isMissing = (e: DbError) => Boolean(e && (e.code === 'PGRST205' || e.code === '42P01'))
const PAGE = 1000

/** The columns the app uses, whatever else the table holds. */
const COLUMNS: { [T in Table]: string } = {
  frameworks: 'id,name,description,sort',
  framework_parts: 'id,framework_id,title,say,tip,sort',
  cards: 'id,front,back,level,practiced_at,sort',
  note_areas: 'id,name,sort',
  notes: 'id,area_id,title,body,updated_at',
}

async function readTable(table: Table): Promise<unknown[]> {
  const rows: unknown[] = []
  // the server hands out at most 1,000 rows at a time
  for (;;) {
    const { data, error } = await supabase.from(table).select(COLUMNS[table]).order('id').range(rows.length, rows.length + PAGE - 1)
    if (error) throw Object.assign(new Error(error.message), { missing: isMissing(error) })
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

/** Everything written down, kept in step with the database. Edits show at once and save in the background. */
function useStore(uid: string | undefined) {
  const [book, setBook] = useState<Book>(EMPTY)
  const [status, setStatus] = useState<Status>('loading')
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const pendingRef = useRef(0)

  const reload = useCallback(async () => {
    if (!uid) return
    try {
      const rows = await Promise.all(TABLES.map(readTable))
      const next = Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) as unknown as Book
      setBook(next)
      setStatus('ready')
      setError(null)
      try {
        localStorage.setItem(CACHE, JSON.stringify({ uid, book: next }))
      } catch {
        /* storage full or blocked: the live copy is still on screen */
      }
    } catch (e) {
      if ((e as { missing?: boolean }).missing) return setStatus('missing')
      // offline: show the last copy saved in this browser
      try {
        const c = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
        if (c?.uid === uid) {
          setBook({ ...EMPTY, ...c.book })
          setStatus('ready')
          setError('You seem to be offline. Showing your last saved copy.')
          return
        }
      } catch {
        /* no saved copy */
      }
      setError(e instanceof Error ? e.message : 'Could not load your data.')
      setStatus('error')
    }
  }, [uid])

  useEffect(() => {
    reload()
    // pick up changes made on another device when this tab comes back
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !pendingRef.current) reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  const actions = useMemo(() => {
    /** Show the change now and save it. Resolves false, after going back to the server's copy, if saving fails. */
    const run = async (next: (b: Book) => Book, save: () => Promise<{ error: DbError }[]>): Promise<boolean> => {
      setBook(next)
      setPending(++pendingRef.current)
      try {
        for (const r of await save()) if (r.error) throw new Error(r.error.message)
        setError(null)
        return true
      } catch (e) {
        // reload first: a successful one clears the message
        await reload()
        setError(`That change was not saved${e instanceof Error ? ` (${e.message})` : ''}. Try again.`)
        return false
      } finally {
        setPending(--pendingRef.current)
      }
    }
    const db = (t: Table) => supabase.from(t as string)
    return {
      add<T extends Table>(table: T, rows: Row<T>[]) {
        return run(
          (b) => ({ ...b, [table]: [...b[table], ...rows] }),
          async () => [await db(table).insert(rows as never)],
        )
      },
      /** A framework has to exist before its parts can point at it. */
      addFramework(framework: Book['frameworks'][number], parts: Book['framework_parts']) {
        return run(
          (b) => ({ ...b, frameworks: [...b.frameworks, framework], framework_parts: [...b.framework_parts, ...parts] }),
          async () => {
            const first = await db('frameworks').insert(framework as never)
            return first.error || !parts.length ? [first] : [await db('framework_parts').insert(parts as never)]
          },
        )
      },
      patch<T extends Table>(table: T, id: string, change: Partial<Row<T>>) {
        return run(
          (b) => ({ ...b, [table]: b[table].map((r) => (r.id === id ? { ...r, ...change } : r)) }),
          async () => [await db(table).update(change as never).eq('id', id)],
        )
      },
      /** The database deletes a framework's parts with it, and keeps an area's notes. */
      remove(table: Table, id: string) {
        return run(
          (b) => ({
            ...b,
            [table]: (b[table] as { id: string }[]).filter((r) => r.id !== id),
            ...(table === 'frameworks' && { framework_parts: b.framework_parts.filter((p) => p.framework_id !== id) }),
            ...(table === 'note_areas' && { notes: b.notes.map((n) => (n.area_id === id ? { ...n, area_id: null } : n)) }),
          }),
          async () => [await db(table).delete().eq('id', id)],
        )
      },
      /** Put these rows in this order. */
      reorder(table: 'framework_parts' | 'cards' | 'frameworks', ids: string[], before: { id: string; sort: number }[]) {
        const at = new Map(ids.map((id, i) => [id, i]))
        const moved = before.filter((r) => at.get(r.id) !== r.sort)
        return run(
          (b) => ({ ...b, [table]: (b[table] as { id: string; sort: number }[]).map((r) => ({ ...r, sort: at.get(r.id) ?? r.sort })) }),
          () => Promise.all(moved.map((r) => db(table).update({ sort: at.get(r.id) } as never).eq('id', r.id))),
        )
      },
    }
  }, [reload])

  return { book, status, saving: pending > 0, error, reload, ...actions }
}

export type Store = ReturnType<typeof useStore>
const Ctx = createContext<Store | null>(null)

export function BookProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  return <Ctx.Provider value={useStore(session?.user.id)}>{children}</Ctx.Provider>
}

export function useBook() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useBook outside BookProvider')
  return v
}
