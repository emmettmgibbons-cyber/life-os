import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Delta, GlassCard } from '../../components'
import { pctChange } from '../../lib/engine'
import { useStore } from '../../lib/store'
import { selectCls } from '../log/fields'
import { axisTick, fmtHours, MONTHS, tooltipCls, type TipProps } from './shared'

type Row = { m: string; cur: number | null; prev: number }

function Tip({ active, payload }: TipProps) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload as Row
  const y = new Date().getFullYear()
  return (
    <div className={tooltipCls}>
      <p className="text-[11px] text-muted">{r.m}</p>
      <p className="mt-1 flex items-center gap-2 font-mono text-sm font-semibold text-text">
        {r.cur === null ? '—' : fmtHours(r.cur)}
        {r.cur !== null && <Delta value={pctChange(r.cur, r.prev)} />}
      </p>
      <p className="mt-0.5 font-mono text-[11px] text-muted">{y - 1}: {fmtHours(r.prev)}</p>
    </div>
  )
}

/** Monthly time this year vs last year (two lines, Jan–Dec). */
export function Overview({ className }: { className?: string }) {
  const s = useStore()
  const [type, setType] = useState('all')
  const timeTypes = s.rules.types.filter((t) => t.unit === 'minutes')
  const data = useMemo<Row[]>(() => {
    const y = new Date().getFullYear()
    const nowM = new Date().getMonth()
    const rows: Row[] = MONTHS.map((m, i) => ({ m, cur: i <= nowM ? 0 : null, prev: 0 }))
    for (const it of s.items) {
      if (it.unit !== 'minutes' || (type !== 'all' && it.type !== type)) continue
      const iy = +it.date.slice(0, 4)
      const im = +it.date.slice(5, 7) - 1
      if (iy === y && rows[im].cur !== null) rows[im].cur! += it.amount
      else if (iy === y - 1) rows[im].prev += it.amount
    }
    return rows
  }, [s.items, type])
  const total = data.reduce((a, r) => a + (r.cur ?? 0), 0)
  const y = new Date().getFullYear()

  return (
    <GlassCard
      title="Overview"
      meta={
        <span className="w-40">
          <select className={selectCls} value={type} onChange={(e) => setType(e.target.value)} aria-label="Activity type">
            <option value="all">All types</option>
            {timeTypes.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </span>
      }
      padding="lg"
      static
      className={className}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11.5px] text-muted">Time logged in {y}</p>
          <p className="mt-1 font-mono text-[1.75rem] font-semibold leading-none tracking-[-0.03em]">{fmtHours(total)}</p>
        </div>
        <span className="flex items-center gap-4 text-[11.5px] text-muted">
          <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-accent" />{y}</span>
          <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t border-dashed border-white/50" />{y - 1}</span>
        </span>
      </div>
      <div className="mt-4 h-[210px] -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="m" tickLine={false} axisLine={false} tick={axisTick} dy={6} interval="preserveStartEnd" />
            <YAxis tickLine={false} axisLine={false} tick={axisTick} width={40} tickFormatter={(v: number) => `${Math.round(v / 60)}h`} />
            <Tooltip content={Tip} cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeDasharray: '3 3' }} />
            <Line type="monotone" dataKey="prev" stroke="rgba(255,255,255,0.45)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={{ r: 3, fill: '#f2f2f2', stroke: 'none' }} />
            <Line type="monotone" dataKey="cur" stroke="rgb(var(--accent-rgb))" strokeWidth={2.25} dot={false} connectNulls={false} activeDot={{ r: 5, fill: 'rgb(var(--accent-rgb))', stroke: '#000', strokeWidth: 2 }} style={{ filter: 'drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.5))' }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  )
}
