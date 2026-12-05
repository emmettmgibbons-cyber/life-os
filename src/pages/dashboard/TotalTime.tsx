import { useMemo, useState } from 'react'
import { Delta, Segmented, Ticker } from '../../components'
import { fmtMinutes } from '../../lib/actions'
import { pctChange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { addDays, dayKey, fromKey } from '../../lib/time'
import { HairlineBars, type BarRow } from './charts'
import { fmtAxis, fmtHours, MONTHS } from './data'
import { Card } from './kit'

type Range = '30d' | '12m' | 'year'
const LABEL: Record<Range, string> = { '30d': 'vs previous 30 days', '12m': 'vs previous 12 months', year: 'vs same days last year' }

/** Wix revenue chart: dense hairline bars of total time with a floating tooltip. */
export function TotalTime({ className }: { className?: string }) {
  const s = useStore()
  const [range, setRange] = useState<Range>('30d')
  const { rows, total, prev } = useMemo(() => {
    const mins = new Map<string, number>()
    for (const i of s.items) if (i.unit === 'minutes') mins.set(i.date, (mins.get(i.date) ?? 0) + i.amount)
    const today = dayKey(Date.now())
    const now = new Date()
    const daily = (from: string, n: number): BarRow[] =>
      Array.from({ length: n }, (_, k) => {
        const key = addDays(from, k)
        const d = fromKey(key)
        return { label: d.getDate() === 1 && n > 60 ? MONTHS[d.getMonth()] : n > 60 ? '' : String(d.getDate()), full: d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }), v: mins.get(key) ?? 0 }
      })
    const sum = (from: string, to: string) => {
      let t = 0
      for (const [k, v] of mins) if (k >= from && k <= to) t += v
      return t
    }
    if (range === '30d') {
      const from = addDays(today, -29)
      const rows = daily(from, 30)
      return { rows, total: rows.reduce((a, r) => a + r.v, 0), prev: sum(addDays(from, -30), addDays(from, -1)) }
    }
    if (range === 'year') {
      const from = `${now.getFullYear()}-01-01`
      const n = Math.round((fromKey(today).getTime() - fromKey(from).getTime()) / 864e5) + 1
      const rows = daily(from, n).map((r, i) => ({ ...r, label: i === 0 ? 'Jan' : r.label }))
      return { rows, total: rows.reduce((a, r) => a + r.v, 0), prev: sum(`${now.getFullYear() - 1}-01-01`, `${now.getFullYear() - 1}${today.slice(4)}`) }
    }
    const rows: BarRow[] = Array.from({ length: 12 }, (_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + k, 1)
      const ym = dayKey(d).slice(0, 7)
      let v = 0
      for (const [key, m] of mins) if (key.startsWith(ym)) v += m
      return { label: MONTHS[d.getMonth()], full: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), v }
    })
    const pf = dayKey(new Date(now.getFullYear(), now.getMonth() - 23, 1))
    const pt = dayKey(new Date(now.getFullYear(), now.getMonth() - 11, 0))
    return { rows, total: rows.reduce((a, r) => a + r.v, 0), prev: sum(pf, pt) }
  }, [s.items, range])
  const d = pctChange(total, prev)

  return (
    <Card
      title="Total time"
      meta={<Segmented id="tt" options={[{ value: '30d', label: '30 days' }, { value: '12m', label: '12 months' }, { value: 'year', label: 'This year' }]} value={range} onChange={setRange} />}
      className={className}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {total ? <Ticker value={total} format={fmtHours} className="text-[40px] font-semibold leading-none tracking-[-0.03em] tnum" /> : <span className="text-[40px] font-semibold leading-none text-text/40">—</span>}
        {(total > 0 || prev > 0) && <Delta value={d} />}
        <span className="text-[13px] text-muted">{LABEL[range]}</span>
      </div>
      <div className="mt-6">
        <HairlineBars
          rows={rows}
          fmt={fmtAxis}
          summary={`${fmtMinutes(total)} logged${d === null ? '' : `, ${d >= 0 ? 'up' : 'down'} ${Math.abs(d)}% ${LABEL[range]}`}.`}
          tooltip={(i) => {
            const r = rows[i]
            const p = i > 0 ? rows[i - 1].v : 0
            return (
              <>
                <p className="text-[11.5px] text-muted">{r.full}</p>
                <p className="mt-1 flex items-center gap-2 text-[15px] font-semibold text-text tnum">
                  {r.v ? fmtMinutes(r.v) : '—'}
                  {i > 0 && (r.v > 0 || p > 0) && <Delta value={pctChange(r.v, p)} />}
                </p>
              </>
            )
          }}
        />
      </div>
    </Card>
  )
}
