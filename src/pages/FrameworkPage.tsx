import { Plus } from 'lucide-react'
import { useState } from 'react'
import { go } from '../hooks/useHashRoute'
import { useLevel } from '../hooks/useLevel'
import { LEVELS, MAX, MAX_REPLIES, nextSort, partsOf, type Framework, type Level, type Part, type Reply } from '../lib/book'
import { useBook } from '../lib/store'
import { sendAfterVoice } from '../lib/voice'
import { Button, Quiet, Segmented, Voice } from '../ui'
import { AREA, Back, DeleteButton, Editable, MoveButtons, moved, QUIET_ACTIONS } from './parts'

/** What to say back to each way they might answer. */
function Replies({ part, n }: { part: Part; n: number }) {
  const { patch } = useBook()
  const [they, setThey] = useState<string | null>(null)
  const save = (replies: Reply[]) => patch('framework_parts', part.id, { replies })
  const edit = (i: number, change: Partial<Reply>) => save(part.replies.map((r, k) => (k === i ? { ...r, ...change } : r)))
  const submit = async () => {
    const v = they?.trim()
    if (!v) return setThey(null)
    setThey(null)
    if (!(await save([...part.replies, { they: v, you: '' }]))) setThey(v)
  }
  return (
    <div className="mt-4 flex flex-col gap-2">
      {part.replies.length > 0 && (
        <ul aria-label={`Answers to part ${n}`} className="flex flex-col gap-2">
          {part.replies.map((r, i) => (
            <li key={i} className="flex gap-2 rounded-[14px] bg-white/[0.04] py-3 pl-4 pr-2">
              <div className="min-w-0 flex-1">
                <Editable key={`t${r.they}`} label={`answer ${i + 1} to part ${n}`} value={r.they} max={300} onSave={async (v) => !v || edit(i, { they: v })} className="text-[13px] text-card-2" />
                <Editable multiline key={`y${r.you}`} label={`what you say to answer ${i + 1} in part ${n}`} value={r.you} placeholder="What do you say back?" max={1500} onSave={(you) => edit(i, { you })} className="mt-1 text-[15px] leading-relaxed text-text" />
              </div>
              <DeleteButton label={`answer ${i + 1} to part ${n}`} onDelete={() => save(part.replies.filter((_, k) => k !== i))} />
            </li>
          ))}
        </ul>
      )}
      {they !== null ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!sendAfterVoice(e.currentTarget)) submit()
          }}
        >
          <Voice label="if they say" kind="line" small className="flex-1"><input autoFocus value={they} maxLength={300} onChange={(e) => setThey(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setThey(null)} placeholder="If they say…" aria-label={`If they say, in part ${n}`} className={`${AREA} h-9 py-0`} /></Voice>
          <Button type="submit">Add</Button>
        </form>
      ) : (
        part.replies.length < MAX_REPLIES && (
          <button type="button" onClick={() => setThey('')} className="flex h-8 items-center gap-1.5 self-start text-[13px] text-muted transition-colors hover:text-text">
            <Plus aria-hidden size={13} /> If they say…
          </button>
        )
      )}
    </div>
  )
}

