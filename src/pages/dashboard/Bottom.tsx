import { ArrowRight, ChevronLeft, ChevronRight, Minus, Plus, Target } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Avatar, Button, GlassCard, HeadLink, StatNumber, TickBar } from '../../components'
import { useActions } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { kindBreakdown } from '../../lib/stats'
import { useStore, WEEKLY_TARGET_HOURS } from '../../lib/store'
import { startOfWeek } from '../../lib/time'
import { useUI } from '../../lib/ui'
import { EmptyState } from '../shared'

const fmtDay = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })

/** Weekly hours vs target, tick-bar style (the "Monthly spending limit" panel). */
export function WeeklyTarget() {
  const { weekMinutes } = useStore()
  const { openPalette } = useUI()
  const hours = weekMinutes / 60
  const start = startOfWeek()
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  const left = Math.max(0, WEEKLY_TARGET_HOURS - hours)

  return (
    <GlassCard title="Weekly target" padding="lg" className="h-full" tilt={1.5}
      meta={
        <button type="button" aria-label="Log time" onClick={() => openPalette('log ')} className="grid size-8 place-items-center rounded-full border border-white/10 text-muted transition-colors hover:text-text">
          <Target className="size-4" />
        </button>
      }
    >
      <div className="flex items-baseline gap-2">
        <StatNumber value={hours} decimals={1} suffix="h" size="lg" showDelta={false} />
        <span className="font-mono text-sm text-muted">/ {WEEKLY_TARGET_HOURS}h</span>
      </div>
      <p className="mt-3 text-[12.5px] text-muted">
        From {fmtDay(start)} to {fmtDay(end)}
      </p>
      <TickBar className="mt-3" value={hours} max={WEEKLY_TARGET_HOURS} />
      <div className="mt-3 flex justify-between text-[12px] text-muted">
        <span>
          Logged <span className="font-mono text-text/85">{hours.toFixed(1)}h</span>
        </span>
        <span>{left > 0 ? <>
          <span className="font-mono text-text/85">{left.toFixed(1)}h</span> to go
        </> : <span className="text-accent">Target hit. Ship more.</span>}</span>
      </div>
    </GlassCard>
  )
}

const DEFAULT_KINDS = ['deep-work', 'workout', 'sales', 'reading', 'outreach', 'design', 'learning']

/** Pick a stream, set minutes, ship (the "Quick transfer" panel). */
export function QuickLog() {
  const { logs } = useStore()
  const actions = useActions()
  const { openPalette } = useUI()
  const kinds = useMemo(() => {
    const used = kindBreakdown(logs).map((k) => k.kind)
    return [...new Set([...used, ...DEFAULT_KINDS])].slice(0, 7)
  }, [logs])
  const [sel, setSel] = useState(0)
  const [minutes, setMinutes] = useState(45)
  const [offset, setOffset] = useState(0)
  const visible = 5
  const kind = kinds[Math.min(sel, kinds.length - 1)]

  return (
    <GlassCard title="Quick log" meta={<HeadLink onClick={() => openPalette('log ')}>Custom <ArrowRight className="size-3" /></HeadLink>} padding="lg" className="h-full" tilt={1.5}>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Previous" disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - 1))} className="grid size-8 shrink-0 place-items-center rounded-full border border-white/10 text-muted transition-colors enabled:hover:text-text disabled:opacity-30">
          <ChevronLeft className="size-4" />
        </button>
        <div className="flex flex-1 items-center justify-around">
          {kinds.slice(offset, offset + visible).map((k, i) => {
            const idx = offset + i
            const on = idx === sel
            return (
              <button key={k} type="button" onClick={() => setSel(idx)} title={k} className={cn('rounded-full transition-transform duration-300', on ? 'scale-110' : 'opacity-70 hover:opacity-100')}>
                <Avatar label={k} size={38} active={on} />
              </button>
            )
          })}
        </div>
        <button type="button" aria-label="Next" disabled={offset + visible >= kinds.length} onClick={() => setOffset((o) => Math.min(kinds.length - visible, o + 1))} className="grid size-8 shrink-0 place-items-center rounded-full border border-white/10 text-muted transition-colors enabled:hover:text-text disabled:opacity-30">
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2 pl-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11.5px] text-muted">{kind}</p>
          <p className="font-mono text-xl font-semibold tabular-nums">
            {minutes}
            <span className="ml-1 text-sm font-normal text-muted">min</span>
          </p>
        </div>
        <Button size="icon" variant="ghost" aria-label="Less" className="!size-8 !rounded-lg" onClick={() => setMinutes((m) => Math.max(5, m - 15))}>
          <Minus className="size-4" />
        </Button>
        <Button size="icon" variant="glass" aria-label="More" className="!size-8 !rounded-lg" onClick={() => setMinutes((m) => Math.min(600, m + 15))}>
          <Plus className="size-4" />
        </Button>
        <Button variant="primary" onClick={() => actions.log(kind, minutes)}>
          Ship it
        </Button>
      </div>
    </GlassCard>
  )
}

/** Recent commits table (the "Transaction" panel). */
export function CommitsTable() {
  const { logs } = useStore()
  const { navigate } = useUI()
  const rows = logs.slice(0, 6)

  return (
    <GlassCard title="Commits" meta={<HeadLink onClick={() => navigate('log')}>See all <ArrowRight className="size-3" /></HeadLink>} padding="lg" className="h-full" static>
      {rows.length === 0 ? (
        <EmptyState />
      ) : (
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[11.5px] text-muted/80">
              <th className="pb-2 font-normal">Stream</th>
              <th className="hidden pb-2 font-normal sm:table-cell">Date</th>
              <th className="pb-2 text-right font-normal">Time</th>
              <th className="pb-2 text-right font-normal">XP</th>
              <th className="hidden pb-2 text-right font-normal md:table-cell">Commit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rows.map((l) => (
              <tr key={l.id} className="transition-colors hover:bg-white/[0.02]">
                <td className="py-2.5 pr-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar label={l.kind} size={26} />
                    <div className="min-w-0">
                      <p className="truncate text-text">{l.kind}</p>
                      {l.note && <p className="truncate text-[11.5px] text-muted">{l.note}</p>}
                    </div>
                  </div>
                </td>
                <td className="hidden py-2.5 text-muted sm:table-cell">
                  {new Date(l.ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })},{' '}
                  {new Date(l.ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                </td>
                <td className="py-2.5 text-right font-mono text-text/85">{l.minutes}m</td>
                <td className="py-2.5 text-right font-mono text-accent">+{l.xp}</td>
                <td className="hidden py-2.5 text-right font-mono text-muted/70 md:table-cell">{l.hash}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </GlassCard>
  )
}
