import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Minus, Plus, Rocket } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, GlassCard, Ticker } from '../../components'
import { useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { derive, UNIT_ONE, UNIT_SHORT, type Entry } from '../../lib/engine'
import { fmtX, SKILL_LABEL } from '../../lib/progress'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { addDays, dayKey } from '../../lib/time'
import { SKILL_ICON } from '../dashboard/skillIcons'
import { field, PRESETS, toAmount, TypeCreator } from './fields'

const PREVIEW_ID = '__preview__'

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

  // exact preview: run the engine with the entry added (streak multiplier for that date included)
  const preview = useMemo(() => {
    if (!valid) return null
    const ghost: Entry = { id: PREVIEW_ID, hash: '', type: typeId, amount: n, date, ts: Date.now(), build: 0 }
    const after = derive([ghost, ...s.entries], s.rules)
    const item = after.items.find((i) => i.id === PREVIEW_ID)!
    const before = s.skills.find((x) => x.id === item.skill)!
    const skillAfter = after.skills.find((x) => x.id === item.skill)!
    return { item, levelUp: after.player.level > s.player.level ? after.player.level : null, skillUp: skillAfter.level > before.level ? skillAfter.level : null }
  }, [valid, typeId, n, date, s.entries, s.rules, s.skills, s.player.level])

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
  const SkillIcon = SKILL_ICON[type.skill]

  return (
    <GlassCard title="New commit" meta={<span className="label !text-[9.5px]">next {VERSION_PREFIX}{s.build + 1}</span>} padding="lg" tilt={1.5} className={className}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {/* TYPE */}
        <div className="flex flex-col gap-2">
          <span className="label">// TYPE</span>
          <div className="grid grid-cols-2 gap-1.5">
            {s.rules.types.map((t) => {
              const on = t.id === typeId
              const Icon = SKILL_ICON[t.skill]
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
                      {t.xpPerUnit}xp/{UNIT_ONE[t.unit]} · {SKILL_LABEL[t.skill]}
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

        {/* PREVIEW */}
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="label">// PREVIEW</span>
            <span className="flex items-center gap-1.5 text-[12px] text-muted">
              <SkillIcon className="size-3.5" /> {SKILL_LABEL[type.skill]}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Ticker value={preview?.item.xp ?? 0} format={(v) => `+${Math.round(v)}`} className={cn('font-mono text-4xl font-semibold tracking-tight', preview ? 'text-accent text-glow' : 'text-muted/50')} />
            <span className="font-mono text-sm text-muted">xp</span>
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 font-mono text-[11.5px] text-muted">
            <span className="text-text/80">{n || 0} {UNIT_SHORT[type.unit]}</span>×<span className="text-text/80">{type.xpPerUnit}xp</span>
            {s.rules.streakMultiplier && (
              <>
                ×<span className={cn(preview && preview.item.mult > 1 ? 'text-accent' : 'text-text/80')}>{fmtX(preview?.item.mult ?? 1)}</span>
                <span className="text-muted/70">streak</span>
              </>
            )}
            <ArrowRight className="size-3" />
            <span className="text-text/80">{SKILL_LABEL[type.skill]}</span>
          </p>
          <AnimatePresence initial={false}>
            {preview && (preview.levelUp || preview.skillUp) && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden font-mono text-[11.5px] text-accent">
                <span className="block pt-2">
                  {preview.levelUp && `▲ level ${preview.levelUp}  `}
                  {preview.skillUp && `▲ ${SKILL_LABEL[type.skill]} lv ${preview.skillUp}`}
                </span>
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <Button type="submit" variant="primary" size="lg" icon={<Rocket />} disabled={!valid}>
          Ship it
        </Button>
      </form>
    </GlassCard>
  )
}
