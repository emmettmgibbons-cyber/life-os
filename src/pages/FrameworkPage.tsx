import { useState } from 'react'
import { go } from '../hooks/useHashRoute'
import { MAX, nextSort, partsOf, type Framework } from '../lib/book'
import { useBook } from '../lib/store'
import { Button } from '../ui'
import { AREA, Back, DeleteButton, Editable, MoveButtons, moved, QUIET_ACTIONS } from './parts'

export function FrameworkPage({ framework: f }: { framework: Framework }) {
  const { book, add, patch, remove, reorder } = useBook()
  const [title, setTitle] = useState('')
  const [confirm, setConfirm] = useState(false)
  const parts = partsOf(book, f.id)
  const ids = parts.map((p) => p.id)

  const addPart = async () => {
    const name = title.trim()
    if (!name) return
    setTitle('')
    if (!(await add('framework_parts', [{ id: crypto.randomUUID(), framework_id: f.id, title: name, say: '', tip: '', sort: nextSort(parts) }]))) setTitle(name)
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
            </div>
          </li>
        ))}
      </ol>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          addPart()
        }}
      >
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX.name} placeholder="Name a new part" aria-label="Name a new part" className={`${AREA} h-10 py-0`} />
        <Button type="submit" className="h-10" disabled={!title.trim()}>
          Add part
        </Button>
      </form>

      <div className="flex min-h-9 flex-wrap items-center gap-2 border-t border-line pt-5">
        {confirm ? (
          <>
            <p className="mr-auto text-[13px] text-text-2">Delete “{f.name}” and all its parts?</p>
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
