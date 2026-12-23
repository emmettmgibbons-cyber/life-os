import { useEffect, useRef, useState, type FormEvent } from 'react'
import { go } from '../hooks/useHashRoute'
import { bySort, MAX, nextSort, parseList, STARTER } from '../lib/book'
import { useBook } from '../lib/store'
import { Button, Field, Input, Segmented, Select } from '../ui'
import { AREA, GROW } from './parts'

export type Kind = 'note' | 'card' | 'framework'

/** One place to write anything down, from any page. */
export function QuickAdd({ start, onClose }: { start: Kind; onClose: () => void }) {
  const { book, add, addFramework } = useBook()
  const [kind, setKind] = useState<Kind>(start)
  const [text, setText] = useState('')
  const [area, setArea] = useState('')
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [name, setName] = useState('')
  const [parts, setParts] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDialogElement>(null)

  // the browser's own dialog keeps focus inside, closes on Esc, and returns focus afterwards
  useEffect(() => {
    const d = box.current
    if (d && !d.open) d.showModal()
  }, [])

  const save = async (work: Promise<boolean>, then?: () => void) => {
    setBusy(true)
    setFailed(false)
    const ok = await work
    setBusy(false)
    // stay open with everything still typed in
    if (!ok) return setFailed(true)
    then?.()
    box.current?.close()
  }

  const saveFramework = (f: { name: string; description: string; parts: { title: string; say: string; tip: string }[] }) => {
    const id = crypto.randomUUID()
    save(
      addFramework(
        { id, name: f.name, description: f.description, sort: nextSort(book.frameworks) },
        f.parts.map((p, sort) => ({ id: crypto.randomUUID(), framework_id: id, level: 1 as const, replies: [], ...p, sort })),
      ),
      () => go({ page: 'framework', id }),
    )
  }

  const ok = { note: text, card: front, framework: name }[kind].trim()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!ok || busy) return
    if (kind === 'note') save(add('notes', [{ id: crypto.randomUUID(), area_id: area || null, title: '', body: text.trim(), updated_at: new Date().toISOString() }]))
    else if (kind === 'card') save(add('cards', [{ id: crypto.randomUUID(), front: front.trim(), back: back.trim(), level: 0, practiced_at: null, sort: nextSort(book.cards) }]))
    else saveFramework({ name: name.trim(), description: '', parts: parseList(parts).map((title) => ({ title, say: '', tip: '' })) })
  }

  return (
    <dialog ref={box} aria-label="Add" onClose={onClose} className="m-auto w-[calc(100%-32px)] max-w-[460px] rounded-[var(--radius-card)] border border-line-2 bg-surface-2 p-5 text-text backdrop:bg-black/60 max-sm:mt-4">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <Segmented
            id="add"
            label="What to add"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'note', label: 'Note' },
              { value: 'card', label: 'Card' },
              { value: 'framework', label: 'Framework' },
            ]}
          />
        </div>
        {kind === 'note' && (
          <>
            <Field label="Note">
              <textarea autoFocus rows={5} value={text} maxLength={MAX.body} onChange={(e) => setText(e.target.value)} placeholder="Where did the call turn? What will you say there next time?" className={AREA} style={GROW} />
            </Field>
            {book.note_areas.length > 0 && (
              <Field label="Area">
                <Select value={area} onChange={(e) => setArea(e.target.value)}>
                  <option value="">No area</option>
                  {bySort(book.note_areas).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </>
        )}
        {kind === 'card' && (
          <>
            <Field label="They say">
              <Input autoFocus value={front} maxLength={MAX.front} onChange={(e) => setFront(e.target.value)} placeholder="Not interested" />
            </Field>
            <Field label="You say">
              <textarea rows={3} value={back} maxLength={MAX.back} onChange={(e) => setBack(e.target.value)} className={AREA} style={GROW} />
            </Field>
          </>
        )}
        {kind === 'framework' && (
          <>
            <Field label="What situation is it for?">
              <Input autoFocus value={name} maxLength={MAX.name} onChange={(e) => setName(e.target.value)} placeholder="They want a discount" />
            </Field>
            <Field label="Parts, one per line (you can add more later)">
              <textarea rows={4} value={parts} onChange={(e) => setParts(e.target.value)} placeholder={'Pause\nAsk what they are comparing it to\nAsk for the yes again'} className={AREA} style={GROW} />
            </Field>
            {!book.frameworks.length && (
              <button type="button" disabled={busy} onClick={() => saveFramework(STARTER)} className="self-start text-[13px] text-text-2 underline underline-offset-4 hover:text-text">
                Or start from a basic cold call
              </button>
            )}
          </>
        )}
        {failed && (
          <p role="alert" className="text-[13px] text-neg">
            Not saved. Check your connection and try again.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => box.current?.close()}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!ok || busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
