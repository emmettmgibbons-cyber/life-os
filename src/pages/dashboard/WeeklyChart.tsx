import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps, type TooltipValueType } from 'recharts'
import { Delta, GlassCard, Ticker } from '../../components'
import { cn } from '../../lib/cn'
import { SKILL_LABEL, skillOf, type Skill } from '../../lib/progress'
import { pctChange } from '../../lib/stats'
import { useStore } from '../../lib/store'
import { dayKey, startOfWeek } from '../../lib/time'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Row = { day: string; key: string; date: string; thisWeek: number; lastWeek: number; future: boolean }

function ChartTooltip({ active, payload }: TooltipContentProps<TooltipValueType, string | number>) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload as Row
  return (
    <div className="rounded-xl border border-white/10 bg-[rgba(16,16,18,0.96)] px-3 py-2.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.9)]">
      <p className="text-[11px] text-muted">{r.date}</p>
      <p className="mt-1 flex items-center gap-2 font-mono text-sm font-semibold text-text">
        {r.future ? '—' : `${r.thisWeek.toLocaleString('en-US')} xp`}
        {!r.future && <Delta value={pctChange(r.thisWeek, r.lastWeek)} />}
      </p>
      <p className="mt-0.5 font-mono text-[11px] text-muted">last week {r.lastWeek.toLocaleString('en-US')}</p>
      {!r.future && <p className="mt-1.5 text-[10.5px] text-muted/70">click to filter activity</p>}
    </div>
  )
}

/** XP per day this week vs last week. Hover for detail, click a day to filter the feed. */
export function WeeklyChart({
  skill,
  day,
  onDay,
  className,
}: {
  skill: Skill | null
  day: string | null
  onDay: (d: string | null) => void
  className?: string
}) {
  const { logs } = useStore()
  const [hover, setHover] = useState<number | null>(null)

  const data = useMemo<Row[]>(() => {
    const start = startOfWeek()
    const prevStart = new Date(start)
    prevStart.setDate(prevStart.getDate() - 7)
    const today = dayKey(Date.now())
    const rows: Row[] = DAYS.map((d, i) => {
      const date = new Date(start)
      date.setDate(date.getDate() + i)
      return {
        day: d,
        key: dayKey(date),
        date: date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
        thisWeek: 0,
        lastWeek: 0,
        future: dayKey(date) > today,
      }
    })
    for (const l of logs) {
      if (skill && skillOf(l) !== skill) continue
      const t = new Date(l.ts)
      const idx = (t.getDay() + 6) % 7
      if (l.ts >= start.getTime()) rows[idx].thisWeek += l.xp
      else if (l.ts >= prevStart.getTime()) rows[idx].lastWeek += l.xp
    }
    return rows
  }, [logs, skill])

  const total = data.reduce((a, r) => a + r.thisWeek, 0)
  const todayIdx = (new Date().getDay() + 6) % 7
  const lastToDate = data.slice(0, todayIdx + 1).reduce((a, r) => a + r.lastWeek, 0)

  return (
    <GlassCard
      title={skill ? `Weekly XP · ${SKILL_LABEL[skill]}` : 'Weekly XP'}
      meta={
        <span className="flex items-center gap-3 text-[11.5px]">
          <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-accent" />This week</span>
          <span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-white/15" />Last week</span>
        </span>
      }
      padding="lg"
      tilt={1}
      className={cn('flex h-full flex-col', className)}
      bodyClassName="flex flex-1 flex-col"
    >
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <Ticker value={total} className="font-mono text-3xl font-semibold leading-none" />
        <span className="whitespace-nowrap pb-0.5 text-[13px] text-muted">xp this week</span>
        <span className="flex items-center gap-2 whitespace-nowrap pb-0.5">
          <Delta value={pctChange(total, lastToDate)} />
          <span className="hidden text-[12px] text-muted/70 sm:inline">vs last week to date</span>
        </span>
      </div>
      <div className="-mx-2 mt-5 min-h-[230px] flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            barGap={3}
            barCategoryGap="22%"
            margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            className="cursor-pointer"
            // whole-column hover/click, so empty days are selectable too
            onMouseMove={(st) => setHover(st.activeTooltipIndex == null ? null : Number(st.activeTooltipIndex))}
            onMouseLeave={() => setHover(null)}
            onClick={(st) => {
              if (st.activeTooltipIndex == null) return
              const r = data[Number(st.activeTooltipIndex)]
              if (r && !r.future) onDay(day === r.key ? null : r.key)
            }}
          >
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }} dy={6} />
            <YAxis width={40} axisLine={false} tickLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 10, fontFamily: 'var(--font-mono)' }} allowDecimals={false} />
            <Tooltip content={ChartTooltip} cursor={{ fill: 'rgba(255,255,255,0.035)', stroke: 'none', radius: 10 }} isAnimationActive={false} />
            <Bar dataKey="lastWeek" className="rc-ghost" radius={[5, 5, 2, 2]} maxBarSize={22} isAnimationActive={false} />
            <Bar
              dataKey="thisWeek"
              radius={[5, 5, 2, 2]}
              maxBarSize={22}
              animationDuration={700}
            >
              {data.map((r, i) => (
                <Cell key={r.key} className={cn('rc-cell', (i === hover || r.key === day || (day === null && i === todayIdx)) && 'is-hot')} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  )
}
