import { AnimatePresence, motion } from 'framer-motion'
import { Download, Plus, Trash2, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Button, GlassCard, PageHeader } from '../components'
import { fmtTotals, useActions } from '../lib/actions'
import { cn } from '../lib/cn'
import { UNITS, type ActivityType, type Unit } from '../lib/engine'
import { useStore } from '../lib/store'
import { useToast } from '../lib/toast'
import { typeIcon } from '../lib/typeMeta'
import { fieldSm, selectCls, TypeCreator } from './log/fields'

function TypeRow({ t, count, total }: { t: ActivityType; count: number; total: string }) {
  const s = useStore()
  const toast = useToast()
  const Icon = typeIcon(t.id)
  const [label, setLabel] = useState(t.label)
  const rename = () => {
    const v = label.trim().slice(0, 24)
    if (!v || v === t.label) return setLabel(t.label)
    s.upsertType({ ...t, label: v })
    toast(`✓ Renamed: ${t.label} → ${v}`)
  }
  return (
    <motion.li layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.05] py-3 last:border-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-surface-3 text-text/80">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1 basis-40">
        {t.builtin ? (
          <span className="block truncate text-[13.5px] font-medium text-text">{t.label}</span>
        ) : (
          <input
            className={cn(fieldSm, 'h-8 max-w-[220px] font-sans text-[13.5px] font-medium')}
            value={label}
            maxLength={24}
            aria-label={`Rename ${t.label}`}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={rename}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        )}
        <span className="mt-0.5 block truncate font-mono text-[10.5px] text-muted">
          {t.builtin ? 'built-in' : 'custom'} · {count} {count === 1 ? 'entry' : 'entries'}
          {count ? ` · ${total}` : ''}
        </span>
      </span>
      <span className="w-28 shrink-0">
        {t.builtin ? (
          <span className="block px-1 font-mono text-[12px] text-muted">{t.unit}</span>
        ) : (
          <select className={selectCls} value={t.unit} aria-label="Unit" onChange={(e) => (s.upsertType({ ...t, unit: e.target.value as Unit }), toast(`✓ ${t.label} now tracked in ${e.target.value}`))}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        )}
      </span>
      <span className="flex w-8 shrink-0 justify-end">
        {!t.builtin && (
          <button
            type="button"
            aria-label={`Delete ${t.label}`}
            disabled={count > 0}
            title={count > 0 ? 'In use: delete or change its entries first' : 'Delete type'}
            onClick={() => s.removeType(t.id) && toast(`↺ Type removed: ${t.label}`)}
            className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
      </span>
    </motion.li>
  )
}

function Types() {
  const s = useStore()
  const [adding, setAdding] = useState(false)
  const usage = useMemo(() => {
    const m = new Map<string, typeof s.items>()
    for (const i of s.items) m.set(i.type, [...(m.get(i.type) ?? []), i])
    return m
  }, [s.items])
  return (
    <GlassCard title="Activity types" meta={<span className="label !text-[9.5px]">{s.rules.types.length} types</span>} padding="lg" static className="lg:col-span-7 lg:row-span-2 lg:self-start">
      <p className="mb-2 text-[12.5px] text-muted">Each type is tracked in its own unit. Custom types can be renamed, change unit, or be deleted once nothing uses them.</p>
      <ul>
        <AnimatePresence initial={false}>
          {s.rules.types.map((t) => (
            <TypeRow key={t.id} t={t} count={usage.get(t.id)?.length ?? 0} total={fmtTotals(usage.get(t.id) ?? [])} />
          ))}
        </AnimatePresence>
      </ul>
      <div className="mt-3">
        <AnimatePresence mode="wait" initial={false}>
          {adding ? (
            <motion.div key="form" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <TypeCreator onCancel={() => setAdding(false)} onCreated={() => setAdding(false)} />
            </motion.div>
          ) : (
            <motion.div key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Button variant="glass" size="sm" icon={<Plus />} onClick={() => setAdding(true)}>
                Add custom type
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GlassCard>
  )
}

function Goal() {
  const s = useStore()
  const toast = useToast()
  const [v, setV] = useState(String(s.settings.monthlyGoalHours))
  const n = Math.round(Number(v))
  const valid = n > 0 && n <= 744 && n !== s.settings.monthlyGoalHours
  return (
    <GlassCard title="Monthly goal" padding="lg" tilt={1.5} className="lg:col-span-5">
      <p className="text-[12.5px] text-muted">Hours of time-based activity to aim for each month. Drives the goal bar on the dashboard and the battery in the top bar.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          s.setSettings({ monthlyGoalHours: n })
          toast(`✓ Monthly goal: ${n}h`, `about ${Math.round((n * 60) / 30)} min a day`)
        }}
      >
        <label className="relative w-32">
          <input className={cn(fieldSm, 'pr-8 text-right')} value={v} inputMode="numeric" onChange={(e) => setV(e.target.value.replace(/\D/g, '').slice(0, 3))} aria-label="Monthly goal in hours" />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[12px] text-muted">h</span>
        </label>
        <Button type="submit" size="sm" variant="glass" disabled={!valid}>
          Save
        </Button>
      </form>
    </GlassCard>
  )
}

function ProfileAndData() {
  const s = useStore()
  const actions = useActions()
  const [name, setName] = useState(s.settings.name)
  const file = useRef<HTMLInputElement>(null)
  return (
    <GlassCard title="Profile & data" padding="lg" tilt={1.5} className="lg:col-span-5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          actions.rename(name)
        }}
      >
        <input className={fieldSm} value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label="Name" />
        <Button type="submit" size="sm" variant="glass" disabled={!name.trim() || name.trim() === s.settings.name}>
          Save
        </Button>
      </form>
      <p className="mt-4 font-mono text-[11.5px] text-muted">
        {s.entries.length} entries · {s.rules.types.length} types · stored in this browser (localStorage)
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="glass" icon={<Download />} onClick={actions.exportJson} disabled={!s.entries.length}>
          Export JSON
        </Button>
        <Button size="sm" variant="glass" icon={<Upload />} onClick={() => file.current?.click()}>
          Import
        </Button>
        <Button size="sm" variant="ghost" icon={<Trash2 />} onClick={actions.wipe} disabled={!s.entries.length}>
          Wipe entries
        </Button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void actions.importJson(f)
            e.target.value = ''
          }}
        />
      </div>
    </GlassCard>
  )
}

export function SettingsPage() {
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <PageHeader eyebrow="SETTINGS" title="Settings." sub="Activity types, your monthly goal, and your data." />
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Types />
        <Goal />
        <ProfileAndData />
      </section>
    </div>
  )
}