export function FrameworkPage({ framework: f }: { framework: Framework }) {
  const { book, add, patch, remove, reorder } = useBook()
  const [title, setTitle] = useState('')
  const [confirm, setConfirm] = useState(false)
  const { level, setLevel, written } = useLevel(f.id)
  const parts = partsOf(book, f.id, level)
  const source = written.filter((l) => l.value !== level).at(-1)
  const ids = parts.map((p) => p.id)

  const addPart = async () => {
    const name = title.trim()
    if (!name) return
    setTitle('')
    if (!(await add('framework_parts', [{ id: crypto.randomUUID(), framework_id: f.id, level, title: name, say: '', tip: '', replies: [], sort: nextSort(parts) }]))) setTitle(name)
  }

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6">
      <header>
        <Back to={{ page: 'frameworks' }}>All frameworks</Back>
        <h1 className="mt-2">
          <Editable label="name" value={f.name} max={MAX.name} onSave={async (name) => !name || patch('frameworks', f.id, { name })} className="text-[28px] leading-tight tracking-[-0.025em] text-text" />
        </h1>
        <div className="mt-1.5">
          <Editable label="description" value={f.description} placeholder="When do you use this?" max={MAX.description} onSave={(description) => patch('frameworks', f.id, { description })} className="text-[15px] leading-relaxed text-text-2" />
        </div>
      </header>

      <div>
        <Segmented id="level" label="Level" value={String(level)} onChange={(v) => setLevel(Number(v) as Level)} options={LEVELS.map((l) => ({ value: String(l.value), label: l.label }))} />
      </div>

      {!parts.length && (
        <div className="flex flex-col items-center">
          <Quiet title={source ? `Nothing at the ${LEVELS[level - 1].label.toLowerCase()} level yet` : 'No parts yet'}>{source ? 'Add a part below, or copy a level you already have and build on it.' : 'Add the first one below.'}</Quiet>
          {source && (
            <Button onClick={() => add('framework_parts', partsOf(book, f.id, source.value).map((p, sort) => ({ ...p, id: crypto.randomUUID(), level, sort })))}>Copy {source.label.toLowerCase()}</Button>
          )}
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {parts.map((p, i) => (
          <li key={p.id} className="panel group flex gap-4 p-5 max-sm:gap-3 max-sm:p-4">
            <span aria-hidden className="num grid size-7 shrink-0 place-items-center rounded-full bg-card-1/20 text-[13px] text-card-1">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-h-7 items-center gap-2">
                <h2 className="min-w-0 flex-1">
                  <Editable label={`title of part ${i + 1}`} value={p.title} max={MAX.name} onSave={async (t) => !t || patch('framework_parts', p.id, { title: t })} className="text-[14px] text-text-2" />
                </h2>
                <span className={QUIET_ACTIONS}>
                  <MoveButtons label={`part ${i + 1}`} first={i === 0} last={i === parts.length - 1} onMove={(dir) => reorder('framework_parts', moved(ids, i, dir), parts)} />
                  <DeleteButton label={`part ${i + 1}`} onDelete={() => remove('framework_parts', p.id)} />
                </span>
              </div>
              <Editable multiline label={`what to say in part ${i + 1}`} value={p.say} placeholder="What do you say?" max={MAX.say} onSave={(say) => patch('framework_parts', p.id, { say })} className="mt-1.5 text-[17px] leading-[1.55] text-text" />
              <Editable multiline label={`tip for part ${i + 1}`} value={p.tip} placeholder="Add a tip" max={MAX.tip} onSave={(tip) => patch('framework_parts', p.id, { tip })} className="mt-3 text-[14px] leading-relaxed text-text-2" />
              {(level === 3 || p.replies.length > 0) && <Replies part={p} n={i + 1} />}
            </div>
          </li>
        ))}
      </ol>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!sendAfterVoice(e.currentTarget)) addPart()
        }}
      >
        <Voice label="new part" kind="line" small className="flex-1"><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX.name} placeholder="Name a new part" aria-label="Name a new part" className={`${AREA} h-10 py-0`} /></Voice>
        <Button type="submit" className="h-10" disabled={!title.trim()}>
          Add part
        </Button>
      </form>

      <div className="flex min-h-9 flex-wrap items-center gap-2 border-t border-line pt-5">
        {confirm ? (
          <>
            <p className="mr-auto text-[13px] text-text-2">Delete “{f.name}” and all its levels?</p>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                remove('frameworks', f.id)
                go({ page: 'frameworks' })
              }}
            >
              Delete
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Keep
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" className="-ml-2.5 !text-muted hover:!text-neg" onClick={() => setConfirm(true)}>
            Delete framework
          </Button>
        )}
      </div>
    </div>
  )
}
