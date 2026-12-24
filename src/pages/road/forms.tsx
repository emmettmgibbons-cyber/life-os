import { useState, type FormEvent } from 'react'
import type { RoadPart, Week } from '../../lib/road'
import { useRoad } from '../../lib/roadStore'
import { Button, Field, Input, Select } from '../../ui'
import { AREA, GROW } from '../parts'
import type { Say } from './bits'

/** Only what was changed here, so it can't put back what another device changed meanwhile. */
const edits = <T extends object>(was: T, now: T) => Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== was[k as keyof T])) as Partial<T>

const TEXTS = [
  ['learn', 'What to learn'],
  ['drill', 'Practice it'],
  ['use', 'Use it, on real calls'],
  ['practice', 'Use it, when you’re only practicing'],
  ['got_it', 'You’ve got it when'],
] as const

export function WeekForm({ week, say, close }: { week: Week; say: Say; close: () => void }) {
  const { road, editWeek } = useRoad()
  const [was] = useState(week)
  const [w, set] = useState(week)
  const [error, setError] = useState('')
  const save = (e: FormEvent) => {
    e.preventDefault()
    const { start, ...words } = edits(was, { ...w, title: w.title.trim() || was.title })
    const r = editWeek(week.id, words, week.done ? undefined : start)
    if (typeof r === 'string') return setError(r)
    say({ text: 'Saved.', undo: r })
    close()
  }
  return (
    <form onSubmit={save} className="panel grid gap-4 p-5 sm:p-7">
      <h1 className="text-[22px]">Change this week</h1>
      <Field label="Title">
        <Input required maxLength={120} value={w.title} onChange={(e) => set({ ...w, title: e.target.value })} className="h-11" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Week of" hint={week.done ? 'It’s done, so the date stays.' : 'If another week is there, they swap.'} error={error}>
          <Input type="date" required disabled={!!week.done} value={w.start} onChange={(e) => (setError(''), set({ ...w, start: e.target.value }))} className="h-11" />
        </Field>
        <Field label="Skill">
          <Select value={w.skill} onChange={(e) => set({ ...w, skill: e.target.value })} className="h-11">
            {road.skills.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {TEXTS.map(([k, label]) => (
        <Field key={k} label={label}>
          <textarea rows={2} maxLength={700} value={w[k]} onChange={(e) => set({ ...w, [k]: e.target.value })} className={AREA} style={GROW} />
        </Field>
      ))}
      <Buttons close={close} />
    </form>
  )
}

export function PartForm({ part, say, close }: { part: RoadPart; say: Say; close: () => void }) {
  const { editPart } = useRoad()
  const [was] = useState(part)
  const [p, set] = useState(part)
  const [error, setError] = useState('')
  const save = (e: FormEvent) => {
    e.preventDefault()
    const r = editPart(part.id, edits(was, { ...p, title: p.title.trim() || was.title, name: p.name.trim() || was.name }))
    if (typeof r === 'string') return setError(r)
    say({ text: 'Saved.', undo: r })
    close()
  }
  return (
    <form onSubmit={save} className="grid gap-4">
      <Field label="Title">
        <Input required maxLength={120} value={p.title} onChange={(e) => set({ ...p, title: e.target.value })} className="h-11" />
      </Field>
      <Field label="When in school">
        <Input required maxLength={120} value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} className="h-11" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts">
          <Input type="date" required value={p.start} onChange={(e) => (setError(''), set({ ...p, start: e.target.value }))} className="h-11" />
        </Field>
        <Field label="Ends">
          <Input type="date" required value={p.end} onChange={(e) => (setError(''), set({ ...p, end: e.target.value }))} className="h-11" />
        </Field>
      </div>
      <p role={error ? 'alert' : undefined} className={error ? 'text-[13px] text-neg' : 'text-[13px] text-text-2'}>
        {error || 'The part next to it moves too, so there’s no gap. Your weeks stay where they are.'}
      </p>
      <Field label="Note">
        <textarea rows={2} maxLength={400} value={p.note} onChange={(e) => set({ ...p, note: e.target.value })} className={AREA} style={GROW} />
      </Field>
      <Buttons close={close} />
    </form>
  )
}

const Buttons = ({ close }: { close: () => void }) => (
  <div className="flex gap-2">
    <Button type="submit" variant="primary" className="h-11 !px-6 !text-[14px]">
      Save
    </Button>
    <Button variant="ghost" onClick={close} className="h-11 !text-[14px]">
      Cancel
    </Button>
  </div>
)
