import { useState } from 'react'
import { go, hrefFor } from '../hooks/useHashRoute'
import { homeStages, LIMITS, skillsIn, type Framework } from '../lib/funnel'
import { useNotes } from '../lib/notes'
import { Button, Select } from '../ui'
import { Back, Block, Editable, NumberedList } from './parts'

export function FrameworkPage({ framework: x }: { framework: Framework }) {
  const api = useNotes()
  const { funnel } = api
  const [confirm, setConfirm] = useState(false)
  const used = funnel.skills.filter((s) => s.framework_id === x.id)
  const setSteps = (steps: string[]) => api.updateFramework(x.id, { steps })

  return (
    <div className="flex flex-col gap-6">
      <header>
        <Back to={{ page: 'frameworks' }}>All frameworks</Back>
        <h1 className="mt-2">
          <Editable label="name" value={x.name} max={LIMITS.name} onSave={(name) => api.updateFramework(x.id, { name })} className="text-[26px] leading-tight tracking-[-0.025em] text-text" />
        </h1>
        <div className="mt-1.5 max-w-[640px]">
          <Editable label="description" value={x.description} placeholder="When do you use it?" max={LIMITS.description} onSave={(description) => api.updateFramework(x.id, { description })} className="text-[14px] leading-relaxed text-text-2" />
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Block title="Steps">
          <NumberedList
            noun="step"
            placeholder="Add a step"
            full={x.steps.length >= LIMITS.steps}
            items={x.steps.map((text, i) => ({ id: String(i), text }))}
            onAdd={(t) => setSteps([...x.steps, t])}
            onEdit={(id, t) => setSteps(x.steps.map((s, i) => (i === Number(id) ? t : s)))}
            onMove={(id, dir) => {
              const i = Number(id)
              const next = [...x.steps]
              ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
              setSteps(next)
            }}
            onDelete={(id) => setSteps(x.steps.filter((_, i) => i !== Number(id)))}
          />
        </Block>

        <div className="flex min-w-0 flex-col gap-5">
          <Block title="Used on">
            {used.length > 0 && (
              <ul className="mb-3">
                {used.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3">
                    <a href={hrefFor({ page: 'topic', id: s.id })} className="min-w-0 flex-1 truncate py-2 text-[14px] text-text hover:underline">
                      {s.name}
                    </a>
                    <Button size="sm" variant="ghost" aria-label={`Remove from ${s.name}`} onClick={() => api.updateSkill(s.id, { framework_id: null })}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <Select aria-label="Use this framework on" value="" onChange={(e) => api.updateSkill(e.target.value, { framework_id: x.id })}>
              <option value="">Use it on…</option>
              {homeStages(funnel).map((st) => (
                <optgroup key={st.id} label={st.name}>
                  {skillsIn(funnel, st.id)
                    .filter((s) => s.framework_id !== x.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.framework_id ? ' (replaces its framework)' : ''}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>
          </Block>
          <div className="flex min-h-9 flex-wrap items-center gap-2 px-1">
            {confirm ? (
              <>
                <p className="mr-auto text-[13px] text-text-2">Delete this framework? Your objections and notes stay.</p>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    api.deleteFramework(x.id)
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
      </div>
    </div>
  )
}
