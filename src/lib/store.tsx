import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { EMPTY, TABLES, type Activity, type Book, type Table } from './book'
import { today } from './format'
import { supabase } from './supabase'

export type Status = 'loading' | 'ready' | 'missing' | 'error'
type Row<T extends Table> = Book[T][number]
type DbError = { code?: string; message: string } | null

const CACHE = 'life-os:book:v2'
const isMissing = (e: DbError) => Boolean(e && (e.code === 'PGRST205' || e.code === '42P01' || e.code === '42703'))
const PAGE = 1000

/** The columns the app uses, whatever else the table holds. */
const COLUMNS: { [T in Table]: string } = {
  frameworks: 'id,name,description,sort',
  framework_parts: 'id,framework_id,level,title,say,tip,replies,sort',
  cards: 'id,front,back,level,practiced_at,sort',
  note_areas: 'id,name,sort',
  notes: 'id,area_id,title,body,updated_at',
  activity: 'id,day,kind,item_id',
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
  const bookRef = useRef(book)
  bookRef.current = book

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
    /** Count this toward today, once per thing per day, after the change itself is saved. */
    const count = async (kind: Activity['kind'], item_id: string) => {
      const day = today()
      if (bookRef.current.activity.some((a) => a.day === day && a.kind === kind && a.item_id === item_id)) return
      const row: Activity = { id: crypto.randomUUID(), day, kind, item_id }
      setBook((b) => ({ ...b, activity: [...b.activity, row] }))
      const { error } = await db('activity').upsert(row as never, { onConflict: 'user_id,day,kind,item_id', ignoreDuplicates: true })
      if (!error) return
      setBook((b) => ({ ...b, activity: b.activity.filter((a) => a.id !== row.id) }))
      setError('Your change is saved, but it did not count toward your streak. Make one more edit to try again.')
    }
    const counted = async (saved: Promise<boolean>, kind: Activity['kind'] | false, id: string) => {
      const ok = await saved
      if (ok && kind) count(kind, id)
      return ok
    }
    const KIND: Partial<Record<Table, Activity['kind']>> = { notes: 'note', frameworks: 'framework', framework_parts: 'framework' }
    return {
      add<T extends Table>(table: T, rows: Row<T>[]) {
        return counted(
          run(
            (b) => ({ ...b, [table]: [...b[table], ...rows] }),
            async () => [await db(table).insert(rows as never)],
          ),
          KIND[table] ?? false,
          rows[0].id,
        )
      },
      /** A framework has to exist before its parts can point at it. */
      addFramework(framework: Book['frameworks'][number], parts: Book['framework_parts']) {
        return counted(
          run(
            (b) => ({ ...b, frameworks: [...b.frameworks.filter((f) => f.id !== framework.id), framework], framework_parts: [...b.framework_parts, ...parts] }),
            async () => {
              // the same id again when you retry, so a half-saved try is finished, not copied
              const first = await db('frameworks').upsert(framework as never)
              if (first.error || !parts.length) return [first]
              const rest = await db('framework_parts').insert(parts as never)
              if (rest.error) await db('frameworks').delete().eq('id', framework.id)
              return [rest]
            },
          ),
          'framework',
          framework.id,
        )
      },
      patch<T extends Table>(table: T, id: string, change: Partial<Row<T>>) {
        // filing a note in another area is not writing
        const old = bookRef.current.notes.find((n) => n.id === id)
        const c = change as Partial<Book['notes'][number]>
        const wrote = !old || (c.title ?? old.title) !== old.title || (c.body ?? old.body) !== old.body
        return counted(
          run(
            (b) => ({ ...b, [table]: b[table].map((r) => (r.id === id ? { ...r, ...change } : r)) }),
            async () => [await db(table).update(change as never).eq('id', id)],
          ),
          (wrote && KIND[table]) || false,
          id,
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
        return counted(
          run(
            (b) => ({ ...b, [table]: (b[table] as { id: string; sort: number }[]).map((r) => ({ ...r, sort: at.get(r.id) ?? r.sort })) }),
            () => Promise.all(moved.map((r) => db(table).update({ sort: at.get(r.id) } as never).eq('id', r.id))),
          ),
          (moved.length > 0 && KIND[table]) || false,
          moved[0]?.id,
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
