import { motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, ChevronUp, Pencil, Trash2, X } from 'lucide-react'
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { dayLabel } from '../../lib/format'
import { LEVELS, LIMITS, pathOf, sortedStages, type Funnel, type Skill } from '../../lib/funnel'
import { Button, Field, Input, Select } from '../../ui'
import type { FunnelApi } from './useFunnel'

const AREA = 'thin-scroll w-full resize-none rounded-[var(--radius-control)] border border-line bg-white/[0.03] px-3 py-2 text-[13px] leading-relaxed text-text outline-none transition-colors placeholder:text-muted hover:border-line-2 focus:border-white/25'
const ICON = 'grid size-6 place-items-center rounded-[6px] text-muted transition-colors hover:bg-white/[0.06] hover:text-text disabled:opacity-30 disabled:hover:bg-transparent'

function Section({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-baseline justify-between px-4">
        <h3 className="text-[13px] font-normal text-text-2">{title}</h3>
        {meta && <span className="num text-[11px] text-muted">{meta}</span>}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  )
}

/** Text that turns into a field when clicked. Enter saves, Esc cancels. */
function Editable({ value, onSave, onDone, multiline, label }: { value: string; onSave: (v: string) => void; onDone: () => void; multiline?: boolean; label: string }) {
  const [v, setV] = useState(value)
  const commit = () => {
    if (v.trim() && v.trim() !== value) onSave(v)
    onDone()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') (e.stopPropagation(), onDone())
    else if (e.key === 'Enter' && !e.shiftKey) (e.preventDefault(), commit())
  }
  const shared = { autoFocus: true, value: v, onBlur: commit, onKeyDown: onKey, 'aria-label': label }
  return multiline ? (
    <textarea {...shared} onChange={(e) => setV(e.target.value)} maxLength={LIMITS.note} rows={3} className={AREA} style={{ fieldSizing: 'content' } as React.CSSProperties} />
  ) : (
    <input {...shared} onChange={(e) => setV(e.target.value)} maxLength={LIMITS.line} className="w-full bg-transparent text-[13px] leading-[20px] text-text outline-none" />
  )
}

type Props = { funnel: Funnel; skill: Skill; api: FunnelApi; onClose: () => void }

