import { useMemo, useState } from 'react'
import { Delta, Ticker } from '../../components'
import { pctChange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { DualLineChart, type DualRow } from './charts'
import { fmtAxis, fmtHours, MONTHS } from './data'
import { Card } from './kit'

/** Monthly time, this year vs last year. */
export function Overview({ className }: { className?: string }) {
  const s = useStore()
  const [type, setType] = useState('all')
  const timeTypes = s.rules.types.filter((t) => t.unit === 'minutes')
  const y = new Date().getFullYear()
  const rows = useMemo<DualRow[]>(() => {
    const nowM = new Date().getMonth()
    const r: DualRow[] = MONTHS.map((m, i) => ({ label: m, full: new Date(y, i, 1).toLocaleDateString('en-US', { month: 'long' }), cur: i <= nowM ? 0 : null, prev: 0 }))
    for (const it of s.items) {
      if (it.unit !== 'minutes' || (type !== 'all' && it.type !== type)) continue
      const iy = +it.date.slice(0, 4)
      const im = +it.date.slice(5, 7) - 1
      if (iy === y && r[im].cur !== null) r[im].cur! += it.amount
      else if (iy === y - 1) r[im].prev += it.amount
    }
    return r
  }, [s.items, type, y])
  const total = rows.reduce((a, r) => a + (r.cur ?? 0), 0)
  const prevSame = rows.reduce((a, r) => a + (r.cur !== null ? r.prev : 0), 0)
  const d = pctChange(total, prevSame)

  return (
    <Card
      title="Overview"
      meta={
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          aria-label="Activity type"
          className="h-8 rounded-full border border-white/[0.1] bg-surface-3 pl-3 pr-8 text-[12.5px] text-text outline-none transition-colors hover:border-white/20"
        >
          <option value="all">All types</option>
          {timeTypes.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
      }
      className={className}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {total ? <Ticker value={total} format={fmtHours} className="text-[40px] font-semibold leading-none tracking-[-0.03em] tnum" /> : <span className="text-[40px] font-semibold leading-none text-text/40">—</span>}
          <span className="text-[13px] text-muted">time logged in {y}</span>
          {(total > 0 || prevSame > 0) && <Delta value={d} className="self-center" />}
        </div>
        <span className="flex items-center gap-4 text-[12px] text-muted">
          <span className="flex items-center gap-1.5"><i className="h-[2px] w-4 rounded bg-accent" />This year</span>
          <span className="flex items-center gap-1.5"><i className="w-4 border-t border-dashed border-white/50" />Last year</span>
        </span>
      </div>
      <div className="mt-6">
        <DualLineChart
          rows={rows}
          fmt={fmtAxis}
          curName="This year"
          prevName="Last year"
          summary={`This year ${Math.round(total / 60)} hours${d === null ? '' : `, ${d >= 0 ? 'up' : 'down'} ${Math.abs(d)}% on the same months last year`}.`}
        />
      </div>
    </Card>
  )
}
