import { useState } from 'react'
import { go, hrefFor } from '../hooks/useHashRoute'
import { bySort, MAX, newestFirst, nextSort, noteTitle } from '../lib/book'
import { plainAreas, plainNotes } from '../lib/books'
import { cn } from '../lib/cn'
import { dayLabel } from '../lib/format'
import { useBook } from '../lib/store'
import { Button, Quiet } from '../ui'
import { Column, Title } from './bare'
import { AREA, Back, DeleteButton, Editable } from './parts'
import { Reveal } from './Pushback'

const FEW = 12
const chip = (on: boolean) => cn('flex h-11 shrink-0 items-center rounded-full border px-4 text-[14px] transition-colors', on ? 'border-text bg-text text-bg' : 'border-line-2 text-text hover:bg-white/[0.06]')

/** Every note as one plain list, newest first. */
export function NotesPage({ areaId }: { areaId?: string }) {
  const { book, add, patch, remove } = useBook()
  const [name, setName] = useState('')
  const [all, setAll] = useState(false)
  const areas = plainAreas(bySort(book.note_areas))
  const area = areas.find((a) => a.id === areaId)
  const notes = newestFirst(plainNotes(book.notes, book.note_areas)).filter((n) => !area || n.area_id === area.id)

  const addArea = async () => {
    const v = name.trim()
    if (!v) return
    const id = crypto.randomUUID()
    setName('')
    if (await add('note_areas', [{ id, name: v, sort: nextSort(book.note_areas) }])) go({ page: 'notes', id })
    else setName(v)
  }

  return (
    <Column>
      <div className="grid gap-1">
        <Back to={{ page: 'learn' }}>Learn</Back>
        <Title>{area ? <Editable key={area.id} label="area name" value={area.name} max={MAX.name} onSave={async (v) => !v || patch('note_areas', area.id, { name: v })} /> : 'Notes'}</Title>
      </div>
      <Button variant="primary" onClick={() => go({ page: 'note', id: crypto.randomUUID(), area: area?.id })} className="h-12 !rounded-full !text-[15px]">
        New note
      </Button>
      {areas.length > 0 && (
        <nav aria-label="Areas" className="no-scrollbar -mx-[var(--page-x)] flex gap-2 overflow-x-auto px-[var(--page-x)]">
          <a href={hrefFor({ page: 'notes' })} aria-current={!area ? 'page' : undefined} className={chip(!area)}>
            All
          </a>
          {areas.map((a) => (
            <a key={a.id} href={hrefFor({ page: 'notes', id: a.id })} aria-current={a.id === area?.id ? 'page' : undefined} className={chip(a.id === area?.id)}>
              {a.name}
            </a>
          ))}
        </nav>
      )}
      {notes.length ? (
        <ul aria-label="Notes" className="divide-y divide-line border-y border-line">
          {notes.slice(0, all ? undefined : FEW).map((n) => (
            <li key={n.id}>
              <a href={hrefFor({ page: 'note', id: n.id })} className="flex min-h-14 items-center gap-4 py-3 text-[17px] text-text">
                <span className="line-clamp-2 min-w-0 flex-1 break-words">{noteTitle(n)}</span>
                <span className="shrink-0 text-[13px] text-text-2">{dayLabel(n.updated_at.slice(0, 10), { month: 'short', day: 'numeric' })}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <Quiet title={area ? 'Nothing in this area yet' : 'No notes yet'}>Press New note and start typing. It saves by itself.</Quiet>
      )}
      {notes.length > FEW && !all && (
        <Button variant="ghost" onClick={() => setAll(true)} className="h-11 !text-[14px]">
          Show all {notes.length}
        </Button>
      )}
      <Reveal label="Change your areas">
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            addArea()
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX.name} placeholder="New area" aria-label="Name a new area" className={cn(AREA, 'h-11 py-0 !text-[16px]')} />
          <Button type="submit" disabled={!name.trim()} className="h-11">
            Add
          </Button>
        </form>
        {area && (
          <div className="mt-3 flex items-center gap-1 text-[13px] text-text-2">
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
      </Reveal>
    </Column>
  )
}
