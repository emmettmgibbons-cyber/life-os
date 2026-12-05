import { BookOpen, CalendarCheck, Clock3, Layers } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Delta, GlassCard, Segmented, Ticker } from '../../components'
import { inRange, pctChange, periodRange, totalsOf, type Period } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { fmtHours } from './shared'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/** Four KPI tiles for the selected period, each with a delta against the previous one. */
export function Performance({ className }: { className?: string }) {
  const s = useStore()
  const [p, setP] = useState<Period>('week')
  const { cur, prev, label } = useMemo(() => {
    const r = periodRange(p)
    return { cur: totalsOf(inRange(s.items, r.from, r.to)), prev: totalsOf(inRange(s.items, r.prevFrom, r.prevTo)), label: r.label }
  }, [s.items, p])

  const tiles = [
    { icon: Clock3, name: 'Total time', v: cur.minutes, pv: prev.minutes, f: (v: number) => fmtHours(v) },
    { icon: Layers, name: 'Sessions', v: cur.sessions, pv: prev.sessions, f: (v: number) => String(Math.round(v)) },
    { icon: BookOpen, name: 'Pages read', v: cur.pages, pv: prev.pages, f: (v: number) => String(Math.round(v)) },
    { icon: CalendarCheck, name: 'Active days', v: cur.activeDays, pv: prev.activeDays, f: (v: number) => String(Math.round(v)) },
  ]

  return (
    <GlassCard title="Overview performance" meta={<Segmented id="perf" options={PERIODS} value={p} onChange={setP} />} padding="lg" static className={className}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.name} className="group rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 transition-colors hover:border-white/[0.12] hover:bg-white/[0.035]">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-muted">{t.name}</span>
              <span className="grid size-7 place-items-center rounded-full border border-white/[0.07] text-muted transition-colors group-hover:text-accent"><t.icon className="size-3.5" /></span>
            </div>
            <Ticker value={t.v} format={t.f} className="mt-3 block font-mono text-[1.55rem] font-semibold leading-none tracking-[-0.03em] text-text" />
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
              <Delta value={pctChange(t.v, t.pv)} />
              <span>vs {label}</span>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}
