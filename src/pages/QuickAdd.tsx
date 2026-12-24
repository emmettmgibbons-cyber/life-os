import { CornerDownRight, ListOrdered, NotebookPen, Phone, WalletCards, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { levelFor, rememberLevel } from '../hooks/useLevel'
import { go, type Route } from '../hooks/useHashRoute'
import { bySort, LEVELS, MAX, MAX_REPLIES, nextSort, parseList, newPart, partsOf, SIDES, STARTER, type Level, type Part, type Side } from '../lib/book'
import { cn } from '../lib/cn'
import { useLog } from '../lib/log'
import { kindOf, type KindKey } from '../lib/pushback'
import type { Studio } from '../lib/sales'
import { useBook } from '../lib/store'
import { sendAfterVoice } from '../lib/voice'
import { Button, Field, Input, Segmented, Select, Voice } from '../ui'
import { KindPick } from './kinds'
import { LogCall } from './LogCall'
import { AREA, GROW, ICON } from './parts'

export type Kind = 'call' | 'note' | 'card' | 'framework'
/** Said after saving: what happened, and where to find it. */
export type Saved = { text: string; to?: Route; undo?: () => void }

const NEW = 'new'
const BLANK = { text: '', area: '', front: '', back: '', kind: undefined as KindKey | null | undefined, into: '', level: 0, what: 'part' as 'part' | 'reply', title: '', say: '', after: '', part: '', they: '', you: '', name: '', parts: '', side: 'cold' as Side | '' }
export type Draft = typeof BLANK

const KINDS = [
  { value: 'call' as const, label: 'Call', hint: 'How it went', icon: Phone },
  { value: 'note' as const, label: 'Note', hint: 'Something you learned', icon: NotebookPen },
  { value: 'card' as const, label: 'Card', hint: 'Something they say', icon: WalletCards },
  { value: 'framework' as const, label: 'Framework', hint: 'What to say, in order', icon: ListOrdered },
]

/** One of a few, all of them in view. */
function Choices({ legend, name, value, onChange, options }: { legend: string; name: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <fieldset className="min-w-0">
      <legend className="label mb-1.5">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-8 max-w-full cursor-pointer items-center rounded-full border border-line px-3 text-[13px] text-text-2 transition-colors hover:border-line-2 has-checked:border-text has-checked:bg-text has-checked:text-bg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
            <input type="radio" className="sr-only" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span className="truncate">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** The framework as it will look, with the new words already in their place. */
function Preview({ parts, children, at }: { parts: Part[]; at: number; children: ReactNode }) {
  const here = useRef<HTMLLIElement>(null)
  useEffect(() => {
    // only the list itself scrolls, never the box around it
    const li = here.current
    const list = li?.parentElement
    if (li && list) list.scrollTop = li.offsetTop - list.clientHeight / 2 + li.clientHeight / 2
  }, [at, parts.length])
  const rows = parts.map((p, i) => (
    <li key={p.id} className="flex gap-2.5 px-3 py-1.5 text-[13px] text-muted">
      <span className="num w-4 shrink-0 text-right">{i < at ? i + 1 : i + 2}</span>
      <span className="min-w-0 truncate">{p.title}</span>
    </li>
  ))
  rows.splice(
    at,
    0,
    <li key="new" ref={here} className="flex gap-2.5 bg-paper/10 px-3 py-2 text-[13px] text-text">
      <span className="num w-4 shrink-0 text-right text-paper">{at + 1}</span>
      {children}
    </li>,
  )
  return (
    <ol aria-label="Where it will go" className="thin-scroll relative max-h-[168px] shrink-0 overflow-y-auto rounded-[12px] border border-line py-1">
      {rows}
    </ol>
  )
}

/** One place to write anything down, from any page. */
export function QuickAdd({ start, about, page, kept, onClose, onSaved }: { start: Kind; about?: Studio; page: Route; kept: RefObject<Draft | null>; onClose: () => void; onSaved: (s: Saved) => void }) {
  const { book, view, side, add, addFramework, patch, reorder } = useBook()
  const { saveLine } = useLog()
  const frameworks = bySort(view.frameworks)
  const areas = bySort(book.note_areas)
  const [kind, setKind] = useState<Kind>(start)
  const [d, setD] = useState<Draft>(() => {
    const old = kept.current ?? BLANK
    // start where you already are, at the level that page shows
    return {
      ...old,
      side,
      level: 0,
      what: old.they || old.you ? 'reply' : 'part',
      after: '',
      part: '',
      area: page.page === 'notes' && areas.some((a) => a.id === page.id) ? page.id! : old.area,
      into: page.page === 'framework' && frameworks.some((f) => f.id === page.id) ? page.id! : page.page === 'frameworks' ? NEW : old.into,
    }
  })
  const set = (change: Partial<Draft>) => setD((now) => ({ ...now, ...change }))
  const newId = useRef(crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDialogElement>(null)
  const form = useRef<HTMLFormElement>(null)

  /** Put the cursor where the words go. */
  const first = () => box.current?.querySelector<HTMLElement>('[data-first]')?.focus()

  // the browser's own dialog keeps focus inside, closes on Esc, and returns focus afterwards
  useEffect(() => {
    const el = box.current
    if (el && !el.open) el.showModal()
    first()
  }, [])
  // closing by accident keeps the words for next time
  useEffect(() => {
    kept.current = d
  }, [d, kept])

  const framework = d.into === NEW ? undefined : (frameworks.find((f) => f.id === d.into) ?? frameworks[0])
  const level = framework ? ((d.level || levelFor(book, framework.id)) as Level) : 1
  const parts = framework ? partsOf(book, framework.id, level) : []
  const what = parts.length ? d.what : 'part'
  const after = d.after === 'start' ? 0 : parts.findIndex((p) => p.id === d.after) + 1 || parts.length
  const target = parts.find((p) => p.id === d.part) ?? parts[0]
  const full = what === 'reply' && Boolean(target) && target.replies.length >= MAX_REPLIES
  const levelName = LEVELS[level - 1].label

  /** Close and forget these words. The others stay for next time. */
  const finish = (used: Partial<Draft>) => {
    kept.current = { ...d, ...used }
    box.current?.close()
  }
  /** Stays open with everything still typed in if saving fails. */
  const save = async (work: () => Promise<boolean>, said: Saved | null) => {
    setBusy(true)
    setFailed(false)
    const ok = await work()
    setBusy(false)
    if (!ok) return setFailed(true)
    finish(kind === 'note' ? { text: '' } : kind === 'card' ? { front: '', back: '', kind: undefined } : !framework ? { name: '', parts: '' } : what === 'part' ? { title: '', say: '' } : { they: '', you: '' })
    if (said) onSaved(said)
  }

  const saveFramework = (f: { name: string; description: string; parts: { title: string; say: string; tip: string }[] }) => {
    const id = newId.current
    // stay on this form if saving fails half way
    set({ into: NEW })
    save(async () => {
      const ok = await addFramework(
        { id, name: f.name, description: f.description, example: '', side: d.side || null, sort: nextSort(book.frameworks) },
        f.parts.map((p, sort) => newPart({ framework_id: id, level: 1, ...p, sort })),
      )
      if (ok) go({ page: 'framework', id })
      return ok
    }, null)
  }

  const savePart = async (f: string) => {
    const row = newPart({ framework_id: f, level, title: d.title.trim(), say: d.say.trim(), sort: after < parts.length ? after : nextSort(parts) })
    if (after < parts.length) {
      // make room first: if that fails nothing was added, and trying again is safe
      const ids = parts.map((p) => p.id)
      ids.splice(after, 0, row.id)
      if (!(await reorder('framework_parts', ids, parts))) return false
    }
    if (!(await add('framework_parts', [row]))) return false
    rememberLevel(f, level)
    return true
  }

  const ready = (kind === 'call' ? '' : kind === 'note' ? d.text : kind === 'card' ? d.front : !framework ? d.name : what === 'part' ? d.title : full ? '' : d.they).trim()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (busy || sendAfterVoice(form.current!)) return
    if (!ready || kind === 'call') return
    if (kind === 'note') {
      const id = crypto.randomUUID()
      const area = areas.find((a) => a.id === d.area)
      save(() => add('notes', [{ id, area_id: area?.id ?? null, title: '', body: d.text.trim(), side: d.side || null, updated_at: new Date().toISOString() }]), { text: `Saved to ${area ? `Notes, ${area.name}` : 'Notes'}`, to: { page: 'note', id } })
    } else if (kind === 'card') {
      const id = crypto.randomUUID()
      save(async () => {
        const ok = await add('cards', [{ id, front: d.front.trim(), back: d.back.trim(), level: 0, practiced_at: null, side: d.side || null, sort: nextSort(book.cards) }])
        const k = d.kind === undefined ? (kindOf(d.front) ?? undefined) : d.kind
        if (ok && k !== undefined) saveLine(d.front, { kind: k, plain: false }, d.side || null)
        return ok
      }, { text: 'Saved to your cards', to: { page: 'cards', id } })
    } else if (!framework) saveFramework({ name: d.name.trim(), description: '', parts: parseList(d.parts).map((title) => ({ title, say: '', tip: '' })) })
    else if (what === 'part') save(() => savePart(framework.id), { text: `Added to ${framework.name}, ${levelName}`, to: { page: 'framework', id: framework.id } })
    else
      save(
        async () => {
          const ok = await patch('framework_parts', target.id, { replies: [...target.replies, { they: d.they.trim(), you: d.you.trim() }] })
          if (ok) rememberLevel(framework.id, level)
          return ok
        },
        { text: `Added to ${framework.name}, ${levelName}`, to: { page: 'framework', id: framework.id } },
      )
  }

  const action = kind === 'note' ? 'Save note' : kind === 'card' ? 'Save card' : !framework ? 'Save framework' : what === 'part' ? 'Save part' : 'Save reply'

  return (
    <dialog ref={box} aria-label="Add" onClose={onClose} className="m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-24px)] max-w-[560px] overflow-hidden rounded-[var(--radius-card)] border border-line-2 bg-surface-2 text-text backdrop:bg-black/60 open:flex max-sm:mt-3">
      <form
        ref={form}
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e)
        }}
        className="flex min-h-0 w-full flex-col"
      >
        <div className="flex items-center justify-between pb-3 pl-5 pr-3 pt-3">
          <h2 className="text-[17px] text-text">What are you adding?</h2>
          <button type="button" aria-label="Close" onClick={() => box.current?.close()} className={ICON}>
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>
        <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-5">
          <fieldset className="grid grid-cols-4 gap-2 max-sm:grid-cols-2">
            <legend className="sr-only">What are you adding?</legend>
            {KINDS.map(({ value, label, hint, icon: Icon }) => (
              <label key={value} onClick={(e) => e.detail > 0 && window.setTimeout(first)} className={cn('flex cursor-pointer flex-col gap-1 rounded-[14px] border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-text', kind === value ? 'border-paper/70 bg-paper/10' : 'border-line hover:border-line-2')}>
                <input type="radio" className="sr-only" name="kind" checked={kind === value} onChange={() => setKind(value)} aria-label={label} />
                <Icon aria-hidden size={18} strokeWidth={1.6} className={kind === value ? 'text-paper' : 'text-muted'} />
                <span className="mt-1 text-[14px] text-text">{label}</span>
                <span className="text-[12px] leading-snug text-text-2">{hint}</span>
              </label>
            ))}
          </fieldset>

          {kind === 'call' && (
            <LogCall
              about={about}
              onSaved={(text, undo) => {
                box.current?.close()
                onSaved({ text, undo })
              }}
            />
          )}

          {kind === 'note' && (
            <>
              <Voice label="note"><Field label="What did you learn?">
                <textarea data-first rows={6} value={d.text} maxLength={MAX.body} onChange={(e) => set({ text: e.target.value })} placeholder="Where did the call turn? What will you say there next time?" className={cn(AREA, 'min-h-36 !text-[16px]')} style={GROW} />
              </Field></Voice>
              {areas.length > 0 && <Choices legend="Put it in" name="area" value={areas.some((a) => a.id === d.area) ? d.area : ''} onChange={(area) => set({ area })} options={[{ value: '', label: 'No area' }, ...areas.map((a) => ({ value: a.id, label: a.name }))]} />}
            </>
          )}

          {kind === 'card' && (
            <>
              <Voice label="they say" kind="line" small><Field label="They say">
                <textarea data-first rows={2} value={d.front} maxLength={MAX.front} onChange={(e) => set({ front: e.target.value.replace(/\n/g, ' ') })} placeholder="Not interested" className="w-full resize-none rounded-[14px] bg-paper px-4 py-3 text-[17px] leading-snug text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-text placeholder:text-ink/70" style={GROW} />
              </Field></Voice>
              <div>
                <p className="label mb-1.5">What’s really going on?</p>
                <KindPick label="Kind" value={d.kind === undefined ? (kindOf(d.front) ?? undefined) : d.kind} onPick={(k) => set({ kind: k })} />
              </div>
              <Voice label="you say" small><Field label="What you’d say (leave it empty and find out on the card)">
                <textarea rows={3} value={d.back} maxLength={MAX.back} onChange={(e) => set({ back: e.target.value })} className="w-full resize-none rounded-[14px] bg-paper px-4 py-3 text-[16px] leading-relaxed text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-text placeholder:text-ink/70" style={GROW} />
              </Field></Voice>
            </>
          )}

          {kind === 'framework' && (
            <>
              {frameworks.length > 0 && (
                <Field label="Which framework?">
                  <Select value={framework?.id ?? NEW} onChange={(e) => set({ into: e.target.value, level: 0, after: '', part: '' })} className="h-11 !text-[15px]">
                    {frameworks.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                    <option value={NEW}>+ Start a new framework</option>
                  </Select>
                </Field>
              )}
              {!framework ? (
                <>
                  <Voice label="situation" kind="line" small><Field label="What situation is it for?">
                    <Input data-first value={d.name} maxLength={MAX.name} onChange={(e) => set({ name: e.target.value })} placeholder="They want a discount" className="h-11 !text-[16px]" />
                  </Field></Voice>
                  <Voice label="parts" kind="list" small><Field label="Parts, one per line (you can add more later)">
                    <textarea rows={4} value={d.parts} onChange={(e) => set({ parts: e.target.value })} placeholder={'Pause\nAsk what they are comparing it to\nAsk for the yes again'} className={cn(AREA, '!text-[16px]')} style={GROW} />
                  </Field></Voice>
                  {!frameworks.length && d.side !== 'closing' && (
                    <button type="button" disabled={busy} onClick={() => saveFramework(STARTER)} className="self-start text-[13px] text-text-2 underline underline-offset-4 hover:text-text">
                      Or start from a basic cold call
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <p className="label mb-1.5">Level</p>
                    <Segmented id="add-level" label="Level to add to" value={String(level)} onChange={(v) => set({ level: Number(v), after: '', part: '' })} options={LEVELS.map((l) => ({ value: String(l.value), label: l.label }))} />
                  </div>
                  {parts.length > 0 && (
                    <Choices
                      legend="Add"
                      name="what"
                      value={what}
                      onChange={(v) => set({ what: v as Draft['what'] })}
                      options={[
                        { value: 'part', label: 'A new part' },
                        { value: 'reply', label: 'A reply to what they say' },
                      ]}
                    />
                  )}
                  {what === 'part' ? (
                    <>
                      <Voice label="name of the part" kind="line" small><Field label="Name of the part">
                        <Input data-first value={d.title} maxLength={MAX.name} onChange={(e) => set({ title: e.target.value })} placeholder="Ask one easy question" className="h-11 !text-[16px]" />
                      </Field></Voice>
                      <Voice label="what you say" small><Field label="What you say (you can fill this in later)">
                        <textarea rows={3} value={d.say} maxLength={MAX.say} onChange={(e) => set({ say: e.target.value })} className={cn(AREA, '!text-[16px]')} style={GROW} />
                      </Field></Voice>
                      {parts.length > 0 && (
                        <Field label="Where does it go?">
                          <Select value={d.after === 'start' || parts.some((p) => p.id === d.after) ? d.after : ''} onChange={(e) => set({ after: e.target.value })}>
                            <option value="">At the end</option>
                            <option value="start">At the start</option>
                            {parts.slice(0, -1).map((p, i) => (
                              <option key={p.id} value={p.id}>
                                After {i + 1}. {p.title}
                              </option>
                            ))}
                          </Select>
                        </Field>
                      )}
                      <Preview parts={parts} at={after}>
                        <span className="min-w-0 break-words">{d.title.trim() || 'Your new part'}</span>
                      </Preview>
                    </>
                  ) : (
                    <>
                      <Field label="After which part?" error={full ? `That part already has ${MAX_REPLIES} replies. Pick another.` : undefined}>
                        <Select value={target.id} onChange={(e) => set({ part: e.target.value })}>
                          {parts.map((p, i) => (
                            <option key={p.id} value={p.id}>
                              {i + 1}. {p.title}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Voice label="if they say" kind="line" small><Field label="If they say">
                        <Input data-first value={d.they} maxLength={300} onChange={(e) => set({ they: e.target.value })} placeholder="Send me an email" className="h-11 !text-[16px]" />
                      </Field></Voice>
                      <Voice label="you say back" small><Field label="You say back">
                        <textarea rows={3} value={d.you} maxLength={1500} onChange={(e) => set({ you: e.target.value })} className={cn(AREA, '!text-[16px]')} style={GROW} />
                      </Field></Voice>
                      <Preview parts={parts.filter((p) => p !== target)} at={parts.indexOf(target)}>
                        <span className="min-w-0">
                          <span className="block break-words text-text-2">{target.title}</span>
                          <span className="mt-1 flex gap-1.5 break-words">
                            <CornerDownRight aria-hidden size={14} className="mt-0.5 shrink-0 text-paper" />
                            <span className="min-w-0 break-words">{d.they.trim() || 'Your new reply'}</span>
                          </span>
                        </span>
                      </Preview>
                    </>
                  )}
                </>
              )}
            </>
          )}
          {kind !== 'call' && (kind !== 'framework' || !framework) && <Choices legend="For" name="side" value={d.side} onChange={(v) => set({ side: v as Side | '' })} options={[...SIDES, { value: '', label: 'Both' }]} />}
        </div>
        <div hidden={kind === 'call'} className="flex items-center justify-end gap-2 border-t border-line px-5 py-3 [&[hidden]]:hidden">
          {failed && (
            <p role="alert" className="mr-auto text-[13px] text-neg">
              Not saved. Check your connection and try again.
            </p>
          )}
          <Button variant="ghost" disabled={busy} onClick={() => finish(BLANK)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" className="h-10 !px-5" disabled={!ready || busy}>
            {busy ? 'Saving…' : action}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
