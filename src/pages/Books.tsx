import { useRef, useState, type FormEvent } from 'react'
import { go, hrefFor } from '../hooks/useHashRoute'
import { bySort, MAX, newestFirst, nextSort, type Area } from '../lib/book'
import { bookName, bookTitle, isBook, MAX_BOOK } from '../lib/books'
import { useBook } from '../lib/store'
import { sendAfterVoice } from '../lib/voice'
import { Button, Voice } from '../ui'
import { Column, Title } from './bare'
import { AREA, Back, DeleteButton, Editable, GROW } from './parts'

const SAVE = 'h-12 w-full !rounded-full !text-[15px]'
/** The name you typed, in case saving it fails. */
let typed: string | null = null
/** What you were writing, in case you look at another page first. */
const drafts = new Map<string, string>()

/** The books you read. Tap one to write about it. */
export function Books() {
  const { book } = useBook()
  const books = bySort(book.note_areas.filter(isBook)).reverse()
  const [adding, setAdding] = useState(false)
  if (adding || !books.length) return <AddBook first={!books.length} close={() => setAdding(false)} />
  return (
    <Column>
      <Title>Books</Title>
      <ul className="grid gap-4">
        {books.map((b) => {
          const n = book.notes.filter((x) => x.area_id === b.id).length
          return (
            <li key={b.id}>
              <a href={hrefFor({ page: 'book', id: b.id })} className="flex min-h-[140px] flex-col rounded-[22px] border-l-[14px] border-[#d9ccb2] bg-paper p-5 text-ink transition-transform hover:-translate-y-0.5">
                <span className="text-balance break-words text-[25px] font-medium leading-tight tracking-[-0.02em]">{bookTitle(b)}</span>
                <span className="mt-auto pt-5 text-[14px] text-ink/70">{n ? `${n} ${n === 1 ? 'note' : 'notes'}` : 'No notes yet'}</span>
              </a>
            </li>
          )
        })}
      </ul>
      <Button onClick={() => setAdding(true)} className={SAVE}>
        Add a book
      </Button>
    </Column>
  )
}

function AddBook({ first, close }: { first: boolean; close: () => void }) {
  const { book, add } = useBook()
  const [name, setName] = useState(typed ?? (first ? 'The 48 Laws of Power' : ''))
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || sendAfterVoice(form.current!) || !name.trim()) return
    setBusy(true)
    typed = name
    const id = crypto.randomUUID()
    const ok = await add('note_areas', [{ id, name: bookName(name), sort: nextSort(book.note_areas) }])
    setBusy(false)
    if (!ok) return
    typed = null
    go({ page: 'book', id })
  }
  return (
    <Column>
      {!first && (
        <button type="button" onClick={close} className="min-h-11 self-start text-[14px] text-text-2 hover:text-text">
          ‹ Books
        </button>
      )}
      <Title>Add a book</Title>
      <form ref={form} onSubmit={submit} className="grid gap-4">
        <Voice label="the book’s name" kind="line" small>
          <label className="grid gap-2 text-[15px] text-text-2">
            What’s it called?
            <input autoFocus={!first} value={name} maxLength={MAX_BOOK} onChange={(e) => setName(e.target.value)} className={`${AREA} h-12 py-0 !text-[17px]`} />
          </label>
        </Voice>
        <Button type="submit" variant="primary" disabled={!name.trim() || busy} className={SAVE}>
          Add it
        </Button>
      </form>
    </Column>
  )
}

/** One book: a box to write in, and what you wrote, newest first. */
export function BookPage({ area }: { area: Area }) {
  const { book, add, patch, remove } = useBook()
  const [text, setText] = useState(() => drafts.get(area.id) ?? '')
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const notes = newestFirst(book.notes.filter((n) => n.area_id === area.id))
  const type = (v: string) => (setText(v), drafts.set(area.id, v))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (busy || sendAfterVoice(form.current!) || !body) return
    setBusy(true)
    // still in the box until they are really saved, but coming back to this page can't save them twice
    drafts.delete(area.id)
    const ok = await add('notes', [{ id: crypto.randomUUID(), area_id: area.id, title: '', body, side: null, updated_at: new Date().toISOString() }])
    setBusy(false)
    type(ok ? '' : body)
  }
  return (
    <Column>
      <div className="grid gap-1">
        <Back to={{ page: 'books' }}>Books</Back>
        <Title>
          <Editable label="book name" value={bookTitle(area)} max={MAX_BOOK} onSave={async (v) => !v || patch('note_areas', area.id, { name: bookName(v) })} />
        </Title>
      </div>
      <form ref={form} onSubmit={submit} className="grid gap-3">
        <Voice label="note">
          <textarea aria-label="Write a note" placeholder="Write a note" rows={3} value={text} readOnly={busy} maxLength={MAX.body} onChange={(e) => type(e.target.value)} className={`${AREA} min-h-24 !rounded-[16px] !px-4 !py-3 !text-[17px]`} style={GROW} />
        </Voice>
        <Button type="submit" variant="primary" disabled={!text.trim() || busy} className={SAVE}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </form>
      {notes.length > 0 && (
        <ul aria-label="Your notes" className="divide-y divide-line border-t border-line">
          {notes.map((n) => (
            <li key={n.id} className="flex items-start gap-2 py-4">
              <div className="min-w-0 flex-1">
                {n.title.trim() && <p className="mb-1 text-[17px] font-medium text-text">{n.title}</p>}
                <Editable multiline label="note" value={n.body} max={MAX.body} onSave={async (body) => !body || patch('notes', n.id, { body })} className="text-[17px] leading-relaxed text-text" />
              </div>
              <DeleteButton label="this note" onDelete={() => remove('notes', n.id)} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-1 text-[13px] text-text-2">
        <DeleteButton
          label="this book"
          onDelete={async () => {
            if (await remove('note_areas', area.id)) go({ page: 'books' })
          }}
        />
        Remove this book. Its notes move to Notes.
      </div>
    </Column>
  )
}
