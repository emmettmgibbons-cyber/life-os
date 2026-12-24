import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { go } from '../hooks/useHashRoute'
import { useLevel } from '../hooks/useLevel'
import { LEVELS, MAX, MAX_REPLIES, newPart, nextSort, partsOf, type Framework, type Level, type Part, type Reply } from '../lib/book'
import { cn } from '../lib/cn'
import { useBook } from '../lib/store'
import { sendAfterVoice } from '../lib/voice'
import { Button, Quiet, Segmented, Voice } from '../ui'
import { curl, Dot } from './kinds'
import { Reveal, useQuestion } from './Pushback'
import { AREA, asTalk, asTips, Back, DeleteButton, Editable, MoveButtons, moved, QUIET_ACTIONS, SidePick, withBlanks } from './parts'

/** The kind's question, above your own words for this one line. */
function Question({ they }: { they: string }) {
  const q = useQuestion(they)
  if (!q) return null
  return (
    <p className="mt-1 flex items-start gap-2 text-[15px] text-text">
      <Dot kind={q.kind} className="mt-1.5" />
      <span>
        <span className="text-text-2">{q.name}.</span> {q.ask ? curl(q.ask) : 'Thank them and go.'}
      </span>
    </p>
  )
}
/** Behind a tap when the question comes first; right there when there is no question. */
function Written({ they, children }: { they: string; children: ReactNode }) {
  return useQuestion(they) ? <Reveal label="What’s written here">{children}</Reveal> : children
}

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
    <div className="mt-2 flex flex-col gap-2">
      {part.replies.length > 0 && (
        <ul aria-label={`Answers to part ${n}`} className="flex flex-col gap-2">
          {part.replies.map((r, i) => (
            <li key={i} className="flex gap-2 rounded-[14px] bg-white/[0.04] py-3 pl-4 pr-2">
              <div className="min-w-0 flex-1">
                <Editable key={`t${r.they}`} label={`answer ${i + 1} to part ${n}`} value={r.they} max={300} onSave={async (v) => !v || edit(i, { they: v })} className="text-[14px] text-text" />
                <Question they={r.they} />
                <Written they={r.they}>
                <Editable multiline key={`y${r.you}`} label={`what you say to answer ${i + 1} in part ${n}`} value={r.you} placeholder="What do you say back?" max={1500} onSave={(you) => edit(i, { you })} className="mt-1 text-[15px] leading-relaxed text-text" />
                </Written>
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

/** The higher the level, the less it shows until you ask. */
function Hidden({ when, label = 'Show the words', paper, children }: { when: boolean; label?: string; paper?: boolean; children: ReactNode }) {
  return when ? <Reveal label={label} paper={paper} className="mt-2">{children}</Reveal> : children
}

/** Wide enough to read, and no lonely last step where it can be helped. */
const GRID: Record<number, string> = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 5: 'sm:grid-cols-2 lg:grid-cols-5', 6: 'sm:grid-cols-2 lg:grid-cols-3', 9: 'sm:grid-cols-2 lg:grid-cols-3' }

export function FrameworkPage({ framework: f }: { framework: Framework }) {
  const { book, add, patch, remove, reorder, setSide } = useBook()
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
    if (!(await add('framework_parts', [newPart({ framework_id: f.id, level, title: name, sort: nextSort(parts) })]))) setTitle(name)
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <Back to={{ page: 'frameworks' }}>All frameworks</Back>
        <h1 className="mt-2">
          <Editable label="name" value={f.name} max={MAX.name} onSave={async (name) => !name || patch('frameworks', f.id, { name })} className="text-[28px] leading-tight tracking-[-0.025em] text-text" />
        </h1>
        <div className="mt-1.5">
          <Editable label="description" value={f.description} placeholder="When do you use this?" max={MAX.description} onSave={(description) => patch('frameworks', f.id, { description })} className="text-[15px] leading-relaxed text-text-2" />
        </div>
        <SidePick
          label="this framework"
          value={f.side}
          onChange={async (side) => {
            if ((await patch('frameworks', f.id, { side })) && side) setSide(side)
          }}
        />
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

      {parts.length > 0 && (
        <section aria-label="The framework">
          <h2 className="mb-3 text-[18px] text-text">The framework</h2>
          <ol className={cn('grid gap-3', GRID[parts.length] ?? 'sm:grid-cols-2 lg:grid-cols-4')}>
            {parts.map((p, i) => (
              <li key={p.id} className="panel group flex min-w-0 flex-col p-4">
                <div className="flex min-h-8 items-center justify-between gap-2">
                  <span aria-hidden className="num text-[13px] text-muted">
                    {i + 1}
                  </span>
                  <span className={QUIET_ACTIONS}>
                    <MoveButtons label={`part ${i + 1}`} first={i === 0} last={i === parts.length - 1} onMove={(dir) => reorder('framework_parts', moved(ids, i, dir), parts)} />
                    <DeleteButton label={`part ${i + 1}`} onDelete={() => remove('framework_parts', p.id)} />
                  </span>
                </div>
                <h3>
                  <Editable label={`title of part ${i + 1}`} value={p.title} max={MAX.name} onSave={async (t) => !t || patch('framework_parts', p.id, { title: t })} className="text-[17px] leading-tight text-text" />
                </h3>
                <Editable multiline label={`goal of part ${i + 1}`} value={p.goal} placeholder="What is it for?" max={MAX.goal} onSave={(goal) => patch('framework_parts', p.id, { goal })} className="mt-1.5 text-[14px] leading-snug text-text" />
                <Hidden when={level === 4}>
                <Editable multiline render={asTips} label={`tip for part ${i + 1}`} value={p.tip} placeholder="Add tips, one per line" max={MAX.tip} onSave={(tip) => patch('framework_parts', p.id, { tip })} className="mt-3 text-[14px] leading-snug text-text-2" />
                <div className="mt-auto pt-3">
                  <Editable multiline render={withBlanks} label={`what to say in part ${i + 1}`} value={p.say} placeholder="What do you say? Put [blanks] in brackets." max={MAX.say} onSave={(say) => patch('framework_parts', p.id, { say })} className="border-t border-line pt-3 text-[15px] leading-[1.6] text-text" />
                </div>
                </Hidden>
              </li>
            ))}
          </ol>
        </section>
      )}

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

      {parts.length > 0 && (
        <section aria-label="Example" className="rounded-[22px] bg-paper p-6 text-ink max-sm:p-4">
          <h2 className="flex flex-wrap items-baseline gap-x-2 text-[18px]">
            Example:
            <span className="min-w-0 flex-1">
              <Editable label="who the example is about" value={f.example} placeholder="who is it about?" quiet="!text-ink/60" max={MAX.name} onSave={(example) => patch('frameworks', f.id, { example })} />
            </span>
          </h2>
          <Hidden when={level >= 3} label="Show the example" paper>
          <ol className="mt-4 grid gap-4">
            {parts.map((p, i) => (
              <li key={p.id} className="grid gap-x-5 gap-y-1 sm:grid-cols-[170px_minmax(0,1fr)]">
                <span className="pt-0.5 text-[13px] text-ink/65">
                  {i + 1}. {p.title}
                </span>
                <Editable multiline render={asTalk} label={`example for part ${i + 1}`} value={p.example} placeholder="Write the real words. Start a line with Them: for their answer." quiet="!text-ink/60" max={MAX.example} onSave={(example) => patch('framework_parts', p.id, { example })} className="text-[16px] leading-relaxed text-ink" />
              </li>
            ))}
          </ol>
          </Hidden>
        </section>
      )}

      {parts.length > 0 && (level >= 3 || parts.some((p) => p.replies.length > 0)) && (
        <section aria-label="If they say">
          <h2 className="mb-1 text-[18px] text-text">If they say…</h2>
          <ol className="grid items-start gap-x-5 lg:grid-cols-2">
            {parts.map((p, i) => (
              <li key={p.id} className="mt-3">
                <p className="text-[13px] text-text-2">
                  {i + 1}. {p.title}
                </p>
                <Replies part={p} n={i + 1} />
              </li>
            ))}
          </ol>
        </section>
      )}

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
