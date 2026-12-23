import { ChevronDown, ChevronLeft, ChevronUp, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { hrefFor, type Route } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { LIMITS } from '../lib/funnel'
import { Button } from '../ui'

export const AREA =
  'thin-scroll w-full resize-none rounded-[var(--radius-control)] border border-line bg-white/[0.03] px-3 py-2 text-[14px] leading-relaxed text-text outline-none transition-colors placeholder:text-muted hover:border-line-2 focus:border-white/25'
export const GROW = { fieldSizing: 'content' } as CSSProperties
export const ICON = 'grid size-8 shrink-0 place-items-center rounded-[8px] text-muted transition-colors hover:bg-white/[0.06] hover:text-text disabled:opacity-30 disabled:hover:bg-transparent'
/** Row buttons: always there on touch screens, on hover or focus elsewhere. */
export const QUIET_ACTIONS = 'flex shrink-0 items-center pointer-fine:opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100'

export function Back({ to, children }: { to: Route; children: ReactNode }) {
  return (
    <a href={hrefFor(to)} className="-ml-1 inline-flex h-8 items-center gap-1 text-[13px] text-muted transition-colors hover:text-text-2">
      <ChevronLeft aria-hidden size={14} strokeWidth={1.5} /> {children}
    </a>
  )
}

export function Block({ title, right, children, className }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('panel p-5', className)}>
      <div className="mb-3 flex min-h-7 items-center justify-between gap-4">
        <h2 className="text-[14px] text-text-2">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

/** Text that turns into a field when clicked. Enter saves, Shift+Enter adds a line to a note, Esc cancels. */
export function Editable({ value, onSave, label, multiline, placeholder, max, className }: { value: string; onSave: (v: string) => void; label: string; multiline?: boolean; placeholder?: string; max: number; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)
  const commit = () => {
    if (!cancelled.current && draft !== null && draft.trim() !== value) onSave(draft)
    cancelled.current = false
    setDraft(null)
  }
  if (draft === null)
    return (
      <button type="button" title="Edit" aria-label={`Edit ${label}: ${value || 'empty'}`} onClick={() => setDraft(value)} className={cn('block w-full cursor-text whitespace-pre-wrap break-words text-left', className, !value && 'text-muted')}>
        {value || placeholder}
      </button>
    )
  return (
    <textarea
      autoFocus
      rows={1}
      aria-label={label}
      value={draft}
      maxLength={max}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
      onBlur={commit}
      onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Escape') cancelled.current = true
        if (e.key === 'Escape' || (e.key === 'Enter' && !(multiline && e.shiftKey))) {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      className={cn('block w-full resize-none bg-transparent outline-none', className)}
      style={GROW}
    />
  )
}

/** Asks once before deleting, and forgets the question if you walk away. */
export function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!sure) return
    const t = window.setTimeout(() => setSure(false), 4000)
    return () => window.clearTimeout(t)
  }, [sure])
  return sure ? (
    <Button autoFocus size="sm" variant="danger" aria-label={`Confirm: delete ${label}`} onClick={onDelete} onBlur={() => setSure(false)}>
      Delete?
    </Button>
  ) : (
    <button type="button" aria-label={`Delete ${label}`} onClick={() => setSure(true)} className={ICON}>
      <Trash2 size={13} strokeWidth={1.5} />
    </button>
  )
}

type Item = { id: string; text: string }
/** A numbered, reorderable list where every row is edited in place: lines to say, or steps. */
export function NumberedList({ items, noun, placeholder, full, onAdd, onEdit, onMove, onDelete }: { items: Item[]; noun: string; placeholder: string; full?: boolean; onAdd: (t: string) => void; onEdit: (id: string, t: string) => void; onMove: (id: string, dir: -1 | 1) => void; onDelete: (id: string) => void }) {
  const [text, setText] = useState('')
  const add = () => {
    if (!text.trim()) return
    onAdd(text)
    setText('')
  }
  const gutter = 'num w-6 shrink-0 select-none pt-1.5 text-[13px] leading-[22px] text-muted'
  return (
    <>
      <ol>
        {items.map((l, i) => (
          <li key={l.id} className="group flex flex-wrap items-start justify-end">
            <span aria-hidden className={gutter}>
              {i + 1}
            </span>
            <div className="min-w-[60%] flex-1">
              <Editable label={`${noun} ${i + 1}`} value={l.text} max={LIMITS.line} onSave={(v) => v.trim() && onEdit(l.id, v)} className="py-1.5 text-[15px] leading-[22px] text-text" />
            </div>
            <span className={QUIET_ACTIONS}>
              <button type="button" className={ICON} aria-label={`Move ${noun} ${i + 1} up`} disabled={i === 0} onClick={() => onMove(l.id, -1)}>
                <ChevronUp size={14} strokeWidth={1.5} />
              </button>
              <button type="button" className={ICON} aria-label={`Move ${noun} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => onMove(l.id, 1)}>
                <ChevronDown size={14} strokeWidth={1.5} />
              </button>
              <DeleteButton label={`${noun} ${i + 1}`} onDelete={() => onDelete(l.id)} />
            </span>
          </li>
        ))}
      </ol>
      {!full && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={LIMITS.line} placeholder={placeholder} aria-label={placeholder} className={cn(AREA, 'h-9 py-0')} />
          <Button type="submit" disabled={!text.trim()}>
            Add
          </Button>
        </form>
      )}
    </>
  )
}
