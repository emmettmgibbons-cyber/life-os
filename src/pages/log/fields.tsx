import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components'
import { matchType } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { UNITS, type ActivityType, type Unit } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { useToast } from '../../lib/toast'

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

/** Inline form to add a custom activity type. */
export function TypeCreator({ onCreated, onCancel, initialName = '' }: { onCreated: (t: ActivityType) => void; onCancel?: () => void; initialName?: string }) {
  const store = useStore()
  const toast = useToast()
  const [name, setName] = useState(initialName)
  const [unit, setUnit] = useState<Unit>('minutes')

  const clash = name.trim() ? matchType(store.rules.types, name) : undefined
  const valid = name.trim().length > 0 && !clash

  const create = () => {
    if (!valid) return
    const t = store.createType(name.trim().slice(0, 24), { unit })
    toast(`✓ New type: ${t.label}`, `tracked in ${t.unit}`)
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
      <input
        autoFocus
        className={fieldSm}
        value={name}
        maxLength={24}
        placeholder="e.g. Meditation"
        onChange={(e) => setName(e.target.value)}
        aria-label="Type name"
      />
      {clash && <p className="-mt-1 font-mono text-[11px] text-muted">“{clash.label}” already exists.</p>}
      <Pills value={unit} options={UNITS} onChange={setUnit} />
      <Button variant="glass" size="sm" icon={<Check />} disabled={!valid} onClick={create} className="self-start">
        Add type
      </Button>
    </div>
  )
}
