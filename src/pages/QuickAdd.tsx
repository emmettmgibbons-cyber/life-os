import { useEffect, useRef, useState, type FormEvent } from 'react'
import { go } from '../hooks/useHashRoute'
import { homeStages, LIMITS, OBJECTIONS, parseSteps, skillsIn } from '../lib/funnel'
import { useNotes } from '../lib/notes'
import { Button, Field, Input, Segmented, Select } from '../ui'
import { AREA, GROW } from './parts'

type Kind = 'note' | 'objection' | 'framework'

/** One place to write anything down. Opens on a note about the page you are on. */
export function QuickAdd({ topicId, onClose }: { topicId?: string; onClose: () => void }) {
  const api = useNotes()
  const { funnel, hasFrameworks } = api
  const stages = homeStages(funnel)
  const first = topicId && funnel.skills.some((s) => s.id === topicId) ? topicId : (stages.flatMap((s) => skillsIn(funnel, s.id))[0]?.id ?? '')
  const [kind, setKind] = useState<Kind>(first ? 'note' : 'objection')
  const [topic, setTopic] = useState(first)
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [stage, setStage] = useState(stages.find((s) => s.slug === OBJECTIONS)?.id ?? stages[0]?.id ?? '')
  const [line, setLine] = useState('')
  const [framework, setFramework] = useState('')
  const [steps, setSteps] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDialogElement>(null)

  // the browser's own dialog keeps focus inside, closes on Esc, and returns focus afterwards
  useEffect(() => {
    const d = box.current
    if (d && !d.open) d.showModal()
  }, [])

  const ok = kind === 'note' ? Boolean(text.trim() && topic) : Boolean(name.trim())
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true)
    setFailed(false)
    const added =
      kind === 'note'
        ? { id: topic, saved: api.addNote(topic, text) }
        : kind === 'objection'
          ? api.addSkill(stage, name, framework || null, line)
          : api.addFramework({ name, description: '', steps: parseSteps(steps) })
    const saved = added && (await added.saved)
    setBusy(false)
    // stay open with everything still typed in
    if (!saved) return setFailed(true)
    go({ page: kind === 'framework' ? 'framework' : 'topic', id: added.id })
    box.current?.close()
  }

  return (
    <dialog
      ref={box}
      aria-label="Add"
      onClose={onClose}
      className="m-auto w-[calc(100%-32px)] max-w-[460px] rounded-[var(--radius-card)] border border-line-2 bg-surface-2 p-5 text-text backdrop:bg-black/60 max-sm:mt-4"
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Segmented
          id="add"
          label="What to add"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'note', label: 'Note' },
            { value: 'objection', label: 'Objection' },
            ...(hasFrameworks ? [{ value: 'framework' as const, label: 'Framework' }] : []),
          ]}
        />
        {kind === 'note' && (
          <>
            <Field label="Note">
              <textarea autoFocus rows={4} value={text} maxLength={LIMITS.note} onChange={(e) => setText(e.target.value)} placeholder="What happened, what worked, what to try" className={AREA} style={GROW} />
            </Field>
            <Field label="About">
              <Select value={topic} onChange={(e) => setTopic(e.target.value)}>
                {stages.map((st) => (
                  <optgroup key={st.id} label={st.name}>
                    {skillsIn(funnel, st.id).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
          </>
        )}
        {kind === 'objection' && (
          <>
            <Field label="What do they say?">
              <Input autoFocus value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} placeholder="I already have someone" />
            </Field>
            <Field label="What do you say back? (optional)">
              <textarea rows={2} value={line} maxLength={LIMITS.line} onChange={(e) => setLine(e.target.value)} className={AREA} style={GROW} />
            </Field>
            {funnel.frameworks.length > 0 && (
              <Field label="Framework (optional)">
                <Select value={framework} onChange={(e) => setFramework(e.target.value)}>
                  <option value="">None</option>
                  {funnel.frameworks.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Section">
              <Select value={stage} onChange={(e) => setStage(e.target.value)}>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        )}
        {kind === 'framework' && (
          <>
            <Field label="Name">
              <Input autoFocus value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Steps, one per line">
              <textarea rows={5} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={'Listen\nAgree\nAsk a question'} className={AREA} style={GROW} />
            </Field>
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
