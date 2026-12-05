import { useMemo } from 'react'
import { BarChart, GlassCard, Segmented, StatNumber } from '../../components'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { dailySeries, hourHistogram, weeklySeries } from '../../lib/stats'
import { useStore } from '../../lib/store'

type Range = '30d' | '90d' | '1y'
const RANGES: { value: Range; label: string }[] = [
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: '1y', label: '1Y' },
]
const RANGE_TEXT: Record<Range, string> = { '30d': 'the last 30 days', '90d': 'the last 90 days', '1y': 'the last year' }

const md = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** Big XP chart (the "Revenue" panel). */
export function XpChart() {
  const { logs, todayXp } = useStore()
  const [range, setRange] = useLocalStorage<Range>('ui.range', '30d')

  const data = useMemo(() => {
    const series = range === '1y' ? weeklySeries(logs, 52) : dailySeries(logs, range === '30d' ? 30 : 90)
    return series.map((p) => ({
      key: p.ts,
      value: p.value,
      label: range === '1y' ? new Date(p.ts).toLocaleDateString('en-US', { month: 'short' }) : md(p.ts),
      tip: range === '1y' ? `Week of ${md(p.ts)}` : new Date(p.ts).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
    }))
  }, [logs, range])

  const total = data.reduce((a, d) => a + d.value, 0)
  const labelEvery = range === '30d' ? 5 : range === '90d' ? 15 : 9

  return (
    <GlassCard title="XP" meta={<Segmented id="range" options={RANGES} value={range} onChange={setRange} />} padding="lg" tilt={1.5}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted">Total XP</p>
          <StatNumber value={total} size="lg" className="mt-1.5" showDelta={false} />
          <p className="mt-2 text-[12.5px] text-muted">
            You gained <span className="font-mono font-medium text-accent">+{todayXp.toLocaleString('en-US')}</span> today, {' '}
            <span className="font-mono text-text/80">{total.toLocaleString('en-US')}</span> over {RANGE_TEXT[range]}
          </p>
        </div>
      </div>
      <BarChart
        className="mt-6"
        data={data}
        height={240}
        highlight={total > 0 ? data.length - 1 : undefined}
        format={(v) => `${v.toLocaleString('en-US')} xp`}
        labelEvery={labelEvery}
      />
    </GlassCard>
  )
}

/** Time-of-day distribution (the "Money movement" panel). */
export function HourChart() {
  const { logs } = useStore()
  const hist = useMemo(() => hourHistogram(logs, Date.now() - 30 * 86_400_000), [logs])
  const total = hist.reduce((a, b) => a + b, 0)
  const peak = total ? hist.indexOf(Math.max(...hist)) : -1
  const night = hist.reduce((a, m, h) => a + (h >= 22 || h < 4 ? m : 0), 0)
  const hh = (h: number) => `${String(h).padStart(2, '0')}:00`

  const data = hist.map((m, h) => ({
    key: h,
    value: Math.round((m / 60) * 10) / 10,
    label: h % 6 === 0 ? String(h).padStart(2, '0') : '',
    tip: `${hh(h)}–${hh((h + 1) % 24)}`,
  }))

  return (
    <GlassCard title="Time of day" meta={<span className="font-mono text-[11px]">last 30d</span>} padding="lg" className="h-full" tilt={1.5}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] text-muted">Peak hour</p>
          <p className="mt-1 font-mono text-xl font-semibold">{peak >= 0 ? hh(peak) : '—'}</p>
        </div>
        <div className="text-right">
          <p className="text-[12px] text-muted">After 22:00</p>
          <p className="mt-1 font-mono text-xl font-semibold">{total ? Math.round((night / total) * 100) : 0}%</p>
        </div>
      </div>
      <BarChart className="mt-4" data={data} height={150} axis={false} highlight={peak >= 0 ? peak : undefined} format={(v) => `${v}h`} />
    </GlassCard>
  )
}
