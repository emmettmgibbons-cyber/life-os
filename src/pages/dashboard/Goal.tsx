import { ChevronRight, Plus, Target } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Ticker } from '../../components'
import { fmtMinutes, useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, periodRange, UNIT_SHORT } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { typeIcon } from '../../lib/typeMeta'
import { useUI } from '../../lib/ui'
import { minutesOf, shortDay } from './data'
import { Card, PillButton, TextLink } from './kit'

const TICKS = 90

/** Fintech "monthly spending limit": big figure, date range, a full-width row of ticks, end labels. */
export function GoalMeter({ className }: { className?: string }) {
  const s = useStore()
  const { navigate } = useUI()
  const goal = s.settings.monthlyGoalHours * 60
  const done = useMemo(() => {
    const r = periodRange('month')
    return minutesOf(inRange(s.items, r.from, r.to))
  }, [s.items])
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const daysLeft = last.getDate() - now.getDate() + 1
  const pace = Math.max(0, Math.ceil((goal - done) / Math.max(1, daysLeft)))
  const filled = Math.round(Math.min(1, done / Math.max(1, goal)) * TICKS)

  return (
    <Card
      title="Monthly goal"
      meta={
        <button type="button" onClick={() => navigate('settings')} aria-label="Edit monthly goal" className="grid size-9 place-items-center rounded-full border border-white/[0.1] text-muted transition-colors hover:bg-surface-3 hover:text-text">
          <Target className="size-4" />
        </button>
      }
      className={className}
    >
      <p className="flex items-baseline gap-2">
        {done ? <Ticker value={done} format={(v) => fmtMinutes(Math.round(v))} className="text-[30px] font-semibold leading-none tracking-[-0.03em] tnum" /> : <span className="text-[30px] font-semibold leading-none text-text/40">—</span>}
        <span className="text-[14px] text-muted">of {s.settings.monthlyGoalHours}h</span>
      </p>
      <p className="mt-2 text-[12.5px] text-muted">
        From {shortDay(first)} to {shortDay(last)} {last.getFullYear()} · {done >= goal ? 'goal cleared' : `${daysLeft} days left, about ${fmtMinutes(pace)} a day`}
      </p>
      <div className="mt-5 flex h-8 items-stretch gap-[3px]" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={done} aria-label="Monthly goal progress">
        {Array.from({ length: TICKS }, (_, i) => (
          <span key={i} className={cn('min-w-px flex-1 rounded-full', i < filled ? 'bg-accent' : 'bg-white/[0.09]', i % 2 === 1 && 'max-sm:hidden')} />
        ))}
      </div>
      <div className="mt-3 flex justify-between text-[12.5px] text-muted">
        <span>Logged: <span className="text-text tnum">{fmtMinutes(done)}</span></span>
        <span>Goal: <span className="text-text tnum">{s.settings.monthlyGoalHours}h</span></span>
      </div>
    </Card>
  )
}

const PRESET = { minutes: 30, pages: 20, reps: 50 }

/** Fintech quick transfer: avatar carousel, amount, Log. */
export function QuickLog({ className }: { className?: string }) {
  const s = useStore()
  const actions = useActions()
  const { navigate } = useUI()
  const strip = useRef<HTMLDivElement>(null)
  const [sel, setSel] = useState(s.rules.types[0]?.id ?? '')
  const t = s.typeById(sel) ?? s.rules.types[0]
  const [amount, setAmount] = useState('')
  const n = Math.round(Number(amount || (t ? PRESET[t.unit] : 0)))
  return (
    <Card title="Quick log" meta={<TextLink onClick={() => navigate('log')}>Full form</TextLink>} className={className}>
      <div className="flex items-start gap-1">
        <div ref={strip} className="flex min-w-0 flex-1 gap-3 overflow-x-auto px-1 py-1 [scrollbar-width:none]">
          <button type="button" onClick={() => navigate('settings')} className="flex w-12 shrink-0 flex-col items-center gap-1.5" aria-label="Add an activity type">
            <span className="grid size-11 place-items-center rounded-full border border-dashed border-white/20 text-muted transition-colors hover:border-white/40 hover:text-text"><Plus className="size-4" /></span>
            <span className="text-[11px] text-muted">Add</span>
          </button>
          {s.rules.types.map((x) => {
            const Icon = typeIcon(x.id)
            const on = x.id === t?.id
            return (
              <button key={x.id} type="button" onClick={() => setSel(x.id)} aria-pressed={on} className="flex w-12 shrink-0 flex-col items-center gap-1.5">
                <span className={cn('grid size-11 place-items-center rounded-full bg-surface-3 transition-shadow', on ? 'text-text ring-2 ring-accent ring-offset-2 ring-offset-surface-2' : 'text-text/70 ring-1 ring-white/[0.08] hover:ring-white/20')}>
                  <Icon className="size-[18px]" />
                </span>
                <span className={cn('w-full truncate text-center text-[11px]', on ? 'text-text' : 'text-muted')} title={x.label}>{x.label}</span>
              </button>
            )
          })}
        </div>
        <button type="button" aria-label="Scroll types" onClick={() => strip.current?.scrollBy({ left: 120, behavior: 'smooth' })} className="mt-2.5 grid size-7 shrink-0 place-items-center rounded-full border border-white/[0.08] text-muted transition-colors hover:text-text">
          <ChevronRight className="size-4" />
        </button>
      </div>
      <form
        className="mt-4 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!t || !(n > 0)) return
          actions.log({ type: t.id, amount: n })
          setAmount('')
        }}
      >
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-white/[0.08] bg-surface-3 px-4 focus-within:border-accent/50">
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            placeholder={t ? String(PRESET[t.unit]) : '0'}
            aria-label={`Amount in ${t?.unit ?? 'units'}`}
            className="w-full min-w-0 bg-transparent text-[20px] font-semibold text-text outline-none tnum placeholder:text-text/35"
          />
          <span className="text-[13px] text-muted">{t ? UNIT_SHORT[t.unit] : ''}</span>
        </label>
        <PillButton type="submit" variant="accent" className="h-12 px-5" disabled={!t || !(n > 0)}>
          Log
        </PillButton>
      </form>
    </Card>
  )
}
