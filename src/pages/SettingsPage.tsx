import { AnimatePresence, motion } from 'framer-motion'
import { Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Button, GlassCard, PageHeader, Toggle } from '../components'
import { useActions } from '../lib/actions'
import { cn } from '../lib/cn'
import { UNIT_ONE, UNITS, type ActivityType, type Unit } from '../lib/engine'
import { fmtX, MULTIPLIERS, multiplierFor, RANKS, SKILL_IDS, SKILL_LABEL, xpForLevel, xpToNext, type Skill } from '../lib/progress'
import { useStore } from '../lib/store'
import { useToast } from '../lib/toast'
import { SKILL_ICON } from './dashboard/skillIcons'
import { fieldSm, selectCls, TypeCreator } from './log/fields'

/** Number field that commits on blur / Enter, so half-typed values never hit the engine. */
function RateInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    const v = Math.round(Number(draft) * 100) / 100
    if (v > 0 && v <= 100 && v !== value) onCommit(v)
    setDraft(null)
  }
  return (
    <input
      className={cn(fieldSm, 'text-right')}
      inputMode="decimal"
      aria-label="XP per unit"
      value={draft ?? String(value)}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ''))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setDraft(null)
      }}
    />
  )
}

function RuleRow({ t, count, xp }: { t: ActivityType; count: number; xp: number }) {
  const s = useStore()
  const toast = useToast()
  const Icon = SKILL_ICON[t.skill]
  const set = (patch: Partial<ActivityType>, msg: string) => {
    s.upsertType({ ...t, ...patch })
    toast(`✓ Rule updated: ${t.label}`, msg)
  }
  return (
    <motion.li layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.05] py-3 last:border-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-surface-3 text-text/80">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1 basis-32">
        <span className="block truncate text-[13.5px] font-medium text-text">{t.label}</span>
        <span className="block truncate font-mono text-[10.5px] text-muted">
          {t.builtin ? 'built-in' : 'custom'} · {count} {count === 1 ? 'entry' : 'entries'} · {xp.toLocaleString('en-US')}xp
        </span>
      </span>
      <span className="order-last flex w-full items-center gap-2 sm:order-none sm:w-auto">
        {/* unit: fixed for built-ins (the spec defines them) */}
        <span className="w-16 shrink-0 sm:w-[6.5rem]">
          {t.builtin ? (
            <span className="block px-1 font-mono text-[12px] text-muted">{t.unit}</span>
          ) : (
            <select className={selectCls} value={t.unit} aria-label="Unit" onChange={(e) => set({ unit: e.target.value as Unit }, `unit → ${e.target.value}`)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          )}
        </span>
        <span className="w-14 shrink-0">
          <RateInput value={t.xpPerUnit} onCommit={(v) => set({ xpPerUnit: v }, `${v} xp/${UNIT_ONE[t.unit]}`)} />
        </span>
        <span className="w-12 shrink-0 font-mono text-[11px] text-muted">xp/{UNIT_ONE[t.unit]}</span>
        <span className="min-w-0 flex-1 sm:w-36 sm:flex-none">
          <select className={selectCls} value={t.skill} aria-label="Skill" onChange={(e) => set({ skill: e.target.value as Skill }, `feeds ${SKILL_LABEL[e.target.value as Skill]}`)}>
            {SKILL_IDS.map((k) => (
              <option key={k} value={k}>
                {SKILL_LABEL[k]}
              </option>
            ))}
          </select>
        </span>
      </span>
      <span className="flex w-8 shrink-0 justify-end">
        {!t.builtin && (
          <button
            type="button"
            aria-label={`Delete ${t.label}`}
            disabled={count > 0}
            title={count > 0 ? 'In use: delete or re-type its entries first' : 'Delete type'}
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

function Rules() {
  const s = useStore()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const usage = useMemo(() => {
    const m = new Map<string, { count: number; xp: number }>()
    for (const i of s.items) {
      if (i.quest) continue
      const u = m.get(i.type) ?? { count: 0, xp: 0 }
      m.set(i.type, { count: u.count + 1, xp: u.xp + i.xp })
    }
    return m
  }, [s.items])
  const changed = s.rules.types.some((t) => {
    if (!t.builtin) return false
    const d = { workout: [1, 'strength'], reading: [2, 'mind'], coding: [1, 'code'], sales: [1, 'persuasion'] }[t.id]
    return d && (t.xpPerUnit !== d[0] || t.skill !== d[1])
  })

  return (
    <GlassCard
      title="XP rules"
      meta={
        <button
          type="button"
          disabled={!changed}
          onClick={() => {
            s.resetRules()
            toast('✓ Rules reset to defaults', 'built-in rates restored')
          }}
          className="flex items-center gap-1 text-xs font-medium text-text/80 transition-colors hover:text-accent disabled:opacity-30 disabled:hover:text-text/80"
        >
          <RotateCcw className="size-3" /> Reset defaults
        </button>
      }
      padding="lg"
      static
      className="lg:col-span-7 lg:row-span-3 lg:self-start"
    >
      <p className="mb-2 text-[12.5px] text-muted">
        XP = amount × rate{s.rules.streakMultiplier ? ' × streak multiplier' : ''}. XP is recomputed from these rules, so a change applies to your whole history.
      </p>
      <ul>
        <AnimatePresence initial={false}>
          {s.rules.types.map((t) => (
            <RuleRow key={t.id} t={t} count={usage.get(t.id)?.count ?? 0} xp={usage.get(t.id)?.xp ?? 0} />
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

function Streak() {
  const s = useStore()
  const toast = useToast()
  const on = s.rules.streakMultiplier
  const cur = multiplierFor(s.streak).index
  return (
    <GlassCard
      title="Streak multiplier"
      meta={
        <Toggle
          on={on}
          label="Streak multiplier"
          onChange={() => {
            s.setRules({ streakMultiplier: !on })
            toast(on ? '✓ Multiplier off' : '✓ Multiplier on', on ? 'flat XP' : 'consecutive days pay more')
          }}
        />
      }
      padding="lg"
      tilt={1.5}
      className="lg:col-span-5"
    >
      <p className="text-[12.5px] text-muted">Each entry earns the multiplier for the streak length on its own day.</p>
      <ul className={cn('mt-3 grid grid-cols-4 gap-1.5 transition-opacity', !on && 'opacity-40')}>
        {MULTIPLIERS.map((m, i) => (
          <li key={m.days} className={cn('rounded-xl border px-1 py-2 text-center', on && i === cur ? 'border-accent/40 bg-accent/10' : 'border-white/[0.06] bg-white/[0.02]')}>
            <span className={cn('block font-mono text-[13px] font-semibold', on && i === cur ? 'text-accent' : 'text-text/85')}>{fmtX(m.x)}</span>
            <span className="block font-mono text-[10px] text-muted">{m.days === 0 ? 'base' : `${m.days}d+`}</span>
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}

function Curve() {
  const { player, totalXp } = useStore()
  const rows = [1, 2, 3, 5, 10, 20, 35]
  return (
    <GlassCard title="Level curve" meta={<span className="font-mono text-[11px] text-muted">next = 100 × lvl^1.5</span>} padding="lg" tilt={1.5} className="lg:col-span-5">
      <table className="w-full font-mono text-[12px]">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-[0.12em] text-muted">
            <th className="pb-1.5 font-normal">lvl</th>
            <th className="pb-1.5 font-normal">rank</th>
            <th className="pb-1.5 text-right font-normal">to next</th>
            <th className="pb-1.5 text-right font-normal">total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => {
            const rank = [...RANKS].reverse().find((r) => l >= r.from)!
            const reached = totalXp >= xpForLevel(l)
            return (
              <tr key={l} className={cn('border-t border-white/[0.05]', l === player.level ? 'text-accent' : reached ? 'text-text/85' : 'text-muted')}>
                <td className="py-1.5">{l}</td>
                <td className="py-1.5 font-sans text-[12px]">{RANKS.some((r) => r.from === l) ? rank.title : ''}</td>
                <td className="py-1.5 text-right">{xpToNext(l).toLocaleString('en-US')}</td>
                <td className="py-1.5 text-right">{xpForLevel(l).toLocaleString('en-US')}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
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
      <PageHeader eyebrow="SETTINGS" title="Config." sub="Rates, skills and multipliers. Change a rule and every past entry is recomputed." />
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Rules />
        <Streak />
        <Curve />
        <ProfileAndData />
      </section>
    </div>
  )
}
