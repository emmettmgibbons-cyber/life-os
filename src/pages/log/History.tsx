import { AnimatePresence, motion } from 'framer-motion'
import { Check, Pencil, Search, Target, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, GlassCard } from '../../components'
import { fmtAmount, useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { UNIT_SHORT, type Item } from '../../lib/engine'
import { fmtX, SKILL_LABEL } from '../../lib/progress'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { addDays, dayKey, formatClock, fromKey } from '../../lib/time'
import { SKILL_ICON } from '../dashboard/skillIcons'
import { EmptyState } from '../shared'
import { fieldSm, selectCls, toAmount } from './fields'

const PAGE = 40

function dayTitle(key: string, today: string) {
  if (key === today) return 'Today'
  if (key === addDays(today, -1)) return 'Yesterday'
  return fromKey(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: key.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })
}

function EditRow({ item, onDone }: { item: Item; onDone: () => void }) {
  const s = useStore()
  const actions = useActions()
  const today = dayKey(Date.now())
  const [type, setType] = useState(item.type)
  const [amount, setAmount] = useState(String(item.amount))
  const [date, setDate] = useState(item.date)
  const [note, setNote] = useState(item.note ?? '')
  const unit = s.typeById(type).unit
  const n = toAmount(amount)
  const valid = n > 0 && date <= today

  const save = () => {
    if (!valid) return
    actions.update(item.id, { type, amount: n, date, note })
    onDone()
  }

  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div
        className="mx-1 mb-2 mt-1 grid grid-cols-2 gap-2 rounded-xl border border-accent/25 bg-accent/[0.04] p-3 sm:grid-cols-[1.2fr_1fr_1.2fr]"
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
          if (e.key === 'Escape') onDone()
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="label !text-[9px]">type</span>
          <select className={selectCls} value={type} onChange={(e) => setType(e.target.value)}>
            {s.rules.types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="label !text-[9px]">{UNIT_SHORT[unit]}</span>
          <input autoFocus className={fieldSm} value={amount} inputMode="numeric" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        </label>
        <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
          <span className="label !text-[9px]">date</span>
          <input type="date" className={fieldSm} value={date} max={today} onChange={(e) => setDate(e.target.value || item.date)} />
        </label>
        <label className="col-span-2 flex flex-col gap-1 sm:col-span-3">
          <span className="label !text-[9px]">note</span>
          <input className={fieldSm} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="optional" />
        </label>
        <div className="col-span-2 flex justify-end gap-2 sm:col-span-3">
          <Button size="sm" variant="ghost" icon={<X />} onClick={onDone}>
            Cancel
          </Button>
          <Button size="sm" variant="primary" icon={<Check />} onClick={save} disabled={!valid}>
            Commit
          </Button>
        </div>
      </div>
    </motion.div>
  )
}

function Row({ item, editing, onEdit }: { item: Item; editing: boolean; onEdit: (v: boolean) => void }) {
  const actions = useActions()
  const Icon = item.quest ? Target : SKILL_ICON[item.skill]
  return (
    <motion.li layout="position" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
      <div className={cn('group/row flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors', editing ? 'bg-white/[0.04]' : 'hover:bg-white/[0.03]')}>
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full border', item.quest ? 'border-accent/35 bg-accent/10 text-accent' : 'border-white/[0.08] bg-surface-3 text-text/80')}>
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] text-text">
            {item.quest ? (
              <>
                Quest <span className="text-muted">· {item.quest.title}</span>
              </>
            ) : (
              <>
                {item.label} <span className="font-mono text-[12px] text-text/60">{fmtAmount(item.amount, item.unit)}</span>
                {item.note && <span className="text-muted"> · {item.note}</span>}
              </>
            )}
          </span>
          <span className="block truncate font-mono text-[10.5px] text-muted/80">
            {item.hash} · {SKILL_LABEL[item.skill]} · {formatClock(new Date(item.ts), false)}
            <span className="hidden sm:inline"> · {VERSION_PREFIX}{item.build}</span>
          </span>
        </span>
        <span className="text-right">
          <span className="block font-mono text-[13px] font-medium text-accent">+{item.xp}</span>
          {item.mult > 1 && <span className="block font-mono text-[10px] text-muted">{fmtX(item.mult)}</span>}
        </span>
        <span className="flex shrink-0 gap-0.5 transition-opacity md:opacity-0 md:group-hover/row:opacity-100 md:focus-within:opacity-100">
          {!item.quest && (
            <button type="button" aria-label="Edit" onClick={() => onEdit(!editing)} className={cn('grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/[0.06] hover:text-text', editing ? 'text-accent' : 'text-muted')}>
              <Pencil className="size-3.5" />
            </button>
          )}
          {!item.synthetic && <button type="button" aria-label="Delete" onClick={() => actions.remove(item)} className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text">
            <Trash2 className="size-3.5" />
          </button>}
        </span>
      </div>
      <AnimatePresence initial={false}>{editing && <EditRow item={item} onDone={() => onEdit(false)} />}</AnimatePresence>
    </motion.li>
  )
}