/** Everything about one skill: lines to say, dated notes, level, and its details. */
export function SkillPanel({ funnel, skill, api, onClose }: Props) {
  const reduce = useReducedMotion()
  const [editing, setEditing] = useState<string | null>(null)
  const [line, setLine] = useState('')
  const [note, setNote] = useState('')
  const [name, setName] = useState(skill.name)
  const [description, setDescription] = useState(skill.description)
  const [confirm, setConfirm] = useState(false)

  // a different skill, or a change made by the coach: show the saved values
  useEffect(() => {
    setName(skill.name)
    setDescription(skill.description)
  }, [skill.id, skill.name, skill.description])
  useEffect(() => {
    setEditing(null)
    setConfirm(false)
    setLine('')
    setNote('')
  }, [skill.id])

  const addLine = () => {
    api.addLine(skill.id, line)
    setLine('')
  }
  const addNote = () => {
    api.addNote(skill.id, note)
    setNote('')
  }
  const gutter = 'num w-10 shrink-0 select-none pr-3 text-right text-[12.5px] leading-[20px] text-muted/70'

  return (
    <motion.aside
      aria-label={`Skill: ${skill.name}`}
      initial={{ x: reduce ? 0 : 24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: reduce ? 0 : 24, opacity: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="glass-bar absolute inset-y-0 right-0 z-20 flex w-full flex-col border-line sm:w-[400px] sm:border-l"
    >
      <header className="flex h-10 shrink-0 items-center gap-3 border-b border-line pl-4 pr-2">
        <span className="num min-w-0 truncate text-[12px] text-text-2">{pathOf(funnel, skill)}</span>
        <button type="button" onClick={onClose} aria-label="Close" className={cn(ICON, 'ml-auto size-7')}>
          <X size={14} strokeWidth={1.5} />
        </button>
      </header>

      <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto py-5">
        <div className="px-4">
          <h2 className="text-[16px] text-text">{skill.name}</h2>
          {skill.description && <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{skill.description}</p>}
        </div>

        <Section title="Lines to say" meta={`${skill.lines.length}`}>
          <ol>
            {skill.lines.map((l, i) => (
              <li key={l.id} className="group flex items-start py-1 pr-2 hover:bg-white/[0.025]">
                <span aria-hidden className={gutter}>
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  {editing === l.id ? (
                    <Editable label={`Line ${i + 1}`} value={l.text} onSave={(v) => api.updateLine(skill.id, l.id, v)} onDone={() => setEditing(null)} />
                  ) : (
                    <button type="button" onClick={() => setEditing(l.id)} title="Edit" className="block w-full text-left text-[13px] leading-[20px] text-text">
                      {l.text}
                    </button>
                  )}
                </div>
                <span className="ml-1 flex shrink-0 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
                  <button type="button" className={ICON} aria-label={`Move line ${i + 1} up`} disabled={i === 0} onClick={() => api.moveLine(skill.id, l.id, -1)}>
                    <ChevronUp size={13} strokeWidth={1.5} />
                  </button>
                  <button type="button" className={ICON} aria-label={`Move line ${i + 1} down`} disabled={i === skill.lines.length - 1} onClick={() => api.moveLine(skill.id, l.id, 1)}>
                    <ChevronDown size={13} strokeWidth={1.5} />
                  </button>
                  <button type="button" className={ICON} aria-label={`Delete line ${i + 1}`} onClick={() => api.deleteLine(skill.id, l.id)}>
                    <Trash2 size={12} strokeWidth={1.5} />
                  </button>
                </span>
              </li>
            ))}
            <li className="flex items-start py-1 pr-4">
              <span aria-hidden className={gutter}>
                +
              </span>
              <input
                value={line}
                onChange={(e) => setLine(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && line.trim() && addLine()}
                maxLength={LIMITS.line}
                placeholder="Add a line, then Enter"
                aria-label="Add a line"
                className="min-w-0 flex-1 bg-transparent text-[13px] leading-[20px] text-text outline-none placeholder:text-muted"
              />
            </li>
          </ol>
        </Section>

        <Section title="My notes" meta={`${skill.notes.length}`}>
          <div className="px-4">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && note.trim() && (e.preventDefault(), addNote())}
              maxLength={LIMITS.note}
              rows={2}
              placeholder="What worked, what did not. Enter to save."
              aria-label="Add a note"
              className={AREA}
              style={{ fieldSizing: 'content' } as React.CSSProperties}
            />
          </div>
          <ul className="mt-2">
            {skill.notes.map((n) => (
              <li key={n.id} className="group px-4 py-2 hover:bg-white/[0.025]">
                <div className="flex h-6 items-center justify-between">
                  <span className="num text-[11px] text-muted">{n.noted_on}</span>
                  <span className="flex opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
                    <button type="button" className={ICON} aria-label={`Edit note from ${n.noted_on}`} onClick={() => setEditing(n.id)}>
                      <Pencil size={12} strokeWidth={1.5} />
                    </button>
                    <button type="button" className={ICON} aria-label={`Delete note from ${n.noted_on}`} onClick={() => api.deleteNote(skill.id, n.id)}>
                      <Trash2 size={12} strokeWidth={1.5} />
                    </button>
                  </span>
                </div>
                {editing === n.id ? (
                  <Editable multiline label="Note" value={n.text} onSave={(v) => api.updateNote(skill.id, n.id, v)} onDone={() => setEditing(null)} />
                ) : (
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-text-2">{n.text}</p>
                )}
              </li>
            ))}
          </ul>
          {skill.notes.length === 0 && <p className="px-4 pt-1 text-[12px] text-muted">No notes yet.</p>}
        </Section>

        <Section title="How good I am">
          <div className="px-4">
            <div className="flex items-center gap-4">
              <div className="flex gap-1.5" role="radiogroup" aria-label="Level">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={skill.level === i}
                    aria-label={`Level ${i}: ${LEVELS[i]}`}
                    title={`${i} ${LEVELS[i]}`}
                    // pressing the current level steps back one, so 0 is reachable
                    onClick={() => api.updateSkill(skill.id, { level: skill.level === i ? i - 1 : i })}
                    className="grid size-6 place-items-center rounded-full transition-colors hover:bg-white/[0.06]"
                  >
                    <span className={cn('size-3 rounded-full transition-colors', i <= skill.level ? 'bg-accent' : 'bg-white/[0.12]')} />
                  </button>
                ))}
              </div>
              <p className="text-[13px] text-text">
                <span className="num text-text-2">{skill.level}</span> {LEVELS[skill.level]}
              </p>
            </div>
            <p className="num mt-2 text-[11px] text-muted">{skill.level_updated_at ? `last updated ${dayLabel(skill.level_updated_at.slice(0, 10))}` : 'not rated yet'}</p>
          </div>
        </Section>

        <Section title="Details">
          <div className="flex flex-col gap-3 px-4">
            <Field label="Name">
              <Input value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} onBlur={() => (name.trim() ? api.updateSkill(skill.id, { name }) : setName(skill.name))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            </Field>
            <Field label="Description">
              <textarea value={description} maxLength={LIMITS.description} rows={2} onChange={(e) => setDescription(e.target.value)} onBlur={() => api.updateSkill(skill.id, { description })} className={AREA} style={{ fieldSizing: 'content' } as React.CSSProperties} />
            </Field>
            <Field label="Stage">
              <Select value={skill.stage_id} onChange={(e) => api.updateSkill(skill.id, { stage_id: e.target.value })}>
                {sortedStages(funnel).map((s) => (
                  <option key={s.id} value={s.id}>
                    {String(s.position).padStart(2, '0')} {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="mt-1 flex min-h-9 items-center gap-2">
              {confirm ? (
                <>
                  <p className="mr-auto text-[12px] text-text-2">Delete this skill with its lines and notes?</p>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      api.deleteSkill(skill.id)
                      onClose()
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
                  Delete skill
                </Button>
              )}
            </div>
          </div>
        </Section>
      </div>
    </motion.aside>
  )
}
