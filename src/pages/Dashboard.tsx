import { motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../lib/cn'
import { useData } from '../lib/data'
import { ago, dayLabel, money, shares as fmtShares, signedMoney, signedPercent, timeLabel, today } from '../lib/format'
import { exchangeStamp, marketStatus, sameSession } from '../lib/market'
import { chartSeries, dayRange, incomeSummary, positions, rangeChange, salesSummary, sparkline, summarize, yearRange, type Position, type Range, type SalesSummary } from '../lib/portfolio'
import { usePrices } from '../lib/prices'
import { LABEL_DEFAULTS } from '../lib/types'
import { CountUp, Delta, Quiet, Segmented, Skeleton } from '../ui'
import { HeroChart } from './dashboard/HeroChart'
import { MonthBars } from './dashboard/MonthBars'
import { Sparkline } from './dashboard/Sparkline'

const RANGES: Range[] = ['1D', '1W', '1M', '1Y', 'All']
const RANGE_LABEL: Record<Exclude<Range, '1D'>, string> = {
  '1W': 'Past week',
  '1M': 'Past month',
  '1Y': 'Past year',
  All: 'All time',
}

/** Re-render on a slow tick so "updated 3 min ago" and the market countdown stay true. */
function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

const pct = (v: number | null) => (v !== null ? ` (${signedPercent(v)})` : '')

/** A dashboard card: frosted glass with a thin top highlight, fading up in turn on first load. */
function Panel({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      initial={{ opacity: 0, y: reduce ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduce ? 0 : 0.6,
        delay: reduce ? 0 : i * 0.07,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn('glass sheen', className)}
    >
      {children}
    </motion.section>
  )
}

/** Display only: nothing on this page can be typed into or edited. */
export function Dashboard() {
  const { holdings, income, settings, ready, error, stale } = useData()
  const prices = usePrices()
  const [range, setRange] = useState<Range>('1M')
  const [picked, setPicked] = useState<string | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const now = useNow()
  const day = today()
  const label = { ...LABEL_DEFAULTS, ...settings.labels }

  const pos = useMemo(() => positions(holdings, prices), [holdings, prices])
  const sum = useMemo(() => summarize(pos), [pos])
  const selected = pos.find((p) => p.ticker === picked) ?? null
  const scope = useMemo(() => (selected ? holdings.filter((h) => h.ticker === selected.ticker) : holdings), [holdings, selected])
  const stamp = exchangeStamp(now)
  const chart = useMemo(() => chartSeries(range, scope, prices, day, stamp), [range, scope, prices, day, stamp])
  const change = useMemo(() => rangeChange(range, scope, prices, day), [range, scope, prices, day])
  const todayChange = useMemo(() => (range === '1D' ? change : rangeChange('1D', scope, prices, day)), [range, change, scope, prices, day])
  const inc = useMemo(() => incomeSummary(income, day, 6), [income, day])
  const sales = useMemo(() => salesSummary(income, day), [income, day])

  // Market status. A quote fetched during today's hours that says "closed" means a holiday.
  const quotes = Object.values(prices.quotes)
  const fresh = prices.updatedAt !== null && sameSession(prices.updatedAt, now)
  const market = marketStatus(now, fresh && quotes.length ? quotes.some((q) => q.open) : undefined)
  const delayed = prices.delayed || stale
  const live = market.open && !delayed && prices.updatedAt !== null && now - Date.parse(prices.updatedAt) < 20 * 60_000

  useEffect(() => setHover(null), [range, picked])

  const loading = !ready || (holdings.length > 0 && !prices.ready)
  const none = ready && holdings.length === 0
  const value = selected ? selected.value : sum.value
  const point = hover !== null ? chart.points[hover] : null
  const tone = change.change > 0 ? 'pos' : change.change < 0 ? 'neg' : 'flat'
  const sessionIsToday = chart.session === stamp.slice(0, 10)
  const dayName = sessionIsToday ? 'Today' : chart.session ? `Last session, ${dayLabel(chart.session, { weekday: 'short', month: 'short', day: 'numeric' })}` : 'Today'
  const quoteDay = quotes.reduce((d, q) => (q.at.slice(0, 10) > d ? q.at.slice(0, 10) : d), '')
  const todayName = !quoteDay || quoteDay === stamp.slice(0, 10) ? 'today' : 'last session'

  const pointTime = (t: string) => (range === '1D' ? `${timeLabel(t)} ET` : dayLabel(t))
  const tick = (t: string) => (range === '1D' ? timeLabel(t) : dayLabel(t, range === 'All' || range === '1Y' ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' }))
  const toggle = (t: string) => setPicked((p) => (p === t ? null : t))

  const anyPriced = pos.some((p) => p.priced)
  const priced = pos.filter((p) => p.priced && p.gainPct !== null)
  const best = priced.length > 1 ? priced.reduce((a, b) => (b.gainPct! > a.gainPct! ? b : a)) : null
  const worst = priced.length > 1 ? priced.reduce((a, b) => (b.gainPct! < a.gainPct! ? b : a)) : null
  const name = (t: string) => prices.quotes[t]?.name ?? null

  return (
    <div className="flex flex-col gap-[var(--gap)]">
      {createPortal(<div aria-hidden className="ambient" />, document.body)}

      <div className="grid gap-[var(--gap)] lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Hero: value, change and chart in one card */}
        <Panel i={0} className="flex min-w-0 flex-col p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex min-h-7 items-center gap-2">
                {selected ? (
                  <>
                    <span className="num text-[13px] text-text">{selected.ticker}</span>
                    {name(selected.ticker) && <span className="truncate text-[12px] text-muted">{name(selected.ticker)}</span>}
                    <button
                      onClick={() => setPicked(null)}
                      className="ml-1 inline-flex h-6 items-center gap-1 rounded-full border border-line px-2 text-[11px] text-text-2 transition-colors hover:border-line-2 hover:text-text"
                    >
                      All holdings <X aria-hidden size={11} />
                    </button>
                  </>
                ) : (
                  <span className="label">{label.portfolio}</span>
                )}
              </div>
              {loading ? (
                <div className="mt-3 flex flex-col gap-3">
                  <Skeleton className="h-12 w-64 max-w-full" />
                  <Skeleton className="h-4 w-48" />
                </div>
              ) : (
                <>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    {none ? (
                      <span className="num text-[40px] leading-none text-muted sm:text-[52px]">{money(0)}</span>
                    ) : point ? (
                      <span className="num text-[40px] font-normal leading-none text-text sm:text-[52px]">{money(point.value)}</span>
                    ) : (
                      <CountUp value={value} format={money} className="text-[40px] font-normal leading-none text-text sm:text-[52px]" />
                    )}
                    {point && (
                      <span className="text-[12px] text-muted">
                        {pointTime(point.t)}
                        {point.ghost ? ' · before you bought' : ''}
                      </span>
                    )}
                  </div>
                  {none ? (
                    <p className="mt-3 text-[13px] text-muted">No holdings yet. Add them from the menu in the top corner.</p>
                  ) : !anyPriced ? (
                    <p className="mt-3 text-[13px] text-muted">Shown at what you paid until prices arrive.</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1.5">
                      <span className="flex items-baseline gap-2">
                        <Delta value={change.change} text={`${signedMoney(change.change)}${pct(change.pct)}`} className="text-[14px]" />
                        <span className="label">{range === '1D' ? dayName : RANGE_LABEL[range]}</span>
                      </span>
                      {range !== '1D' && (
                        <span className="flex items-baseline gap-2">
                          <Delta value={todayChange.change} text={`${signedMoney(todayChange.change)}${pct(todayChange.pct)}`} className="text-[13px]" />
                          <span className="label">{todayName}</span>
                        </span>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            {!none && <Segmented id="range" label="Chart range" value={range} onChange={setRange} options={RANGES.map((v) => ({ value: v, label: v }))} />}
          </div>

          {!none && (
            <div className="relative mt-5 h-[200px] sm:h-[250px]">
              {loading ? (
                <Skeleton className="absolute inset-0 !rounded-[12px] opacity-60" />
              ) : (
                <HeroChart
                  chart={chart}
                  tone={tone}
                  drawKey={`${range}-${selected?.ticker ?? 'all'}`}
                  hover={hover}
                  onHover={setHover}
                  formatTick={tick}
                  label={`${selected ? selected.ticker : label.portfolio} value, ${range === '1D' ? dayName : RANGE_LABEL[range]}: ${signedMoney(change.change)}${pct(change.pct)}`}
                />
              )}
            </div>
          )}
          {chart.note && !none && !loading && <p className="mt-2 text-[11px] text-muted">{chart.note}</p>}

          {/* Quiet status line */}
          <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-3 text-[12px] text-muted" aria-live="polite">
            <span className="flex items-center gap-2">
              {live ? <span className="live-dot" aria-hidden /> : <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-white/20" />}
              {market.text}
            </span>
            {error && !stale ? (
              <span>
                <span className="hidden sm:inline">· </span>Could not reach your data
              </span>
            ) : (
              !none &&
              ready && (
                <span>
                  <span className="hidden sm:inline">· </span>
                  {prices.updatedAt ? `Updated ${ago(prices.updatedAt, now)}` : 'Prices are not available right now'}
                  {delayed && prices.updatedAt && ' · delayed'}
                </span>
              )
            )}
          </div>
        </Panel>

        {/* Right of the chart: everything made so far, and the goal it counts toward */}
        <div className="grid gap-[var(--gap)] sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-[auto_minmax(0,1fr)]">
          <Panel i={1} className="flex flex-col p-5">
            <h2 className="text-[13px] font-normal text-text-2">Total made</h2>
            {loading ? (
              <div className="mt-4 flex flex-col gap-3">
                <Skeleton className="h-7 w-32" />
                <Skeleton className="h-4" />
              </div>
            ) : (
              <TotalMade gain={anyPriced ? sum.gain : 0} income={inc.allTime} />
            )}
          </Panel>
          <Panel i={2} className="flex flex-col p-5">
            <h2 className="text-[13px] font-normal text-text-2">Savings goal</h2>
            {loading ? <Skeleton className="mt-4 h-7 w-32" /> : <Goal goal={settings.savings_goal} made={(anyPriced ? sum.gain : 0) + inc.allTime} />}
          </Panel>
        </div>
      </div>

      {/* One row of small stats */}
      {!none && !loading && <Stats pos={pos} cost={sum.cost} best={best} worst={worst} single={pos.length === 1 ? pos[0] : null} prices={prices} day={day} />}

      <Panel i={3} className="overflow-hidden">
        <h2 className="px-5 pt-5 text-[13px] font-normal text-text-2 sm:px-6">{label.holdings}</h2>
        {loading ? (
          <div className="flex flex-col gap-3 p-5 sm:p-6">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : none ? (
          <Quiet title="No holdings yet" className="py-8">
            Each stock you own shows here with its price, value and gain.
          </Quiet>
        ) : (
          <Holdings pos={pos} total={sum.value} picked={selected?.ticker ?? null} onPick={toggle} name={name} spark={(t) => sparkline(t, prices, day)} />
        )}
        {prices.unknown.length > 0 && <p className="border-t border-line px-5 py-3 text-[12px] text-muted sm:px-6">No price found for {prices.unknown.join(', ')}. Shown at what you paid.</p>}
        {prices.capped.length > 0 && <p className="border-t border-line px-5 py-3 text-[12px] text-muted sm:px-6">Your plan includes live prices for a limited number of tickers. {prices.capped.join(', ')} {prices.capped.length === 1 ? 'is' : 'are'} shown at what you paid.</p>}
      </Panel>

      <div className="grid gap-[var(--gap)] md:grid-cols-2">
        <Panel i={4} className="flex flex-col p-5 sm:p-6">
          <h2 className="text-[13px] font-normal text-text-2">{label.income}</h2>
          {!ready ? (
            <div className="mt-4 flex flex-col gap-3">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-24" />
            </div>
          ) : (
            <MoneyMade inc={inc} empty={income.length === 0} />
          )}
        </Panel>
        <Panel i={5} className="flex flex-col p-5 sm:p-6">
          <h2 className="text-[13px] font-normal text-text-2">Sales</h2>
          {!ready ? <Skeleton className="mt-4 h-16" /> : <Sales s={sales} />}
        </Panel>
      </div>
    </div>
  )
}

function MoneyMade({ inc, empty }: { inc: ReturnType<typeof incomeSummary>; empty: boolean }) {
  const last = inc.byMonth[inc.byMonth.length - 2]?.total ?? 0
  const diff = inc.month - last
  return (
    <>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="label">This month</span>
          <CountUp value={inc.month} format={money} className="text-[24px] font-medium leading-none text-text sm:text-[28px]" />
        </div>
        <div className="flex flex-col items-end gap-2 text-right">
          <span className="label">Last month</span>
          <span className="num text-[15px] text-text-2">{money(last)}</span>
        </div>
      </div>
      <div className="mt-2 min-h-[18px]">{!empty && <Delta value={diff} text={`${signedMoney(diff)} vs last month`} className="text-[12px]" />}</div>
      <div className="mt-4">
        <MonthBars data={inc.byMonth} empty={empty} />
      </div>
      {empty ? (
        <p className="mt-3 text-[12px] text-muted">No income yet. Each month fills in as you add sales and other income.</p>
      ) : (
        <p className="mt-3 flex items-baseline justify-between border-t border-line pt-3 text-[12px] text-muted">
          All time <CountUp value={inc.allTime} format={money} className="text-[13px] text-text-2" />
        </p>
      )}
    </>
  )
}

/** Stock gains (unrealised) plus every dollar of income, as one number. */
function TotalMade({ gain, income }: { gain: number; income: number }) {
  return (
    <>
      <CountUp value={gain + income} format={money} className="mt-3 text-[24px] font-medium leading-none text-text sm:text-[28px]" />
      <dl className="mt-4 flex flex-col gap-1.5 border-t border-line pt-3 text-[12px]">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">Stock gains</dt>
          <dd>{gain ? <Delta value={gain} text={signedMoney(gain)} className="text-[12px]" /> : <span className="num text-text-2">{money(0)}</span>}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">Income</dt>
          <dd className="num text-text-2">{money(income)}</dd>
        </div>
      </dl>
    </>
  )
}

/** Progress of Total made toward the goal set under Manage data. */
function Goal({ goal, made }: { goal: number | null | undefined; made: number }) {
  const reduce = useReducedMotion()
  if (goal === undefined || goal === null)
    return (
      <p className="mt-3 text-[12px] leading-relaxed text-muted">
        {goal === undefined ? 'Needs one database step before it can be set. ' : 'No goal yet. '}
        <a href="#/manage" className="text-text-2 underline decoration-line-2 underline-offset-[3px] transition-colors hover:text-text">
          {goal === undefined ? 'See Manage data' : 'Set one in Manage data'}
        </a>
      </p>
    )
  const f = Math.min(1, Math.max(0, made / goal))
  const left = goal - made
  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5">
        <CountUp value={Math.max(0, made)} format={money} className="text-[24px] font-medium leading-none text-text sm:text-[28px]" />
        <span className="num text-[13px] text-muted">of {money(goal)}</span>
      </p>
      <div>
        <div
          className="h-[3px] overflow-hidden rounded-full bg-white/[0.08]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(f * 100)}
          aria-label="Savings goal progress"
        >
          <motion.div
            className="h-full rounded-full bg-accent"
            initial={{ width: 0 }}
            animate={{ width: `${f > 0 ? Math.max(f * 100, 0.8) : 0}%` }}
            transition={{ duration: reduce ? 0 : 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <p className="mt-2 flex items-baseline justify-between text-[12px] text-muted">
          <span className="num">{Math.floor(f * 100)}%</span>
          {left > 0 ? <span className="num">{money(left)} to go</span> : <span className="text-pos">Reached</span>}
        </p>
      </div>
    </div>
  )
}

/** Income marked as a sale, this month. */
function Sales({ s }: { s: SalesSummary }) {
  if (!s.allTime) return <p className="mt-3 text-[12px] text-muted">No sales yet. Income added as a sale shows here.</p>
  const diff = s.count - s.lastCount
  return (
    <>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="label">This month</span>
          <span className="num text-[24px] font-medium leading-none text-text sm:text-[28px]">
            {s.count} <span className="text-[13px] font-normal text-muted">{s.count === 1 ? 'sale' : 'sales'}</span>
          </span>
        </div>
        <div className="flex flex-col items-end gap-2 text-right">
          <span className="label">Last month</span>
          <span className="num text-[15px] text-text-2">{s.lastCount}</span>
        </div>
      </div>
      <div className="mb-4 mt-2 min-h-[18px]">
        <Delta value={diff} text={`${diff > 0 ? '+' : ''}${diff} vs last month`} className="text-[12px]" />
      </div>
      <dl className="mt-auto flex flex-col gap-1.5 border-t border-line pt-3 text-[12px]">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">Average sale</dt>
          <dd className="num text-text-2">{s.average === null ? '—' : money(s.average)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted">Biggest sale</dt>
          <dd className="num text-text-2">{s.biggest === null ? '—' : money(s.biggest)}</dd>
        </div>
      </dl>
    </>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="glass sheen flex min-w-0 flex-col gap-1.5 px-4 py-3">
      <span className="label">{label}</span>
      {children}
    </div>
  )
}

/** Where `price` sits between low and high, as a thin bar. */
function RangeBar({ low, high, price }: { low: number; high: number; price: number }) {
  const f = high > low ? Math.min(1, Math.max(0, (price - low) / (high - low))) : 0.5
  return (
    <>
      <span className="num flex justify-between gap-2 text-[13px] text-text sm:text-[14px]">
        <span>{money(low)}</span>
        <span>{money(high)}</span>
      </span>
      <span className="relative mt-0.5 h-[3px] rounded-full bg-white/[0.08]">
        <span className="absolute top-1/2 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-text" style={{ left: `${f * 100}%` }} />
      </span>
    </>
  )
}

function Stats({
  pos,
  cost,
  best,
  worst,
  single,
  prices,
  day,
}: {
  pos: Position[]
  cost: number
  best: Position | null
  worst: Position | null
  single: Position | null
  prices: ReturnType<typeof usePrices>
  day: string
}) {
  const reduce = useReducedMotion()
  const dr = single ? dayRange(single.ticker, prices) : null
  const yr = single ? yearRange(single.ticker, prices, day) : null
  const performer = (p: Position | null) =>
    p ? (
      <span className="flex items-baseline justify-between gap-2">
        <span className="num text-[14px] text-text">{p.ticker}</span>
        <Delta value={p.gain} text={signedPercent(p.gainPct!)} className="text-[13px]" />
      </span>
    ) : (
      <span className="num text-[14px] text-muted">—</span>
    )
  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduce ? 0 : 0.6,
        delay: reduce ? 0 : 0.07,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="grid grid-cols-2 gap-[var(--gap)] lg:grid-cols-4"
    >
      <Stat label="Invested">
        <CountUp value={cost} format={money} className="text-[14px] text-text" />
      </Stat>
      {single ? (
        <>
          <Stat label="Day range">{dr ? <RangeBar {...dr} price={single.price} /> : <span className="num text-[14px] text-muted">—</span>}</Stat>
          <Stat label="52-week range">{yr ? <RangeBar {...yr} price={single.price} /> : <span className="num text-[14px] text-muted">—</span>}</Stat>
        </>
      ) : (
        <>
          <Stat label="Best performer">{performer(best)}</Stat>
          <Stat label="Worst performer">{performer(worst)}</Stat>
        </>
      )}
      <Stat label="Positions">
        <span className="num text-[14px] text-text">
          {pos.length} <span className="text-muted">{pos.length === 1 ? 'stock' : 'stocks'}</span>
        </span>
      </Stat>
    </motion.div>
  )
}

function Holdings({
  pos,
  total,
  picked,
  onPick,
  name,
  spark,
}: {
  pos: Position[]
  total: number
  picked: string | null
  onPick: (t: string) => void
  name: (t: string) => string | null
  spark: (t: string) => number[]
}) {
  return (
    <div className="mt-2">
      <div className="hidden grid-cols-[minmax(0,1.6fr)_96px_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1.2fr)] gap-4 px-6 pb-2 text-[12px] text-muted sm:grid">
        <span>Stock</span>
        <span>30 days</span>
        <span className="text-right">Value</span>
        <span className="text-right">Today</span>
        <span className="text-right">Gain / loss</span>
      </div>
      <ul>
        {pos.map((p) => {
          const share = total > 0 ? p.value / total : 0
          const on = picked === p.ticker
          const base = p.value - p.dayChange
          return (
            <li key={p.ticker} className="border-t border-line">
              <button
                aria-pressed={on}
                aria-label={`${p.ticker}${on ? ', shown in the chart. Select to show all holdings' : '. Select to show in the chart'}`}
                onClick={() => onPick(p.ticker)}
                className={cn(
                  'relative grid w-full grid-cols-[minmax(0,1fr)_56px_auto] items-center gap-4 px-5 py-3 text-left transition-colors duration-200 sm:grid-cols-[minmax(0,1.6fr)_96px_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1.2fr)] sm:px-6',
                  on ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]',
                )}
              >
                {on && <span aria-hidden className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-text" />}
                <span className="min-w-0">
                  <span className="num block text-[13px] text-text">{p.ticker}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-muted">{name(p.ticker) ?? `${fmtShares(p.shares)} shares`}</span>
                  <span className="num mt-0.5 block text-[11px] text-muted">
                    {Math.round(share * 100)}%<span className="hidden sm:inline"> of portfolio</span>
                  </span>
                </span>
                <span className="sm:hidden">
                  <Sparkline values={spark(p.ticker)} width={56} />
                </span>
                <span className="hidden sm:block">
                  <Sparkline values={spark(p.ticker)} width={84} />
                </span>
                <span className="text-right sm:hidden">
                  <span className="num block text-[13px] text-text">{money(p.value)}</span>
                  {p.priced ? (
                    <Delta className="mt-0.5 !text-[12px]" value={p.gain} text={p.gainPct !== null ? signedPercent(p.gainPct) : signedMoney(p.gain)} />
                  ) : (
                    <span className="num text-[12px] text-muted">—</span>
                  )}
                </span>
                <span className="hidden text-right sm:block">
                  <span className="num block text-[13px] text-text">{money(p.value)}</span>
                  <span className="num mt-0.5 block text-[12px] text-muted">
                    {fmtShares(p.shares)} × {p.priced ? money(p.price) : '—'}
                  </span>
                </span>
                <span className="hidden text-right sm:block">
                  {p.priced ? (
                    <Delta value={p.dayChange} text={base > 0 ? signedPercent(p.dayChange / base) : signedMoney(p.dayChange)} className="text-[12px]" />
                  ) : (
                    <span className="num text-[12px] text-muted">—</span>
                  )}
                </span>
                <span className="hidden text-right sm:block">
                  {p.priced ? (
                    <>
                      <Delta value={p.gain} text={signedMoney(p.gain)} className="text-[13px]" />
                      <span className="num mt-0.5 block text-[12px] text-muted">{p.gainPct !== null ? signedPercent(p.gainPct) : ''}</span>
                    </>
                  ) : (
                    <span className="num text-[13px] text-muted">—</span>
                  )}
                </span>
                {/* share of the portfolio */}
                <span aria-hidden className="absolute inset-x-5 bottom-0 h-[2px] sm:inset-x-6">
                  <span className="block h-full rounded-full bg-white/[0.14]" style={{ width: `${share * 100}%` }} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