export function History({ className }: { className?: string }) {
  const s = useStore()
  const today = dayKey(Date.now())
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [limit, setLimit] = useState(PAGE)
  const [editing, setEditing] = useState<string | null>(null)

  const used = useMemo(() => {
    const ids = new Set(s.items.map((i) => (i.quest ? 'quest' : i.type)))
    return [...s.rules.types.filter((t) => ids.has(t.id)).map((t) => ({ id: t.id, label: t.label })), ...(ids.has('quest') ? [{ id: 'quest', label: 'Quests' }] : [])]
  }, [s.items, s.rules.types])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return s.items.filter((i) => {
      if (filter !== 'all' && (i.quest ? 'quest' : i.type) !== filter) return false
      if (!needle) return true
      return `${i.label} ${i.note ?? ''} ${i.quest?.title ?? ''} ${i.hash} ${SKILL_LABEL[i.skill]}`.toLowerCase().includes(needle)
    })
  }, [s.items, q, filter])

  const shown = filtered.slice(0, limit)
  const groups = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const i of shown) m.set(i.date, [...(m.get(i.date) ?? []), i])
    return [...m.entries()]
  }, [shown])
  const filteredXp = filtered.reduce((a, i) => a + i.xp, 0)

  return (
    <GlassCard
      title="History"
      meta={
        <span className="font-mono text-[11.5px] text-muted">
          {filtered.length} commits · <span className="text-accent">{filteredXp.toLocaleString('en-US')}xp</span>
        </span>
      }
      padding="lg"
      static
      className={className}
    >
      {s.items.length > 0 && (
        <div className="mb-4 flex flex-col gap-2.5">
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input className={cn(fieldSm, 'pl-8')} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes, types, hashes…" aria-label="Search history" />
          </label>
          <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
            {[{ id: 'all', label: 'All' }, ...used].map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={filter === t.id}
                onClick={() => {
                  setFilter(t.id)
                  setLimit(PAGE)
                }}
                className={cn(
                  'shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors',
                  filter === t.id ? 'border-accent/40 bg-accent/10 text-accent' : 'border-white/[0.07] text-muted hover:border-white/15 hover:text-text',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {s.items.length === 0 ? (
        <EmptyState />
      ) : filtered.length === 0 ? (
        <EmptyState>Nothing matches. Back to work.</EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map(([day, items]) => {
            const allDay = s.items.filter((i) => i.date === day)
            return (
              <section key={day}>
                <p className="label flex justify-between border-b border-white/[0.05] px-2 pb-1.5">
                  <span>{dayTitle(day, today)}</span>
                  <span>
                    {allDay.length} · <span className="text-accent">+{allDay.reduce((a, e) => a + e.xp, 0)}xp</span>
                  </span>
                </p>
                <ul className="mt-1 flex flex-col">
                  <AnimatePresence initial={false}>
                    {items.map((i) => (
                      <Row key={i.id} item={i} editing={editing === i.id} onEdit={(v) => setEditing(v ? i.id : null)} />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            )
          })}
          {filtered.length > limit && (
            <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE)} className="self-center">
              Show {Math.min(PAGE, filtered.length - limit)} more · {filtered.length - limit} left
            </Button>
          )}
        </div>
      )}
    </GlassCard>
  )
}
