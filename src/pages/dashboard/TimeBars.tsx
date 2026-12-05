import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Delta, GlassCard, Segmented } from '../../components'
import { fmtMinutes } from '../../lib/actions'
import { pctChange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { addDays, dayKey, fromKey } from '../../lib/time'
import { axisTick, fmtHours, MONTHS, tooltipCls, type TipProps } from './shared'

type Range = '30d' | '12m'
type Row = { label: string; full: string; v: number }

function Tip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload as Row
  return (
    <div className={tooltipCls}>
      <p className="text-[11px] text-muted">{r.full}</p>
      <p className="mt-1 font-mono text-sm font-semibold text-text">{fmtMinutes(r.v)}</p>
    </div>
  )
}

/** Thin bars of total time: daily for 30 days, or monthly for 12 months. */
export function TimeBars({ className }: { className?: string }) {
  const s = useStore()
  const [range, setRange] = useState<Range>('30d')
  const [hover, setHover] = useState<number | null>(null)
  const { rows, total, prev } = useMemo(() => {
    const today = dayKey(Date.now())
    const mins = new Map<string, number>()
    for (const i of s.items) if (i.unit === 'minutes') mins.set(i.date, (mins.get(i.date) ?? 0) + i.amount)
    if (range === '30d') {
      const rows: Row[] = Array.from({ length: 30 }, (_, k) => {
        const key = addDays(today, k - 29)
        const d = fromKey(key)
        return { label: `${d.getDate()}`, full: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), v: mins.get(key) ?? 0 }
      })
      let prev = 0
      for (let k = 30; k < 60; k++) prev += mins.get(addDays(today, -k)) ?? 0
      return { rows, total: rows.reduce((a, r) => a + r.v, 0), prev }
    }
    const now = new Date()
    const rows: Row[] = Array.from({ length: 12 }, (_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + k, 1)
      return { label: MONTHS[d.getMonth()], full: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), v: 0, ym: dayKey(d).slice(0, 7) } as Row & { ym: string }
    })
    const idx = new Map(rows.map((r, k) => [(r as Row & { ym: string }).ym, k]))
    let prev = 0
    const cut = dayKey(new Date(now.getFullYear(), now.getMonth() - 11, 1)).slice(0, 7)
    const cutPrev = dayKey(new Date(now.getFullYear(), now.getMonth() - 23, 1)).slice(0, 7)
    for (const [k, v] of mins) {
      const ym = k.slice(0, 7)
      const i = idx.get(ym)
      if (i !== undefined) rows[i].v += v
      else if (ym >= cutPrev && ym < cut) prev += v
    }
    return { rows, total: rows.reduce((a, r) => a + r.v, 0), prev }
  }, [s.items, range])

  return (
    <GlassCard
      title="Total time"
      meta={<Segmented id="bars" options={[{ value: '30d', label: '30 days' }, { value: '12m', label: '12 months' }]} value={range} onChange={setRange} />}
      padding="lg"
      static
      className={className}
    >
      <div className="flex flex-wrap items-end gap-3">
        <p className="font-mono text-[1.75rem] font-semibold leading-none tracking-[-0.03em]">{fmtHours(total)}</p>
        <Delta value={pctChange(total, prev)} />
        <span className="text-[11.5px] text-muted">vs previous {range === '30d' ? '30 days' : '12 months'}</span>
      </div>
      <div className="mt-4 h-[200px] -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 6, right: 4, bottom: 0, left: 0 }} onMouseLeave={() => setHover(null)}>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} dy={6} interval={range === '30d' ? 4 : 0} />
            <YAxis tickLine={false} axisLine={false} tick={axisTick} width={40} allowDecimals={false} tickFormatter={(v: number) => (v >= 60 ? `${+(v / 60).toFixed(1)}h` : `${Math.round(v)}m`)} />
            <Tooltip content={Tip} cursor={{ fill: 'rgba(255,255,255,0.035)' }} />
            <Bar dataKey="v" radius={[4, 4, 4, 4]} maxBarSize={range === '30d' ? 9 : 16} onMouseEnter={(_, i) => setHover(i)}>
              {rows.map((_, i) => (
                <Cell key={i} fill={hover === null || hover === i ? 'rgb(var(--accent-rgb))' : 'rgba(255,255,255,0.14)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  )
}
