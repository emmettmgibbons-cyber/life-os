import { useState } from 'react'
import { go, hrefFor } from '../hooks/useHashRoute'
import { cn } from '../lib/cn'
import { dayLabel } from '../lib/format'
import { frameworkOf, LEVELS, LIMITS, sortedStages, type Skill } from '../lib/funnel'
import { useNotes } from '../lib/notes'
import { Button, Field, Select } from '../ui'
import { AREA, Back, Block, DeleteButton, Editable, GROW, NumberedList, QUIET_ACTIONS } from './parts'

/** One objection or topic: the framework to follow, lines to say, and your notes. */
export function Topic({ skill }: { skill: Skill }) {
  const api = useNotes()
  const { funnel, hasFrameworks } = api
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState(false)
  const fw = frameworkOf(funnel, skill)
  const addNote = async () => {
    if (!note.trim()) return
    setNote('')
    // not saved: put the words back so nothing typed is lost
    if (!(await api.addNote(skill.id, note))) setNote((now) => (now ? `${note}\n${now}` : note))
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <Back to={{ page: 'notes' }}>All notes</Back>
        <h1 className="mt-2">
          <Editable label="name" value={skill.name} max={LIMITS.name} onSave={(name) => api.updateSkill(skill.id, { name })} className="text-[26px] leading-tight tracking-[-0.025em] text-text" />
        </h1>
        <div className="mt-1.5 max-w-[640px]">
          <Editable label="description" value={skill.description} placeholder="Add a short description" max={LIMITS.description} onSave={(description) => api.updateSkill(skill.id, { description })} className="text-[14px] leading-relaxed text-text-2" />
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Block
            title="Framework"
            right={
              fw && (
                <a href={hrefFor({ page: 'framework', id: fw.id })} className="text-[13px] text-muted transition-colors hover:text-text-2">
                  Edit steps
                </a>
              )
            }
          >
            {fw && (
              <>
                <p className="text-[16px] text-text">{fw.name}</p>
                {fw.steps.length > 0 ? (
                  <ol className="mb-4 mt-3 flex flex-col gap-2.5">
                    {fw.steps.map((t, i) => (
                      <li key={i} className="flex gap-3 text-[15px] leading-[22px] text-text">
                        <span aria-hidden className="num grid size-[22px] shrink-0 place-items-center rounded-full bg-accent/15 text-[12px] text-accent">
                          {i + 1}
                        </span>
                        <span className="min-w-0 break-words">{t}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mb-4 mt-1 text-[13px] text-muted">No steps yet.</p>
                )}
              </>
            )}
            {!hasFrameworks ? (
              <p className="text-[13px] text-muted">
                Frameworks need one database step first. See the <a href={hrefFor({ page: 'frameworks' })} className="text-text-2 underline underline-offset-2">Frameworks</a> page.
              </p>
            ) : funnel.frameworks.length ? (
              <Select aria-label="Framework for this topic" value={skill.framework_id ?? ''} onChange={(e) => api.updateSkill(skill.id, { framework_id: e.target.value || null })}>
                <option value="">{fw ? 'No framework' : 'Choose a framework'}</option>
                {funnel.frameworks.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            ) : (
              <p className="text-[13px] text-muted">
                You have no frameworks yet. <a href={hrefFor({ page: 'frameworks' })} className="text-text-2 underline underline-offset-2">Add your first one</a>.
              </p>
            )}
          </Block>

          <Block title="Lines to say">
            <NumberedList
              noun="line"
              placeholder="Add a line"
              items={skill.lines}
              onAdd={(t) => api.addLine(skill.id, t)}
              onEdit={(id, t) => api.updateLine(skill.id, id, t)}
              onMove={(id, dir) => api.moveLine(skill.id, id, dir)}
              onDelete={(id) => api.deleteLine(skill.id, id)}
            />
          </Block>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Block title="My notes">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && addNote()}
              maxLength={LIMITS.note}
              rows={3}
              placeholder="What worked, what did not"
              aria-label="Write a note"
              className={AREA}
              style={GROW}
            />
            <Button className="mt-2" disabled={!note.trim()} onClick={addNote}>
              Save note
            </Button>
            <ul className="mt-3">
              {skill.notes.map((n) => (
                <li key={n.id} className="group border-t border-line py-2.5">
                  <div className="flex h-8 items-center justify-between">
                    <span className="text-[12px] text-muted">{dayLabel(n.noted_on)}</span>
                    <span className={QUIET_ACTIONS}>
                      <DeleteButton label={`note from ${dayLabel(n.noted_on)}`} onDelete={() => api.deleteNote(skill.id, n.id)} />
                    </span>
                  </div>
                  <Editable multiline label="note" value={n.text} max={LIMITS.note} onSave={(v) => api.updateNote(skill.id, n.id, v)} className="text-[14px] leading-relaxed text-text-2" />
                </li>
              ))}
            </ul>
          </Block>

          <Block title="How well I know it">
            <div className="flex items-center gap-3">
              <div className="-ml-1.5 flex" role="group" aria-label="Level">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={skill.level === i}
                    aria-label={`Level ${i}: ${LEVELS[i]}`}
                    // pressing the current level steps back one, so 0 is reachable
                    onClick={() => api.updateSkill(skill.id, { level: skill.level === i ? i - 1 : i })}
                    className="grid size-8 place-items-center rounded-full transition-colors hover:bg-white/[0.06]"
                  >
                    <span className={cn('size-3 rounded-full transition-colors', i <= skill.level ? 'bg-accent' : 'bg-white/[0.12]')} />
                  </button>
                ))}
              </div>
              <p className="text-[13px] text-text-2">{LEVELS[skill.level]}</p>
            </div>
          </Block>

          <Block title="Organize">
            <Field label="Section">
              <Select value={skill.stage_id} onChange={(e) => api.updateSkill(skill.id, { stage_id: e.target.value })}>
                {sortedStages(funnel).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="mt-3 flex min-h-9 flex-wrap items-center gap-2">
              {confirm ? (
                <>
                  <p className="mr-auto text-[13px] text-text-2">Delete this with its lines and notes?</p>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      api.deleteSkill(skill.id)
                      go({ page: 'notes' })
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
                  Delete “{skill.name.replace(/[“”]/g, '').slice(0, 30)}”
                </Button>
              )}
            </div>
          </Block>
        </div>
      </div>
    </div>
  )
}
