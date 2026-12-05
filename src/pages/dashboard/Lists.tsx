import { ArrowRight, Lightbulb, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { GlassCard, HeadLink } from '../../components'
import { fmtAmount, fmtMinutes, fmtTotals } from '../../lib/actions'
import { cn } from '../../lib/cn'
import { inRange, periodRange, type Item } from '../../lib/engine'
import { useStore, VERSION_PREFIX } from '../../lib/store'
import { addDays, dayKey, fromKey, timeAgo } from '../../lib/time'
import { typeIcon } from '../../lib/typeMeta'
import { useUI } from '../../lib/ui'
import { EMPTY_COPY } from '../shared'
import { minutesOf } from './shared'

const shortDate = (k: string) => fromKey(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** Transactions-style table of the latest entries. */
export function RecentTable({ className }: { className?: string }) {
  const { items } = useStore()
  const { navigate } = useUI()
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    return items.filter((i) => !n || `${i.label} ${i.note ?? ''}`.toLowerCase().includes(n)).slice(0, 6)
  }, [items, q])
  return (
    <GlassCard
      title="Recent entries"
      meta={
        <span className="flex items-center gap-3">
          <label className="hidden h-7 items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 text-muted focus-within:border-accent/40 sm:flex">
            <Search className="size-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search entries" className="w-24 bg-transparent text-[12px] text-text outline-none placeholder:text-muted" />
          </label>
          <HeadLink onClick={() => navigate('log')}>See all <ArrowRight className="size-3" /></HeadLink>
        </span>
      }
      padding="lg"
      static
      className={className}
    >
      {rows.length === 0 ? (
        <p className="py-8 text-center font-mono text-[12.5px] text-muted">{q ? 'No match.' : EMPTY_COPY}</p>
      ) : (
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[13px]">
            <thead>
              <tr className="label !text-[9.5px]">
                {['Activity', 'Date', 'Amount', 'Note', 'Build'].map((h, i) => (
                  <th key={h} className={cn('px-2 pb-2 font-normal', i === 2 && 'text-right', i === 4 && 'text-right')}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const Icon = typeIcon(i.type)
                return (
                  <tr key={i.id} className="border-t border-white/[0.05] transition-colors hover:bg-white/[0.025]">
                    <td className="px-2 py-2.5">
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-surface-3 text-text/80"><Icon className="size-3.5" /></span>
                        <span className="font-medium text-text">{i.label}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-muted">{shortDate(i.date)}</td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-right font-mono font-medium text-text">{fmtAmount(i.amount, i.unit)}</td>
                    <td className="max-w-[160px] truncate px-2 py-2.5 text-muted">{i.note || '—'}</td>
                    <td className="px-2 py-2.5 text-right">
                      <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[11px] text-muted">{VERSION_PREFIX}{i.build}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  )
}

/** Activity types with entry counts (the "Products" list). */
export function TypesList({ className }: { className?: string }) {
  const s = useStore()
  const { navigate } = useUI()
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const i of s.items) m.set(i.type, (m.get(i.type) ?? 0) + 1)
    return m
  }, [s.items])
  return (
    <GlassCard title="Activity types" meta={<HeadLink onClick={() => navigate('settings')}>Manage <ArrowRight className="size-3" /></HeadLink>} padding="lg" static className={className}>
      <ul className="flex flex-col">
        {s.rules.types.map((t) => {
          const Icon = typeIcon(t.id)
          return (
            <li key={t.id} className="flex items-center gap-3 border-b border-white/[0.05] py-2.5 last:border-0">
              <Icon className="size-4 text-muted" />
              <span className="flex-1 text-[13px] text-text/90">{t.label}</span>
              <span className="font-mono text-[12.5px] text-text">{counts.get(t.id) ?? 0}</span>
            </li>
          )
        })}
      </ul>
    </GlassCard>
  )
}

function verb(i: Item) {
  if (i.unit === 'pages') return `Read ${i.amount} pages`
  if (i.unit === 'reps') return `${i.amount} reps of ${i.label.toLowerCase()}`
  return `${fmtMinutes(i.amount)} of ${i.label.toLowerCase()}`
}

/** Timeline feed (the "Recent activities" list). */
export function Feed({ className }: { className?: string }) {
  const { items } = useStore()
  const rows = items.slice(0, 5)
  return (
    <GlassCard title="Recent activities" padding="lg" static className={className}>
      {rows.length === 0 ? (
        <p className="py-6 text-center font-mono text-[12.5px] text-muted">{EMPTY_COPY}</p>
      ) : (
        <ol className="relative flex flex-col gap-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-white/[0.07]">
          {rows.map((i, k) => {
            const Icon = typeIcon(i.type)
            return (
              <li key={i.id} className="relative flex gap-3">
                <span className={cn('relative grid size-8 shrink-0 place-items-center rounded-full border bg-bg', k === 0 ? 'border-accent/50 text-accent' : 'border-white/[0.09] text-text/70')}>
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className="block text-[13px] text-text">{verb(i)}</span>
                  <span className="block truncate text-[11.5px] text-muted">
                    {timeAgo(i.ts)}{i.note ? ` · ${i.note}` : ''}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </GlassCard>
  )
}

/** One dry, data-driven suggestion (the "Shop Advisor" card). */
export function TipCard({ className }: { className?: string }) {
  const s = useStore()
  const { navigate, openPalette } = useUI()
  const tip = useMemo(() => {
    const r = periodRange('week')
    const week = inRange(s.items, r.from, r.to)
    const used = new Set(week.map((i) => i.type))
    const idle = s.rules.types.find((t) => !used.has(t.id))
    if (!s.items.length) return { text: 'Log one session and this dashboard comes alive.', cta: 'Open the log', go: () => navigate('log') }
    if (!s.todayItems.length) return { text: `Nothing shipped today. ${s.streak ? `Your ${s.streak}d streak ends at midnight.` : 'Start a streak.'}`, cta: 'Log something', go: () => openPalette('log ') }
    if (idle) return { text: `No ${idle.label.toLowerCase()} this week. Even ten ${idle.unit} keeps it on the board.`, cta: `Log ${idle.label.toLowerCase()}`, go: () => openPalette(`log ${idle.id} `) }
    return { text: `Every type touched this week, ${fmtTotals(week)} total. Keep the line moving.`, cta: 'See the log', go: () => navigate('log') }
  }, [s.items, s.rules.types, s.todayItems.length, s.streak, navigate, openPalette])
  return (
    <GlassCard padding="lg" tilt={2} className={cn('overflow-hidden', className)}>
      <span className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-[radial-gradient(circle,rgb(var(--accent-rgb)/0.16),transparent_65%)]" />
      <div className="relative">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-text">
          <span className="grid size-7 place-items-center rounded-full bg-accent/[0.12] text-accent"><Lightbulb className="size-3.5" /></span>
          Advisor
        </span>
        <p className="mt-3 text-[13px] leading-relaxed text-text/80">{tip.text}</p>
        <button type="button" onClick={tip.go} className="mt-3 flex items-center gap-1 text-[12.5px] font-medium text-accent hover:underline">
          {tip.cta} <ArrowRight className="size-3.5" />
        </button>
      </div>
    </GlassCard>
  )
}

const WD = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Minutes per weekday over the last 7 days (the "Money movement" bars). */
export function Movement({ className }: { className?: string }) {
  const { items } = useStore()
  const data = useMemo(() => {
    const today = dayKey(Date.now())
    const keys = Array.from({ length: 7 }, (_, k) => addDays(today, k - 6))
    const v = keys.map((k) => minutesOf(items.filter((i) => i.date === k)))
    return keys.map((k, n) => ({ k, v: v[n], d: WD[(fromKey(k).getDay() + 6) % 7], today: k === today }))
  }, [items])
  const max = Math.max(60, ...data.map((d) => d.v))
  const total = data.reduce((a, d) => a + d.v, 0)
  return (
    <GlassCard title="Last 7 days" meta={<span className="font-mono text-[12px] text-text">{fmtMinutes(total)}</span>} padding="lg" static className={className}>
      <div className="flex h-[120px] items-end gap-2">
        {data.map((d) => (
          <div key={d.k} className="group flex h-full flex-1 flex-col items-center justify-end gap-2" title={`${fmtMinutes(d.v)}`}>
            <span className="font-mono text-[10px] text-muted opacity-0 transition-opacity group-hover:opacity-100">{d.v ? fmtMinutes(d.v) : ''}</span>
            <span
              className={cn('w-full max-w-[26px] rounded-md transition-all duration-500', d.today ? 'bg-accent shadow-[0_0_12px_rgb(var(--accent-rgb)/0.45)]' : 'bg-white/[0.12] group-hover:bg-white/25')}
              style={{ height: Math.max(4, Math.round((d.v / max) * 84)) }}
            />
            <span className={cn('font-mono text-[10.5px]', d.today ? 'text-text' : 'text-muted')}>{d.d}</span>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}
