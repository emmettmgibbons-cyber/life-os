import { Send } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Avatar, Button, GlassCard, HeadLink, TickBar } from '../../components'
import { fmtMinutes, useActions } from '../../lib/actions'
import { UNIT_SHORT, inRange, periodRange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { useUI } from '../../lib/ui'
import { cn } from '../../lib/cn'
import { minutesOf } from './shared'

/** Monthly goal with a tick progress bar (the "spending limit" card). */
export function GoalCard({ className }: { className?: string }) {
  const s = useStore()
  const { navigate } = useUI()
  const goal = s.settings.monthlyGoalHours * 60
  const done = useMemo(() => {
    const r = periodRange('month')
    return minutesOf(inRange(s.items, r.from, r.to))
  }, [s.items])
  const now = new Date()
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate()
  const pace = daysLeft > 0 ? Math.max(0, Math.ceil((goal - done) / daysLeft)) : 0
  return (
    <GlassCard title="Monthly goal" meta={<HeadLink onClick={() => navigate('settings')}>Edit</HeadLink>} padding="lg" tilt={1.5} className={className}>
      <div className="flex items-end justify-between gap-2">
        <p className="font-mono text-[1.55rem] font-semibold leading-none tracking-[-0.03em]">
          {fmtMinutes(done)} <span className="text-[13px] font-normal text-muted">/ {s.settings.monthlyGoalHours}h</span>
        </p>
        <span className="font-mono text-[12px] text-accent">{Math.min(100, Math.round((done / Math.max(1, goal)) * 100))}%</span>
      </div>
      <TickBar value={done} max={goal} ticks={48} className="mt-4" />
      <p className="mt-3 text-[12px] text-muted">
        {done >= goal ? 'Goal cleared. Ship more anyway.' : `${daysLeft}d left · about ${fmtMinutes(pace)} a day to hit it`}
      </p>
    </GlassCard>
  )
}

const PRESET: Record<string, number> = { minutes: 30, pages: 20, reps: 50 }

/** Pick a type, set an amount, log it (the "quick transfer" card). */
export function QuickLog({ className }: { className?: string }) {
  const s = useStore()
  const actions = useActions()
  const { navigate } = useUI()
  const [sel, setSel] = useState(s.rules.types[0]?.id ?? '')
  const t = s.typeById(sel) ?? s.rules.types[0]
  const [amount, setAmount] = useState('')
  const n = Math.round(Number(amount || (t ? PRESET[t.unit] : 0)))
  return (
    <GlassCard title="Quick log" meta={<HeadLink onClick={() => navigate('log')}>Full form</HeadLink>} padding="lg" static className={className}>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {s.rules.types.map((x) => (
          <button key={x.id} type="button" onClick={() => setSel(x.id)} className="flex w-14 shrink-0 flex-col items-center gap-1.5">
            <Avatar label={x.label} size={42} active={x.id === t?.id} />
            <span className={cn('w-full truncate text-center text-[11px]', x.id === t?.id ? 'text-text' : 'text-muted')}>{x.label}</span>
          </button>
        ))}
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
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 focus-within:border-accent/40">
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            placeholder={t ? String(PRESET[t.unit]) : '0'}
            aria-label="Amount"
            className="w-full min-w-0 bg-transparent font-mono text-[1.15rem] font-semibold text-text outline-none placeholder:text-text/35"
          />
          <span className="font-mono text-[12px] text-muted">{t ? UNIT_SHORT[t.unit] : ''}</span>
        </label>
        <Button type="submit" variant="primary" icon={<Send />} disabled={!t || !(n > 0)}>
          Log
        </Button>
      </form>
    </GlassCard>
  )
}
