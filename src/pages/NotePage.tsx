import { useCallback, useEffect, useRef, useState } from 'react'
import { go } from '../hooks/useHashRoute'
import { bySort, MAX, type Note } from '../lib/book'
import { useBook } from '../lib/store'
import { Button, Select, Voice } from '../ui'
import { Back, DeleteButton, GROW, SidePick } from './parts'

type Draft = Pick<Note, 'title' | 'body' | 'area_id' | 'side'>
const same = (a: Draft, b: Draft) => a.title === b.title && a.body === b.body && a.area_id === b.area_id && a.side === b.side
type State = 'saved' | 'saving' | 'failed'

/** A page to write on. Saves by itself a moment after you stop typing. A new note is created with its first words. */
export function NotePage({ id, areaId }: { id: string; areaId?: string }) {
  const { book, side, setSide, add, patch, remove } = useBook()
  const areas = bySort(book.note_areas)
  const found = book.notes.find((n) => n.id === id)
  const start: Draft = found ?? { title: '', body: '', area_id: areas.some((a) => a.id === areaId) ? areaId! : null, side }
  const [draft, setDraft] = useState<Draft>({ title: start.title, body: start.body, area_id: start.area_id, side: start.side })
  const [state, setState] = useState<State>('saved')

  const latest = useRef(draft)
  latest.current = draft
  const saved = useRef(draft)
  const exists = useRef(Boolean(found))
  const busy = useRef(false)
  const gone = useRef(false)

  /** One save at a time, so a slow connection cannot put them out of order. */
  const flush = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    while (!gone.current && !same(latest.current, saved.current)) {
      const now = latest.current
      if (!exists.current && !now.title.trim() && !now.body.trim()) break
      setState('saving')
      const row = { ...now, updated_at: new Date().toISOString() }
      const ok = exists.current ? await patch('notes', id, row) : await add('notes', [{ id, ...row }])
      if (!ok) {
        busy.current = false
        return setState('failed')
      }
      exists.current = true
      saved.current = now
    }
    busy.current = false
    setState('saved')
  }, [add, patch, id])

  useEffect(() => {
    if (same(draft, saved.current)) return
    const t = window.setTimeout(flush, 700)
    return () => window.clearTimeout(t)
  }, [draft, flush])

  // changed on another device while nothing here is unsaved: show the newer copy
  useEffect(() => {
    if (!found || busy.current || !same(latest.current, saved.current)) return
    const next = { title: found.title, body: found.body, area_id: found.area_id, side: found.side }
    if (same(next, saved.current)) return
    saved.current = next
    setDraft(next)
  }, [found])

  // leaving the page or the app saves straight away
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!gone.current && !same(latest.current, saved.current) && (latest.current.title.trim() || latest.current.body.trim() || exists.current)) e.preventDefault()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('beforeunload', onUnload)
      flush()
    }
  }, [flush])

  return (
    <article className="mx-auto flex max-w-[760px] flex-col">
      <div className="flex items-center justify-between gap-4">
        <Back to={{ page: 'notes', id: draft.area_id ?? undefined }}>{areas.find((a) => a.id === draft.area_id)?.name ?? 'All notes'}</Back>
        <span role="status" className="flex items-center gap-2 text-[13px] text-muted">
          {state === 'failed' ? (
            <>
              <span className="text-neg">Not saved</span>
              <Button size="sm" onClick={flush}>
                Try again
              </Button>
            </>
          ) : state === 'saving' || !same(draft, saved.current) ? (
            'Saving…'
          ) : exists.current ? (
            'Saved'
          ) : (
            ''
          )}
        </span>
      </div>
      <Voice label="title" kind="line" small className="mt-5">
      <textarea
        rows={1}
        value={draft.title}
        maxLength={MAX.title}
        onChange={(e) => setDraft({ ...draft, title: e.target.value.replace(/\n/g, ' ') })}
        placeholder="Title"
        aria-label="Title"
        className="note-title w-full resize-none bg-transparent font-medium leading-tight tracking-[-0.025em] text-text outline-none placeholder:text-muted"
        style={GROW}
      />
      </Voice>
      <Voice label="note" className="mt-4" bar="glass-bar sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 -mx-2 rounded-full border border-line p-1.5 pr-5 sm:bottom-5">
      <textarea
        autoFocus={!found}
        value={draft.body}
        maxLength={MAX.body}
        onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        placeholder="Start writing"
        aria-label="Note"
        className="min-h-[45vh] w-full resize-none bg-transparent text-[16px] leading-[1.7] text-text outline-none placeholder:text-muted"
        style={GROW}
      />
      </Voice>
      <div className="mt-8 flex items-center gap-3 border-t border-line pt-4">
        <div className="min-w-0 flex-1 sm:max-w-[220px]">
          <Select aria-label="Area" value={draft.area_id ?? ''} onChange={(e) => setDraft({ ...draft, area_id: e.target.value || null })}>
            <option value="">No area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </div>
        <SidePick
          label="this note"
          value={draft.side}
          onChange={(s) => {
            setDraft({ ...draft, side: s })
            if (s) setSide(s)
          }}
        />
        <span className="ml-auto" />
        <DeleteButton
          label="this note"
          onDelete={() => {
            gone.current = true
            if (exists.current) remove('notes', id)
            go({ page: 'notes', id: draft.area_id ?? undefined })
          }}
        />
      </div>
    </article>
  )
}
