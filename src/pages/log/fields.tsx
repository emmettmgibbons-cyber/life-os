import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components'
import { matchType } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { UNIT_ONE, UNITS, type ActivityType, type Unit } from '../../lib/engine'
import { inferSkill, SKILL_IDS, SKILL_LABEL, type Skill } from '../../lib/progress'
import { useStore } from '../../lib/store'
import { useToast } from '../../lib/toast'
import { SKILL_ICON } from '../dashboard/skillIcons'

export const field =
  'h-11 w-full min-w-0 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 font-mono text-sm text-text placeholder:text-muted/60 transition-colors focus:border-accent/40 focus:bg-white/[0.05] focus:outline-none'
export const fieldSm =
  'h-9 w-full min-w-0 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 font-mono text-[13px] text-text placeholder:text-muted/60 transition-colors focus:border-accent/40 focus:outline-none'
/** native selects: solid fill so the dropdown list is readable */
export const selectCls = cn(fieldSm, 'cursor-pointer bg-surface-2 pr-7')

export const PRESETS: Record<Unit, number[]> = {
  minutes: [15, 30, 45, 60, 90],
  pages: [10, 20, 30, 50],
  reps: [20, 50, 100, 200],
}

/** Clamp a typed amount to a positive integer. */
export const toAmount = (s: string) => Math.max(0, Math.min(9999, Math.round(Number(s.replace(/[^\d.]/g, '')) || 0)))

/** Small pill picker. */
export function Pills<T extends string>({ value, options, onChange, render }: { value: T; options: readonly T[]; onChange: (v: T) => void; render?: (v: T) => React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === value}
          onClick={() => onChange(o)}
          className={cn(
            'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors',
            o === value ? 'border-accent/40 bg-accent/10 text-accent' : 'border-white/[0.07] text-muted hover:border-white/15 hover:text-text',
          )}
        >
          {render ? render(o) : o}
        </button>
      ))}
    </div>
  )
}

export const SkillLabel = ({ skill }: { skill: Skill }) => {
  const Icon = SKILL_ICON[skill]
  return (
    <>
      <Icon className="size-3.5" />
      {SKILL_LABEL[skill]}
    </>
  )
}

/** Inline form to add a custom activity type. */
export function TypeCreator({ onCreated, onCancel, initialName = '' }: { onCreated: (t: ActivityType) => void; onCancel?: () => void; initialName?: string }) {
  const store = useStore()
  const toast = useToast()
  const [name, setName] = useState(initialName)
  const [unit, setUnit] = useState<Unit>('minutes')
  const [rate, setRate] = useState('1')
  const [skill, setSkill] = useState<Skill>(() => inferSkill(initialName))
  const [touchedSkill, setTouchedSkill] = useState(false)

  const clash = name.trim() ? matchType(store.rules.types, name) : undefined
  const r = Number(rate)
  const valid = name.trim().length > 0 && !clash && r > 0 && r <= 100

  const create = () => {
    if (!valid) return
    const t = store.createType(name.trim().slice(0, 24), { unit, xpPerUnit: Math.round(r * 100) / 100, skill })
    toast(`✓ New type: ${t.label}`, `${t.xpPerUnit} xp/${UNIT_ONE[t.unit]} · ${SKILL_LABEL[t.skill]}`)
    onCreated(t)
  }

  return (
    <div
      className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5"
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          create()
        }
        if (e.key === 'Escape') onCancel?.()
      }}
    >
      <div className="flex items-center justify-between">
        <span className="label">// NEW TYPE</span>
        {onCancel && (
          <button type="button" aria-label="Cancel" onClick={onCancel} className="grid size-6 place-items-center rounded-md text-muted hover:bg-white/[0.06] hover:text-text">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input
          autoFocus
          className={fieldSm}
          value={name}
          maxLength={24}
          placeholder="e.g. Meditation"
          onChange={(e) => {
            setName(e.target.value)
            if (!touchedSkill) setSkill(inferSkill(e.target.value))
          }}
          aria-label="Type name"
        />
        <label className="flex items-center gap-1.5 font-mono text-[12px] text-muted">
          <span className="w-14"><input className={cn(fieldSm, 'text-right')} value={rate} inputMode="decimal" onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ''))} aria-label="XP per unit" /></span>
          xp/{UNIT_ONE[unit]}
        </label>
      </div>
      {clash && <p className="-mt-1 font-mono text-[11px] text-muted">“{clash.label}” already exists.</p>}
      <Pills value={unit} options={UNITS} onChange={setUnit} />
      <Pills
        value={skill}
        options={SKILL_IDS}
        onChange={(s) => {
          setSkill(s)
          setTouchedSkill(true)
        }}
        render={(s) => <SkillLabel skill={s} />}
      />
      <Button variant="glass" size="sm" icon={<Check />} disabled={!valid} onClick={create} className="self-start">
        Add type
      </Button>
    </div>
  )
}
