import { useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { bookName, booksIn, bookTitle, MAX_BOOK, MAX_NOTE, newestFirst, nextSort, type Area, type Note } from '../lib/books'
import { useBook } from '../lib/store'

const FIELD = 'w-full resize-none rounded-[16px] border border-line-2 bg-transparent px-4 text-[17px] leading-normal text-text outline-none placeholder:text-text-2 focus:border-white/40'
const LIGHT = 'h-[54px] w-full rounded-full bg-text text-[16px] font-medium text-bg active:bg-white disabled:opacity-60'
const LINE = 'h-[54px] w-full rounded-full border border-line-2 text-[16px] active:bg-white/10'
const TITLE = 'text-balance break-words text-[28px] font-medium leading-tight tracking-[-0.025em]'
const GROW = { fieldSizing: 'content' } as CSSProperties
/** What you were writing, in case you look at another page first. */
const drafts = new Map<string, string>()

/** The books you read. */
export function Books() {
  const { note_areas } = useBook()
  const books = booksIn(note_areas)
  const [adding, setAdding] = useState(false)
  if (adding || !books.length) return <AddBook first={!books.length} close={() => setAdding(false)} />
  return (
    <>
      <h1 className="sr-only">Books</h1>
      {books.map((b) => (
        <a key={b.id} href={`#/book/${b.id}`} className="min-h-[130px] break-words rounded-[20px] border-l-[14px] border-[#d9ccb2] bg-paper px-5 py-[22px] text-[25px] font-medium leading-tight tracking-[-0.02em] text-ink">
          {bookTitle(b)}
        </a>
      ))}
      <button type="button" onClick={() => setAdding(true)} className={LINE}>
        Add a book
      </button>
    </>
  )
}

function AddBook({ first, close }: { first: boolean; close: () => void }) {
  const { note_areas, add } = useBook()
  const [name, setName] = useState(drafts.get('') ?? (first ? 'The 48 Laws of Power' : ''))
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    drafts.set('', name)
    const id = crypto.randomUUID()
    const ok = await add('note_areas', { id, name: bookName(name), sort: nextSort(note_areas) })
    setBusy(false)
    if (!ok) return
    drafts.delete('')
    location.hash = `#/book/${id}`
  }
  return (
    <form onSubmit={submit} className="grid gap-3.5">
      <h1 className={TITLE}>Add a book</h1>
      <input aria-label="Name of the book" placeholder="Name of the book" autoFocus={!first} required value={name} maxLength={MAX_BOOK} onChange={(e) => setName(e.target.value)} className={`${FIELD} h-14`} />
      <button disabled={busy} className={LIGHT}>
        Add it
      </button>
      {!first && (
        <button type="button" onClick={() => (drafts.delete(''), close())} className={LINE}>
          Cancel
        </button>
      )}
    </form>
  )
}

/** One book: a box to write in, and what you wrote, newest first. */
export function BookPage({ area }: { area: Area }) {
  const { notes: all, add, patch, remove } = useBook()
  const [text, setText] = useState(drafts.get(area.id) ?? '')
  const [busy, setBusy] = useState(false)
  const [naming, setNaming] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const notes = newestFirst(all.filter((n) => n.area_id === area.id))
  const type = (v: string) => (setText(v), drafts.set(area.id, v))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (busy) return
    if (!body) return box.current?.focus()
    setBusy(true)
    // still in the box until it is really saved, but coming back to this page can't save it twice
    drafts.delete(area.id)
    const ok = await add('notes', { id: crypto.randomUUID(), area_id: area.id, title: '', body, updated_at: new Date().toISOString() })
    setBusy(false)
    type(ok ? '' : body)
  }
  return (
    <>
      {naming ? (
        <Change
          label="Name of the book"
          value={bookTitle(area)}
          max={MAX_BOOK}
          line
          save={(v) => patch('note_areas', area.id, { name: bookName(v) })}
          // a book with notes in it stays, so they can't be lost with it
          remove={notes.length ? undefined : () => remove('note_areas', area.id).then((ok) => (ok && (location.hash = '#/books'), ok))}
          close={() => setNaming(false)}
        />
      ) : (
        <h1 className={TITLE}>
          <button type="button" title="Change the name" onClick={() => setNaming(true)} className="min-h-11 w-full cursor-text text-left">
            {bookTitle(area)}
          </button>
        </h1>
      )}
      <form onSubmit={submit} className="grid gap-3.5">
        <textarea ref={box} aria-label="Write a note" placeholder="Write a note" value={text} readOnly={busy} maxLength={MAX_NOTE} onChange={(e) => type(e.target.value)} className={`${FIELD} min-h-[100px] py-3.5`} style={GROW} />
        <button disabled={busy} className={LIGHT}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </form>
      {notes.length > 0 && (
        <ul aria-label="Your notes" className="divide-y divide-line border-t border-line">
          {notes.map((n) => (
            <OneNote key={n.id} note={n} />
          ))}
        </ul>
      )}
    </>
  )
}

function OneNote({ note }: { note: Note }) {
  const { patch, remove } = useBook()
  const [open, setOpen] = useState(false)
  return (
    <li className="py-1">
      {open ? (
        <Change label="Change this note" value={note.body} max={MAX_NOTE} save={(body) => patch('notes', note.id, { body })} remove={() => remove('notes', note.id)} close={() => setOpen(false)} />
      ) : (
        <button type="button" title="Change this note" onClick={() => setOpen(true)} className="min-h-11 w-full cursor-text whitespace-pre-wrap break-words py-2.5 text-left text-[17px] leading-normal">
          {note.title.trim() && <span className="block font-medium">{note.title}</span>}
          {note.body}
        </button>
      )}
    </li>
  )
}

/** What a note or a name turns into when you tap it. */
function Change({ label, value, max, line, save, remove, close }: { label: string; value: string; max: number; line?: boolean; save: (v: string) => Promise<boolean>; remove?: () => Promise<boolean>; close: () => void }) {
  const [text, setText] = useState(value)
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const run = async (job: () => Promise<boolean>) => {
    if (busy) return
    setBusy(true)
    const ok = await job()
    setBusy(false)
    if (ok) close()
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const v = text.trim()
        if (!v || v === value) close()
        else run(() => save(v))
      }}
      className="grid gap-3 py-2"
    >
      <textarea
        autoFocus
        rows={1}
        aria-label={label}
        value={text}
        maxLength={max}
        onFocus={(e) => e.target.setSelectionRange(text.length, text.length)}
        onChange={(e) => setText(line ? e.target.value.replace(/\n/g, ' ') : e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close()
          if (line && e.key === 'Enter') (e.preventDefault(), e.currentTarget.form!.requestSubmit())
        }}
        className={`${FIELD} py-3`}
        style={GROW}
      />
      <div className="flex gap-3">
        <button disabled={busy} className={LIGHT}>
          Save
        </button>
        {remove && (
          <button type="button" disabled={busy} onClick={() => (sure ? run(remove) : setSure(true))} className={LINE}>
            {sure ? 'Delete it?' : 'Delete'}
          </button>
        )}
      </div>
    </form>
  )
}
