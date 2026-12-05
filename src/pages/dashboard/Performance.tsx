import { useMemo, useState } from 'react'
import { Delta, Segmented, Ticker } from '../../components'
import { fmtMinutes } from '../../lib/actions'
import { inRange, pctChange, periodRange, totalsOf, type Period } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { fmtHours } from './data'
import { Card } from './kit'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/** Wix-style KPI grid: four tiles split by hairlines, each with a delta pill and its baseline. */
export function Performance({ className }: { className?: string }) {
  const s = useStore()
  const [p, setP] = useState<Period>('week')
  const { cur, prev, label } = useMemo(() => {
    const r = periodRange(p)
    return { cur: totalsOf(inRange(s.items, r.from, r.to)), prev: totalsOf(inRange(s.items, r.prevFrom, r.prevTo)), label: r.label }
  }, [s.items, p])
  const n = (v: number) => Math.round(v).toLocaleString('en-US')
  const tiles = [
    { name: 'Total time', v: cur.minutes, pv: prev.minutes, f: (v: number) => fmtHours(v), pf: (v: number) => fmtMinutes(v) },
    { name: 'Sessions', v: cur.sessions, pv: prev.sessions, f: n, pf: n },
    { name: 'Pages read', v: cur.pages, pv: prev.pages, f: n, pf: n },
    { name: 'Active days', v: cur.activeDays, pv: prev.activeDays, f: n, pf: n },
  ]

  return (
    <Card title="Overview performance" meta={<Segmented id="perf" options={PERIODS} value={p} onChange={setP} />} className={className}>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-white/[0.07]">
        {tiles.map((t) => (
          <div key={t.name} className="bg-surface-2 p-4 sm:p-5">
            <p className="text-[12.5px] text-muted">{t.name}</p>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              {t.v || t.pv ? <Ticker value={t.v} format={t.f} className="text-[28px] font-semibold leading-none tracking-[-0.03em] text-text tnum sm:text-[30px]" /> : <span className="text-[28px] font-semibold leading-none text-text/40 sm:text-[30px]">—</span>}
              {(t.v > 0 || t.pv > 0) && <Delta value={pctChange(t.v, t.pv)} />}
            </div>
            <p className="mt-2 truncate text-[12px] text-muted">{t.v || t.pv ? `From ${t.pf(t.pv)} ${label}` : `Nothing ${label} either`}</p>
          </div>
        ))}
      </div>
    </Card>
  )
}
