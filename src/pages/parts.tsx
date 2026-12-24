import { ChevronDown, ChevronLeft, ChevronUp, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { hrefFor, type Route } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { afterVoice, isListening } from '../lib/voice'
import { Button, Voice } from '../ui'
import { SIDES, type Side } from '../lib/book'

export const AREA =
  'thin-scroll w-full resize-none rounded-[var(--radius-control)] border border-line bg-white/[0.03] px-3 py-2 text-[14px] leading-relaxed text-text outline-none transition-colors placeholder:text-muted hover:border-line-2 focus:border-white/25'
export const GROW = { fieldSizing: 'content' } as CSSProperties
export const ICON = 'grid size-8 pointer-coarse:size-11 shrink-0 place-items-center rounded-[8px] text-muted transition-colors hover:bg-white/[0.06] hover:text-text disabled:opacity-30 disabled:hover:bg-transparent'
/** Row buttons: always there on touch screens, on hover or focus elsewhere. */
export const QUIET_ACTIONS = 'flex shrink-0 items-center pointer-fine:opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100'

export function Back({ to, children }: { to: Route; children: ReactNode }) {
  return (
    <a href={hrefFor(to)} className="-ml-1 inline-flex h-11 items-center gap-1 justify-self-start text-[14px] text-text-2 transition-colors hover:text-text">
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

/**
 * Text that turns into a field when clicked. Saves when you click away.
 * One-line text also saves on Enter; longer text on Ctrl or Cmd+Enter. Esc cancels.
 * If saving fails, the field opens again with your words still in it.
 */
export function Editable({ value, onSave, label, multiline, placeholder, max, className, render, quiet = '!text-muted' }: { value: string; onSave: (v: string) => Promise<boolean>; label: string; multiline?: boolean; placeholder?: string; max: number; className?: string; render?: (v: string) => ReactNode; quiet?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)
  const commit = async () => {
    const keep = !cancelled.current && draft !== null && draft.trim() !== value
    cancelled.current = false
    setDraft(null)
    if (keep && !(await onSave(draft.trim()))) setDraft(draft)
  }
  // always the newest words, even when they arrive after you clicked away
  const latest = useRef(commit)
  latest.current = commit
  if (draft === null)
    return (
      <button type="button" title="Edit" aria-label={`Edit ${label}: ${value || 'empty'}`} onClick={() => setDraft(value)} className={cn('block w-full cursor-text whitespace-pre-wrap break-words text-left', className, !value && quiet)}>
        {value ? (render?.(value) ?? value) : placeholder}
      </button>
    )
  return (
    <Voice label={label} kind={multiline ? 'text' : 'line'} small>
    <textarea
      autoFocus
      rows={1}
      aria-label={label}
      value={draft}
      maxLength={max}
      onChange={(e) => setDraft(multiline ? e.target.value : e.target.value.replace(/\n/g, ' '))}
      onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
      onBlur={(e) => {
        // the browser asking to use the microphone also takes the cursor away; that is not leaving
        if (isListening(e.currentTarget) && document.activeElement === e.currentTarget) return
        if (isListening(e.currentTarget)) afterVoice(() => latest.current())
        else commit()
      }}
      onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Escape') cancelled.current = true
        if (e.key === 'Escape' || (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey))) {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      className={cn('block w-full resize-none bg-transparent outline-none', className)}
      style={GROW}
    />
    </Voice>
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
    <Button autoFocus size="sm" variant="danger" className="pointer-coarse:h-11" aria-label={`Confirm: delete ${label}`} onClick={onDelete} onBlur={() => setSure(false)}>
      Delete?
    </Button>
  ) : (
    <button type="button" aria-label={`Delete ${label}`} onClick={() => setSure(true)} className={ICON}>
      <Trash2 size={13} strokeWidth={1.5} />
    </button>
  )
}

/** Up and down buttons for a row in an ordered list. */
export function MoveButtons({ label, first, last, onMove }: { label: string; first: boolean; last: boolean; onMove: (dir: -1 | 1) => void }) {
  return (
    <>
      <button type="button" className={ICON} aria-label={`Move ${label} up`} disabled={first} onClick={() => onMove(-1)}>
        <ChevronUp size={14} strokeWidth={1.5} />
      </button>
      <button type="button" className={ICON} aria-label={`Move ${label} down`} disabled={last} onClick={() => onMove(1)}>
        <ChevronDown size={14} strokeWidth={1.5} />
      </button>
    </>
  )
}

export const moved = (ids: string[], i: number, dir: -1 | 1) => {
  const next = [...ids]
  ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
  return next
}

/** Which half of the app something belongs to. */
export function SidePick({ label, value, onChange }: { label: string; value: Side | null; onChange: (s: Side | null) => void }) {
  return (
    <select aria-label={`Where ${label} shows`} value={value ?? ''} onChange={(e) => onChange((e.target.value || null) as Side | null)} className="-ml-1 mt-2 h-8 max-w-full cursor-pointer rounded-[8px] bg-transparent px-1 text-[12px] text-muted outline-none hover:text-text-2 focus-visible:outline-2 focus-visible:outline-line-2">
      {SIDES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
      <option value="">Both</option>
    </select>
  )
}

/** Words with [blanks] to fill in. */
export const withBlanks = (s: string) =>
  s.split(/(\[[^\]\n]+\])/).map((x, i) =>
    i % 2 ? (
      <span key={i} className="rounded-[6px] bg-paper/12 px-1.5 text-paper">
        {x.slice(1, -1)}
      </span>
    ) : (
      x
    ),
  )

/** Several lines become a list. */
export const asTips = (s: string) => {
  const lines = s.split('\n').filter((l) => l.trim())
  if (lines.length < 2) return s
  return lines.map((l, i) => (
    <span key={i} className="mb-1 flex gap-2">
      <span aria-hidden className="text-muted">
        •
      </span>
      <span className="min-w-0">{l}</span>
    </span>
  ))
}

/** Lines that start with "Them:" are the other person talking. */
export const asTalk = (s: string) =>
  s.split('\n').map((l, i) => (
    <span key={i} className={cn('block min-h-[0.5lh]', /^them:/i.test(l) && 'text-[0.94em] text-ink/65')}>
      {l}
    </span>
  ))
