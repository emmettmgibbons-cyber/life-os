import { GlassCard, Segmented, Delta, StatNumber } from '../../components'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { comparePeriod, pctChange, PERIOD_PREV_LABEL, type Period } from '../../lib/stats'
import { useStore } from '../../lib/store'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/** 2×2 KPI grid with period switcher. */
export function Overview() {
  const { logs } = useStore()
  const [period, setPeriod] = useLocalStorage<Period>('ui.period', 'week')
  const { current: c, previous: p } = comparePeriod(logs, period)
  const prevLabel = PERIOD_PREV_LABEL[period]

  const cells = [
    { label: 'Total XP', value: c.xp, prev: p.xp, accent: true, decimals: 0, suffix: '' },
    { label: 'Hours logged', value: c.minutes / 60, prev: p.minutes / 60, decimals: 1, suffix: 'h' },
    { label: 'Commits', value: c.commits, prev: p.commits, decimals: 0, suffix: '' },
    period === 'day'
      ? { label: 'Avg session', value: c.commits ? c.minutes / c.commits : 0, prev: p.commits ? p.minutes / p.commits : 0, decimals: 0, suffix: 'm' }
      : { label: 'Consistency', value: c.consistency, prev: p.consistency, decimals: 0, suffix: '%' },
  ]

  return (
    <GlassCard title="Overview performance" meta={<Segmented id="period" options={PERIODS} value={period} onChange={setPeriod} />} padding="lg">
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-white/[0.07]">
        {cells.map((cell, i) => (
          <div
            key={cell.label}
            className={[
              'flex flex-col gap-3 p-4 sm:p-5',
              i % 2 === 0 ? 'border-r border-white/[0.07]' : '',
              i < 2 ? 'border-b border-white/[0.07]' : '',
            ].join(' ')}
          >
            <span className="text-[13px] text-muted">{cell.label}</span>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatNumber value={cell.value} decimals={cell.decimals} suffix={cell.suffix} accent={cell.accent} size="md" showDelta={false} />
              <Delta value={pctChange(cell.value, cell.prev)} />
            </div>
            <span className="text-[12px] text-muted/80">
              From{' '}
              <span className="font-mono text-text/70">
                {cell.prev.toLocaleString('en-US', { maximumFractionDigits: cell.decimals })}
                {cell.suffix}
              </span>{' '}
              ({prevLabel})
            </span>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}
