import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus, Rocket } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, GlassCard, Ticker } from '../../components'
import { useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { UNIT_SHORT } from '../../lib/engine'
import { typeIcon } from '../../lib/typeMeta'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { addDays, dayKey, formatDuration, fromKey } from '../../lib/time'
import { field, PRESETS, toAmount, TypeCreator } from './fields'

export function EntryForm({ className }: { className?: string }) {
  const s = useStore()
  const actions = useActions()
  const today = dayKey(Date.now())
  const [typeId, setTypeId] = useState(s.rules.types[0]?.id ?? 'workout')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')
  const [creating, setCreating] = useState(false)

  const type = s.typeById(typeId)
  const n = toAmount(amount)
  const valid = n > 0 && date <= today && /^\d{4}-\d{2}-\d{2}$/.test(date)

  // what that day will look like once this is logged
  const preview = useMemo(() => {
    const same = s.items.filter((i) => i.date === date && i.type === typeId)
    const before = same.reduce((a, i) => a + i.amount, 0)
    return { before, after: before + n, sessions: same.length + 1 }
  }, [s.items, date, typeId, n])

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!valid) return
    actions.log({ type: typeId, amount: n, note, date })
    setAmount('')
    setNote('')
    setDate(today)
  }

  const step = (d: number) => setAmount(String(Math.max(0, n + d)))
  const stepSize = type.unit === 'minutes' ? 5 : type.unit === 'pages' ? 5 : 10
  const TypeIcon = typeIcon(type.id)

  return (
    <GlassCard title="New commit" meta={<span className="label !text-[9.5px]">next {VERSION_PREFIX}{s.build + 1}</span>} padding="lg" tilt={1.5} className={className}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {/* TYPE */}
        <div className="flex flex-col gap-2">
          <span className="label">// TYPE</span>
          <div className="grid grid-cols-2 gap-1.5">
            {s.rules.types.map((t) => {
              const on = t.id === typeId
              const Icon = typeIcon(t.id)
              return (
                <motion.button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setTypeId(t.id)
                    setCreating(false)
                  }}
                  whileTap={{ scaleX: 1.03, scaleY: 0.94 }}
                  className={cn(
                    'group/t flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors',
                    on ? 'border-accent/40 bg-accent/[0.08]' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.04]',
                  )}
                >
                  <Icon className={cn('size-4 shrink-0', on ? 'text-accent' : 'text-muted group-hover/t:text-text')} />
                  <span className="min-w-0">
                    <span className={cn('block truncate text-[13px] font-medium', on ? 'text-text' : 'text-text/85')}>{t.label}</span>
                    <span className="block truncate font-mono text-[10.5px] text-muted">
                      {t.unit}
                    </span>
                  </span>
                </motion.button>
              )
            })}
            <button
              type="button"
              aria-expanded={creating}
              onClick={() => setCreating((c) => !c)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl border border-dashed px-3 py-2.5 text-[12.5px] transition-colors',
                creating ? 'border-accent/40 text-accent' : 'border-white/[0.12] text-muted hover:border-white/25 hover:text-text',
              )}
            >
              <Plus className="size-3.5" /> Custom
            </button>
          </div>
          <AnimatePresence initial={false}>
            {creating && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-1.5">
                  <TypeCreator
                    onCancel={() => setCreating(false)}
                    onCreated={(t) => {
                      setTypeId(t.id)
                      setCreating(false)
                    }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* AMOUNT */}
        <div className="flex flex-col gap-2">
          <span className="label">// AMOUNT · {type.unit.toUpperCase()}</span>
          <div className="flex gap-1.5">
            <button type="button" aria-label="Less" onClick={() => step(-stepSize)} className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/[0.08] text-muted transition-colors hover:bg-white/[0.05] hover:text-text">
              <Minus className="size-4" />
            </button>
            <div className="relative min-w-0 flex-1">
              <input
                className={cn(field, 'pr-16 text-center text-base')}
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                placeholder={String(PRESETS[type.unit][1])}
                aria-label={`Amount in ${type.unit}`}
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[12px] text-muted">{UNIT_SHORT[type.unit]}</span>
            </div>
            <button type="button" aria-label="More" onClick={() => step(stepSize)} className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/[0.08] text-muted transition-colors hover:bg-white/[0.05] hover:text-text">
              <Plus className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS[type.unit].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(String(p))}
                className={cn(
                  'rounded-lg border px-2.5 py-1 font-mono text-[11.5px] transition-colors',
                  n === p ? 'border-accent/40 bg-accent/10 text-accent' : 'border-white/[0.07] text-muted hover:border-white/15 hover:text-text',
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* DATE + NOTE */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="label flex items-center justify-between">
              // DATE
              <span className="flex gap-2 normal-case tracking-normal">
                {[
                  ['Today', today],
                  ['Yesterday', addDays(today, -1)],
                ].map(([l, d]) => (
                  <button key={l} type="button" onClick={() => setDate(d)} className={cn('transition-colors hover:text-text', date === d ? 'text-accent' : 'text-muted')}>
                    {l}
                  </button>
                ))}
              </span>
            </span>
            <input type="date" className={field} value={date} max={today} onChange={(e) => setDate(e.target.value || today)} aria-label="Date" />
          </div>
          <label className="flex flex-col gap-2">
            <span className="label">// NOTE · OPTIONAL</span>
            <input className={field} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={type.unit === 'pages' ? 'Deep Work, ch. 3' : 'legs, felt strong'} />
          </label>
        </div>

        {/* SUMMARY */}
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="label">// SUMMARY</span>
            <span className="flex items-center gap-1.5 text-[12px] text-muted">
              <TypeIcon className="size-3.5" /> {type.label}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Ticker value={n} className={cn('font-mono text-4xl font-semibold tracking-tight', valid ? 'text-text' : 'text-muted/50')} />
            <span className="font-mono text-sm text-muted">{UNIT_SHORT[type.unit]}</span>
          </div>
          <p className="mt-2 font-mono text-[11.5px] text-muted">
            {date === today ? 'today' : fromKey(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} ·{' '}
            <span className="text-text/80">
              {type.unit === 'minutes' ? formatDuration(preview.after) : `${preview.after} ${UNIT_SHORT[type.unit]}`}
            </span>{' '}
            of {type.label.toLowerCase()} in {preview.sessions} session{preview.sessions === 1 ? '' : 's'}
          </p>
        </div>

        <Button type="submit" variant="primary" size="lg" icon={<Rocket />} disabled={!valid}>
          Ship it
        </Button>
      </form>
    </GlassCard>
  )
}
