import { Plus } from 'lucide-react'
import { useState } from 'react'
import { go, hrefFor } from '../hooks/useHashRoute'
import { bySort, MAX, newestFirst, nextSort, noteTitle } from '../lib/book'
import { cn } from '../lib/cn'
import { dayLabel } from '../lib/format'
import { useBook } from '../lib/store'
import { Button, Quiet } from '../ui'
import { AREA, DeleteButton, Editable } from './parts'

const tab = (on: boolean) => cn('flex h-10 shrink-0 items-center gap-3 rounded-[10px] px-3 text-[14px] transition-colors', on ? 'bg-white/[0.08] text-text' : 'text-text-2 hover:bg-white/[0.04]')

/** Areas on the side, notes in the middle. */
export function NotesPage({ areaId }: { areaId?: string }) {
  const { view: book, add, patch, remove } = useBook()
  const [name, setName] = useState('')
  const areas = bySort(book.note_areas)
  const area = areas.find((a) => a.id === areaId)
  const notes = newestFirst(book.notes).filter((n) => !area || n.area_id === area.id)

  const addArea = async () => {
    const v = name.trim()
    if (!v) return
    const id = crypto.randomUUID()
    setName('')
    if (await add('note_areas', [{ id, name: v, sort: nextSort(areas) }])) go({ page: 'notes', id })
    else setName(v)
  }

  return (
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="min-w-0">
        <nav aria-label="Areas" className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col">
          <a href={hrefFor({ page: 'notes' })} aria-current={!area ? 'page' : undefined} className={tab(!area)}>
            All notes <span className="ml-auto text-[12px] text-muted">{book.notes.length}</span>
          </a>
          {areas.map((a) => (
            <a key={a.id} href={hrefFor({ page: 'notes', id: a.id })} aria-current={a.id === area?.id ? 'page' : undefined} className={tab(a.id === area?.id)}>
              <span className="truncate">{a.name}</span>
              <span className="ml-auto text-[12px] text-muted">{book.notes.filter((n) => n.area_id === a.id).length}</span>
            </a>
          ))}
        </nav>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            addArea()
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX.name} placeholder="New area" aria-label="Name a new area" className={cn(AREA, 'h-9 py-0')} />
          <Button type="submit" aria-label="Add area" disabled={!name.trim()} className="!px-2.5">
            <Plus aria-hidden size={14} />
          </Button>
        </form>
      </aside>

      <div className="min-w-0">
        <header className="mb-5 flex items-center justify-between gap-4">
          <h1 className="min-w-0 flex-1 text-[26px] leading-tight text-text">{area ? <Editable key={area.id} label="area name" value={area.name} max={MAX.name} onSave={async (v) => !v || patch('note_areas', area.id, { name: v })} /> : 'Notes'}</h1>
          <Button variant="primary" onClick={() => go({ page: 'note', id: crypto.randomUUID(), area: area?.id })}>
            <Plus aria-hidden size={14} /> New note
          </Button>
        </header>
        {notes.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {notes.map((n) => (
              <li key={n.id}>
                <a href={hrefFor({ page: 'note', id: n.id })} className="panel flex h-[190px] flex-col p-5 transition-colors hover:border-line-2">
                  <h2 className="truncate text-[16px] text-text">{noteTitle(n)}</h2>
                  <p className="mt-2 line-clamp-4 whitespace-pre-line break-words text-[14px] leading-relaxed text-text-2">{n.body}</p>
                  <p className="mt-auto flex justify-between gap-3 pt-3 text-[12px] text-muted">
                    <span className="truncate">{!area && areas.find((a) => a.id === n.area_id)?.name}</span>
                    <span className="shrink-0">{dayLabel(n.updated_at.slice(0, 10))}</span>
                  </p>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <Quiet title={area ? 'Nothing in this area yet' : 'No notes yet'}>Press New note and start typing. It saves by itself.</Quiet>
        )}
        {area && (
          <div className="mt-6 flex items-center gap-1 text-[13px] text-muted">
            <DeleteButton
              label="this area"
              onDelete={() => {
                remove('note_areas', area.id)
                go({ page: 'notes' })
              }}
            />
            Delete this area. Its notes are kept.
          </div>
        )}
      </div>
    </div>
  )
}
